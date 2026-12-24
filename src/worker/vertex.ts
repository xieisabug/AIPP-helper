import type { CatalogModel } from "./onboarding";

const google = "https://docs.cloud.google.com/gemini/platform/";
const day = 86_400_000;
const key = "https://aipp-helper.xiejingyang.com/api/models/vertex/v1";

// Keep the Google checks independent of project IDs and credentials.
async function page(path: string) {
    const response = await fetch(google + path + "?hl=en", { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error(`Google ${path} HTTP ${response.status}`);
    return response.text();
}

function ids(html: string, pattern: RegExp, section: string) {
    const result = new Set(Array.from(html.matchAll(pattern), match => match[1]));
    if (!result.size) throw new Error(`Missing Google model IDs in ${section}`);
    return result;
}

function retiredModels(html: string, now: number) {
    const retired = new Set<string>();
    let found = false;
    for (const [row] of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)) {
        const cells = Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi), m => m[1].replace(/<[^>]*>/g, "").trim());
        if (!cells[0]?.startsWith("gemini-") || !cells[2]) continue;
        found = true;
        // Dates qualified with "or later" are not firm retirement dates.
        if (/^[A-Za-z]+ \d{1,2}, \d{4}$/.test(cells[2]) && Date.parse(cells[2] + " UTC") <= now) {
            retired.add(cells[0]);
        }
    }
    if (!found) throw new Error("Missing Gemini lifecycle table");
    return retired;
}

async function googleModels(now: number) {
    const [locations, claude, versions] = await Promise.all([
        page("resources/locations"), page("models/partner-models/claude/use-claude"),
        page("models/model-versions"),
    ]);
    const gemini = /<code\b[^>]*>\(?(gemini-[a-z0-9.-]+)\)?<\/code>/gi;
    return {
        gemini: ids(locations, gemini, "locations"),
        claude: ids(claude, /\buse\s+<code\b[^>]*>(claude-[a-z0-9.-]+)<\/code>/gi, "Claude"),
        retired: retiredModels(versions, now),
    };
}

export async function refreshVertex(rows: Record<string, CatalogModel>) {
    const now = Date.now();
    const official = await googleModels(now);
    const seen = new Set<string>();
    const models = [];
    for (const [id, model] of Object.entries(rows)) {
        if (!model || (model.type && model.type !== "chat") || model.status === "deprecated"
            || !model.modalities?.output?.includes("text")) continue;
        const source = model.id || id;
        // models.dev also publishes Claude versions as @default or @YYYYMMDD.
        // Emit Google's documented request ID, not a second alias for the same model.
        const code = source.startsWith("claude-") ? source.replace(/@(?:default|\d{8})$/, "") : source;
        if (seen.has(code) || official.retired.has(code)
            || !(official.gemini.has(code) || official.claude.has(code))) continue;
        const input = model.modalities.input ?? [];
        models.push({
            code, name: model.name?.trim() || code, express: isApiKeyCandidate(code),
            vision_support: input.includes("image"), audio_support: input.includes("audio"),
            video_support: input.includes("video"),
        });
        seen.add(code);
    }
    if (!models.length) throw new Error("No matching Vertex chat models");
    const order = new Map([...official.gemini, ...official.claude].map((id, index) => [id, index]));
    models.sort((a, b) => order.get(a.code)! - order.get(b.code)!);
    const data = { schema_version: 1, provider: "vertex", permission_checked: false, updated_at: now, models };
    // Keep the last successful result for transient upstream failures beyond the daily refresh.
    await caches.default.put(key, Response.json(data, { headers: { "Cache-Control": "public, max-age=604800" } }));
    return data;
}

// AIPP 1.10.1 requires this flag to list API Key candidates. It does not verify access.
function isApiKeyCandidate(code: string) {
    return code.startsWith("gemini-");
}

export async function getVertex(refresh: () => Promise<unknown>) {
    const cached = await caches.default.match(key);
    const data = await cached?.json<Awaited<ReturnType<typeof refreshVertex>>>();
    // Normalize pre-deployment flags on both cache hits and stale fallback.
    if (data) {
        for (const model of data.models) model.express = isApiKeyCandidate(model.code);
    }
    if (data && Date.now() - data.updated_at < day) return Response.json(data);
    try {
        return Response.json(await refresh());
    } catch (error) {
        console.warn("Vertex catalog refresh failed", String(error));
        if (data) return Response.json({ ...data, stale: true });
        return Response.json({ error: "Vertex AI 模型目录暂时不可用" }, { status: 503 });
    }
}
