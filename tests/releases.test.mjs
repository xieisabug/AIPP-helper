import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { build } from "esbuild";
import { buildRelease } from "../scripts/build-releases.mjs";

function fixture(t, version = "2.0.0") {
    const root = mkdtempSync(join(tmpdir(), "aipp-notes-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const dir = join(root, version);
    mkdirSync(dir);
    writeFileSync(join(dir, "notes.md"), "- 修复重复提醒。");
    return { root, dir };
}

test("legacy releases keep their short notes and reject template placeholders", t => {
    const { root, dir } = fixture(t, "1.9.2");
    assert.deepEqual(buildRelease(root, "1.9.2"), { version: "1.9.2", notes: "- 修复重复提醒。" });
    writeFileSync(join(dir, "notes.md"), readFileSync("templates/notes.md"));
    assert.throws(() => buildRelease(root, "1.9.2"), /占位符/);
});

test("patch notes stay separate from the first release's highlights and cover", t => {
    const { root, dir } = fixture(t);
    writeFileSync(join(dir, "highlights.md"), "# 示例\n\n## 功能\n\n详情");
    writeFileSync(join(dir, "cover.webp"), readFileSync("releases/1.9.2/cover.webp"));
    const release = buildRelease(root, "2.0.0");
    assert.deepEqual(Object.keys(release), ["version", "notes", "highlights"]);
    assert.deepEqual(Object.keys(release.highlights), ["version", "body", "cover"]);
    assert.deepEqual(Buffer.from(release.highlights.cover, "base64"), readFileSync("releases/1.9.2/cover.webp"));
    const patch = fixture(t, "2.0.3");
    writeFileSync(join(patch.dir, "notes.md"), "- 修正显示问题。");
    const result = buildRelease(patch.root, "2.0.3", root);
    assert.equal(result.version, "2.0.3");
    assert.equal(result.notes, "- 修正显示问题。");
    assert.equal(result.highlights.version, "2.0.0");
    assert.deepEqual(result.highlights, release.highlights);
    const other = fixture(t, "2.1.3");
    assert.throws(() => buildRelease(other.root, "2.1.3", root), /2\.1\.0/);
});

test("missing, damaged and recycled covers cannot enter a featured release", t => {
    const { root, dir } = fixture(t);
    assert.throws(() => buildRelease(root, "2.0.0"), /highlights.md/);
    writeFileSync(join(dir, "highlights.md"), "# 分组\n\n## 整理联系人\n\n拖动联系人。");
    assert.throws(() => buildRelease(root, "2.0.0"), /cover.webp/);
    writeFileSync(join(dir, "cover.webp"), "invalid");
    assert.throws(() => buildRelease(root, "2.0.0"), /格式无效/);
    writeFileSync(join(dir, "cover.webp"), readFileSync("releases/1.9.2/cover.webp"));
    mkdirSync(join(root, "2.1.0"));
    writeFileSync(join(root, "2.1.0/cover.webp"), readFileSync(join(dir, "cover.webp")));
    assert.throws(() => buildRelease(root, "2.0.0"), /封面相同/);
});

test("unknown releases return a missing asset response instead of the home page", async () => {
    const result = await build({ entryPoints: ["src/worker/index.ts"], bundle: true, platform: "node", format: "esm", write: false });
    const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64"));
    const env = { ASSETS: { fetch: request => new URL(request.url ?? request).pathname === "/index.html"
        ? new Response("home") : new Response(null, { status: 404 }) } };
    const response = await worker.request("https://helper.example/releases/0.0.0.json", {}, env);
    assert.equal(response.status, 404);
});
