import { Hono } from "hono";
import { bearerAuth } from "hono/bearer-auth";
import { compareVersions, resolveClientVersion } from "./plugin-version";

const base = "https://aipp-helper.xiejingyang.com/updates/";
const repository = "xieisabug/AIPP";
const tagPattern = /^v\d{1,9}\.\d{1,9}\.\d{1,9}$/;
const assetPattern = /^[a-zA-Z0-9][a-zA-Z0-9._+-]*$/;
const platforms = ["linux-x86_64", "darwin-x86_64", "darwin-aarch64", "windows-x86_64"];
const latest = "latest.json";
const updates = new Hono<{ Bindings: Env & { AIPP_UPDATE_HOOK_TOKEN?: string } }>();

type Asset = { name: string; size: number; digest: string; state: string };
type Release = { tag_name: string; assets: Asset[] };
type Manifest = { version: string; platforms: Record<string, { url: string; signature: string }> };

function compare(a: string, b: string) {
    return compareVersions(resolveClientVersion(a), resolveClientVersion(b));
}

async function github(url: string) {
    const response = await fetch(url, { headers: { "User-Agent": "AIPP-helper", "Accept-Encoding": "identity" } });
    if (response.status !== 200 || !response.body) {
        throw new Error("GitHub " + response.status + " " + new URL(url).pathname);
    }
    return response;
}

async function releaseAssets(bucket: R2Bucket, tag: string) {
    const key = tag + "/_release.json";
    const cached = await bucket.get(key);
    const source = cached ?? await github("https://github.com/" + repository + "/releases/download/" + tag + "/mirror-assets.json");
    const release = await source.json<Release>();
    if (release.tag_name !== tag || !release.assets.length) {
        throw new Error("Expected a published stable release for " + tag);
    }
    const assets = new Map<string, Asset>();
    for (const asset of release.assets) {
        if (!assetPattern.test(asset.name) || asset.state !== "uploaded" || !(asset.size > 0)
            || !/^sha256:[a-f0-9]{64}$/.test(asset.digest) || assets.has(asset.name)) {
            throw new Error("Invalid release asset: " + asset.name);
        }
        assets.set(asset.name, asset);
    }
    const manifest = assets.get(latest);
    if (!manifest || manifest.size > 1024 * 1024) throw new Error("Missing or oversized latest.json");
    if (!cached) await bucket.put(key, JSON.stringify(release), { onlyIf: { etagDoesNotMatch: "*" } });
    return assets;
}

function rewriteManifest(manifest: Manifest, tag: string, assets: Map<string, Asset>) {
    if ("v" + manifest.version !== tag || !platforms.every(p => manifest.platforms?.[p])) {
        throw new Error("Inconsistent version or missing desktop platform");
    }
    for (const entry of Object.values(manifest.platforms)) {
        const url = new URL(entry.url);
        const name = decodeURIComponent(url.pathname.split("/").pop() ?? "");
        const expected = "/" + repository + "/releases/download/" + tag + "/" + name;
        if (url.origin !== "https://github.com" || decodeURIComponent(url.pathname).toLowerCase() !== expected.toLowerCase()
            || !assets.has(name) || !assets.has(name + ".sig") || !entry.signature?.trim()) {
            throw new Error("Invalid updater asset or missing signature: " + name);
        }
        entry.url = base + tag + "/" + name;
    }
    return manifest;
}

async function copyAsset(bucket: R2Bucket, tag: string, asset: Asset) {
    const key = tag + "/" + asset.name;
    const response = await github("https://github.com/" + repository + "/releases/download/" + key);
    if (Number(response.headers.get("content-length")) !== asset.size) {
        throw new Error("Unexpected size: " + key);
    }
    // R2 verifies GitHub's checksum while streaming the response, including packages over 128 MiB.
    const written = await bucket.put(key, response.body, {
        sha256: asset.digest.slice(7),
        customMetadata: { digest: asset.digest },
        onlyIf: { etagDoesNotMatch: "*" },
    });
    if (!written) throw new Error("Concurrent upload, retry: " + key);
}

async function prune(bucket: R2Bucket, tag: string, previous?: string) {
    let cursor: string | undefined;
    do {
        const page = await bucket.list({ prefix: "v", cursor });
        const expired = page.objects.filter(({ key }) => {
            const version = key.split("/")[0];
            return tagPattern.test(version) && version !== previous && compare(version, tag) < 0;
        });
        if (expired.length) await bucket.delete(expired.map(object => object.key));
        cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
}

async function sync(bucket: R2Bucket, tag: string) {
    const current = await bucket.head(latest);
    const active = current?.customMetadata?.tag;
    if (current && !active) throw new Error("Missing publication metadata");
    if (active && compare(tag, active) <= 0) {
        await prune(bucket, active, current?.customMetadata?.previous);
        return { complete: true, tag: active };
    }
    const assets = await releaseAssets(bucket, tag);
    const files = await bucket.list({ prefix: tag + "/", include: ["customMetadata"] });
    if (files.truncated) throw new Error("Too many release files");
    const existing = new Map(files.objects.map(obj => [obj.key, obj]));
    // Bound each request. A retry resumes using the already verified immutable objects.
    let copied = 0;
    for (const asset of assets.values()) {
        const stored = existing.get(tag + "/" + asset.name);
        if (stored) {
            if (stored.size !== asset.size || stored.customMetadata?.digest !== asset.digest) {
                throw new Error("Published asset changed: " + asset.name);
            }
            continue;
        }
        if (copied >= 4) return { complete: false, tag };
        await copyAsset(bucket, tag, asset);
        copied++;
    }
    const original = await bucket.get(tag + "/" + latest);
    if (!original) throw new Error("Missing mirrored manifest");
    const manifest = rewriteManifest(await original.json<Manifest>(), tag, assets);
    // Publish only after all files have been verified. A delayed hook cannot roll back a newer release.
    const published = await bucket.put(latest, JSON.stringify(manifest), {
        onlyIf: current ? { etagMatches: current.etag } : { etagDoesNotMatch: "*" },
        customMetadata: active ? { tag, previous: active } : { tag },
    });
    if (!published) throw new Error("Concurrent publication, retry");
    await prune(bucket, tag, active);
    return { complete: true, tag };
}

updates.post("/api/updates/sync", async (c, next) => {
    const token = c.env.AIPP_UPDATE_HOOK_TOKEN;
    if (!token) return c.json({ error: "Sync unavailable" }, 503);
    return bearerAuth({ token })(c, next);
}, async c => {
    const body = await c.req.json<{ version?: unknown }>().catch(() => null);
    const tag = typeof body?.version === "string" ? body.version : "";
    if (!tagPattern.test(tag)) return c.json({ error: "Expected vX.Y.Z" }, 400);
    try {
        const result = await sync(c.env.UPDATES, tag);
        return c.json(result, result.complete ? 200 : 202);
    } catch (error) {
        const message = error instanceof Error ? error.message : "Sync failed";
        console.error("Release sync", tag, message);
        return c.json({ error: message }, 502);
    }
});

updates.get("/updates/*", async c => {
    const key = c.req.path.slice("/updates/".length);
    if (key !== latest) {
        const [tag, name, extra] = key.split("/");
        if (extra !== undefined || !tagPattern.test(tag) || !name || !assetPattern.test(name) || name === latest) {
            return c.notFound();
        }
    }
    const bucket = c.env.UPDATES;
    const object = c.req.method === "HEAD" ? await bucket.head(key) : await bucket.get(key);
    if (!object) return c.notFound();
    const headers = new Headers({
        "Content-Type": key === latest ? "application/json" : "application/octet-stream",
        "Cache-Control": key === latest ? "no-store" : "public, max-age=86400, immutable",
        "Content-Length": String(object.size),
        "X-Content-Type-Options": "nosniff",
        "ETag": object.httpEtag,
    });
    return new Response("body" in object ? (object as R2ObjectBody).body : null, { headers });
});

export { updates };
