import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const bundle = await build({ entryPoints: ["src/worker/index.ts"], bundle: true, platform: "node", format: "esm", write: false });
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64"));
const url = "https://helper.example/api/models/vertex";
const model = { name: "Flash", modalities: { input: ["text", "image", "audio"], output: ["text"] } };
const sources = {
    "locations": ["gemini-standard", "gemini-old", "gemini-deprecated", "gemini-image", "gemini-express", "gemini-next"]
        .map(id => "<code>(" + id + ")</code>").join(""),
    "use-claude": '<li>For Claude, use <code translate="no">claude-sonnet-4-6</code></li>',
    "express-mode": '<code>gemini-standard</code><h2 id="models">Models</h2><table><tr><td><code>gemini-express</code></td></tr></table><code>gemini-next</code>',
    "model-versions": '<tr><td><code>gemini-old</code></td><td>2022</td><td>May 2, 2023</td></tr>',
};

test("one models.dev request refreshes both routes and failed refresh keeps the previous catalog", async t => {
    const original = globalThis.caches;
    const cache = new Map();
    globalThis.caches = { default: {
        put: async (key, value) => cache.set(key, value),
        match: async key => cache.get(key)?.clone(),
    } };
    t.after(() => { globalThis.caches = original; });
    let calls = 0;
    let broken = false;
    const rows = {
        "gemini-express": model, "gemini-standard": model, "gemini-not-in-docs": model, "gemini-old": model,
        "gemini-deprecated": { ...model, status: "deprecated" }, "gemini-image": { ...model, type: "image" },
        "claude-sonnet-4-6@default": { ...model, name: "Sonnet" }, "claude-sonnet-4-6@20261101": model,
        "xai/grok": model,
    };
    t.mock.method(globalThis, "fetch", async input => {
        if (input === "https://models.dev/catalog.json") {
            calls++;
            return Response.json({ models: {}, providers: { "google-vertex": { models: rows } } });
        }
        const slug = new URL(input).pathname.split("/").pop();
        return new Response(broken && slug === "express-mode" ? "no table" : sources[slug]);
    });
    const get = async () => (await worker.request(url)).json();
    await worker.scheduled();
    const catalog = await get();
    assert.equal(catalog.permission_checked, false);
    assert.deepEqual(catalog.models.map(m => [m.code, m.express]), [
        ["gemini-standard", false], ["gemini-express", true], ["claude-sonnet-4-6", false],
    ]);
    assert.ok(catalog.models[0].vision_support && catalog.models[0].audio_support && !catalog.models[0].video_support);
    const onboarding = () => worker.request("https://helper.example/api/onboarding?aippVersion=1.10.0");
    assert.equal((await onboarding()).status, 200);
    assert.equal(calls, 1);
    rows["gemini-next"] = model;
    await worker.scheduled();
    assert.equal((await get()).models.length, 4);
    assert.equal(calls, 2);
    broken = true;
    const future = Date.now() + 86_401_000;
    t.mock.method(Date, "now", () => future);
    const stale = await get();
    assert.equal(stale.stale, true);
    assert.equal(stale.models.length, 4);
    cache.clear();
    assert.equal((await worker.request(url)).status, 503);
    assert.equal((await onboarding()).status, 200);
    broken = false;
    assert.equal((await get()).models.length, 4);
    cache.clear();
    const pending = [];
    const before = calls;
    const cold = await worker.request("https://helper.example/api/onboarding?aippVersion=1.10.0",
        {}, {}, { waitUntil: task => pending.push(task) });
    assert.equal(cold.status, 200);
    assert.equal(pending.length, 1);
    await Promise.all(pending);
    assert.equal((await get()).models.length, 4);
    assert.equal(calls, before + 1);
});
