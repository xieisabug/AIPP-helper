import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { build } from "esbuild";

const bundle = await build({ entryPoints: ["src/worker/index.ts"], bundle: true, platform: "node", format: "esm", write: false });
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64"));
const base = "https://aipp-helper.xiejingyang.com";
const hash = data => createHash("sha256").update(data).digest("hex");

function setup(t) {
    const objects = new Map();
    const bucket = {
        head: async key => objects.get(key),
        get: async key => {
            const object = objects.get(key);
            if (!object) return null;
            return { ...object, body: object.data, json: async () => JSON.parse(object.data) };
        },
        list: async ({ prefix }) => ({ objects: [...objects.values()].filter(o => o.key.startsWith(prefix)) }),
        delete: async keys => keys.forEach(key => objects.delete(key)),
        put: async (key, body, { onlyIf, sha256, customMetadata }) => {
            const old = objects.get(key);
            if (onlyIf.etagMatches ? old?.etag !== onlyIf.etagMatches : old) return null;
            const data = Buffer.from(await new Response(body).arrayBuffer());
            const etag = hash(data);
            if (sha256 && sha256 !== etag) throw new Error("Checksum mismatch");
            const obj = { key, data, etag, size: data.length, customMetadata };
            objects.set(key, obj);
            return obj;
        },
    };
    const env = { UPDATES: bucket, AIPP_UPDATE_HOOK_TOKEN: "testing" };
    const request = (path, init) => worker.fetch(new Request(base + path, init), env);
    const sync = (version, token = "testing") => request("/api/updates/sync", {
        method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify({ version }),
    });
    const publish = async tag => {
        assert.equal((await sync(tag)).status, 202);
        assert.equal((await sync(tag)).status, 200);
    };
    const options = { corrupt: false, missing: false };
    const hits = [];
    t.mock.method(globalThis, "fetch", async raw => {
        const url = new URL(raw);
        const tag = url.pathname.match(/v\d+\.\d+\.\d+/)[0];
        const platforms = {};
        const payload = { "app.msi": "bytes", "app.msi.sig": "signature", "app.apk": "android", "app.dmg": "mac" };
        for (const platform of ["linux-x86_64", "darwin-x86_64", "darwin-aarch64", "windows-x86_64"]) {
            platforms[platform] = { url: "https://github.com/xieisabug/AIPP/releases/download/" + tag + "/app.msi", signature: "signature" };
        }
        if (options.missing) delete platforms["windows-x86_64"];
        payload["latest.json"] = JSON.stringify({ platforms, version: tag.slice(1), notes: "unchanged" });
        assert.equal(url.hostname, "github.com");
        if (url.pathname.endsWith("/mirror-assets.json")) {
            const assets = Object.entries(payload).map(([name, value]) => ({
                name, size: value.length, digest: "sha256:" + hash(value), state: "uploaded",
            }));
            return Response.json({ tag_name: tag, assets });
        }
        const name = url.pathname.split("/").pop();
        hits.push(name);
        const data = options.corrupt && name === "app.apk" ? "corrupt" : payload[name];
        return new Response(data, { headers: { "content-length": String(data.length) } });
    });
    return { objects, request, sync, publish, hits, options };
}

test("hook authenticates and accepts only stable AIPP version tags", async t => {
    const { sync, hits, request } = setup(t);
    assert.equal((await sync("v1.0.0", "wrong")).status, 401);
    assert.equal((await sync("../../other")).status, 400);
    assert.equal((await request("/updates/latest.json")).status, 404);
    assert.equal((await request("/updates/v1.0.0/latest.json")).status, 404);
    assert.deepEqual(hits, []);
});

test("sync resumes verified assets and serves the original bytes and signatures", async t => {
    const { sync, request, options, hits } = setup(t);
    options.corrupt = true;
    assert.equal((await sync("v1.0.0")).status, 502);
    assert.equal((await request("/updates/latest.json")).status, 404);
    options.corrupt = false;
    assert.equal((await sync("v1.0.0")).status, 200);
    assert.equal(hits.filter(name => name === "app.msi").length, 1);
    const latest = await request("/updates/latest.json");
    assert.equal(latest.headers.get("cache-control"), "no-store");
    const manifest = await latest.json();
    assert.equal(manifest.notes, "unchanged");
    for (const platform of Object.values(manifest.platforms)) {
        assert.equal(platform.url, base + "/updates/v1.0.0/app.msi");
        assert.equal(platform.signature, "signature");
    }
    assert.equal(await (await request("/updates/v1.0.0/app.msi")).text(), "bytes");
    assert.equal((await request("/updates/v1.0.0/app.apk", { method: "HEAD" })).headers.get("content-length"), "7");
});

test("failed release leaves previous manifest available, retention keeps two complete releases", async t => {
    const { publish, sync, objects, options } = setup(t);
    await publish("v1.0.8");
    await publish("v1.0.9");
    options.missing = true;
    assert.equal((await sync("v1.0.10")).status, 202);
    assert.equal((await sync("v1.0.10")).status, 502);
    assert.equal(objects.get("latest.json").customMetadata.tag, "v1.0.9");
    assert.ok(objects.has("v1.0.8/app.apk"));
    options.missing = false;
    await publish("v1.0.11");
    for (const tag of ["v1.0.8", "v1.0.11"]) assert.equal((await sync(tag)).status, 200);
    assert.equal(objects.get("latest.json").customMetadata.tag, "v1.0.11");
    assert.deepEqual([...new Set([...objects.keys()].map(key => key.split("/")[0]))].sort(),
        ["latest.json", "v1.0.11", "v1.0.9"]);
});
