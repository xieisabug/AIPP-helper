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
    const googlePages = new Set();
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
        googlePages.add(slug);
        return new Response(broken && slug === "locations" ? "no models" : sources[slug]);
    });
    const get = async () => (await worker.request(url)).json();
    await worker.scheduled();
    const catalog = await get();
    assert.equal(catalog.permission_checked, false);
    assert.deepEqual(catalog.models.map(m => [m.code, m.express]), [
        ["gemini-standard", true], ["gemini-express", true], ["claude-sonnet-4-6", false],
    ]);
    assert.ok(catalog.models[0].vision_support && catalog.models[0].audio_support && !catalog.models[0].video_support);
    const onboarding = () => worker.request("https://helper.example/api/onboarding?aippVersion=1.10.0");
    assert.equal((await onboarding()).status, 200);
    assert.equal(calls, 1);
    rows["gemini-next"] = model;
    await worker.scheduled();
    const updated = await get();
    assert.equal(updated.models.length, 4);
    assert.equal(updated.models.find(m => m.code === "gemini-next").express, true);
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
    assert.deepEqual(googlePages, new Set(["locations", "use-claude", "model-versions"]));
});

test("AIPP 1.10.1 sees every Gemini candidate even with an old cached catalog", async t => {
    const original = globalThis.caches;
    t.after(() => { globalThis.caches = original; });
    const old = {
        schema_version: 1, provider: "vertex", permission_checked: false, updated_at: Date.now(),
        models: [{ code: "gemini-4-hydrogen", express: false }, { code: "claude-sonnet-4-6", express: false }],
    };
    globalThis.caches = { default: { match: async () => Response.json(old) } };
    const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
    const get = async () => (await worker.request(url)).json();
    const fresh = await get();
    assert.equal(fetch.mock.callCount(), 0);
    assert.deepEqual(fresh.models.filter(m => m.express).map(m => m.code), ["gemini-4-hydrogen"]);
    old.updated_at -= 86_401_000;
    const stale = await get();
    assert.equal(stale.stale, true);
    assert.deepEqual(stale.models, fresh.models);
});
