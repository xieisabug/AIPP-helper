import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const versionPattern = /^\d+\.\d+\.\d+$/;

function readText(dir, name) {
    const path = join(dir, name);
    const text = readFileSync(path, "utf8").trim().replaceAll("\r\n", "\n");
    if (!text || text.includes("{{")) throw new Error(`${path} 为空或仍有模板占位符`);
    return text;
}

// 日期随稿件保存，重建旧版本时不取构建机时间或文件修改时间。
function releaseDate(dir) {
    const date = readText(dir, "date.txt");
    const day = new Date(date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
        throw new Error(`${dir}/date.txt 需要有效的发布日期 YYYY-MM-DD`);
    }
    return date;
}

function patchHistory(published, current, dir) {
    const prefix = current.slice(0, current.lastIndexOf(".") + 1);
    const patch = Number(current.slice(prefix.length));
    if (patch === 0) return [];
    // 预览草稿时，当前版本以草稿为准，历史版本只取定稿。
    const previous = readdirSync(published)
        .filter(name => name.startsWith(prefix) && /^[1-9]\d*$/.test(name.slice(prefix.length)))
        .filter(name => Number(name.slice(prefix.length)) < patch)
        .sort((a, b) => Number(b.slice(prefix.length)) - Number(a.slice(prefix.length)));
    return [current, ...previous].map(version => {
        const source = version === current ? dir : join(published, version);
        return { version, date: releaseDate(source), notes: readText(source, "notes.md") };
    });
}

// 每版有自己的短说明。修订版也带上同系列首发稿，供跳过首发版的用户离线阅读。
export function buildRelease(folder, version, published = folder) {
    if (!versionPattern.test(version)) throw new Error(`版本目录名无效：${version}`);
    const dir = join(folder, version);
    const notes = readText(dir, "notes.md");
    const release = { version, notes };
    const first = version.replace(/\.\d+$/, ".0");
    const seriesDir = version === first ? dir : join(published, first);
    // 1.9 系列发布时还没有系列首发稿，保留旧版短说明。
    if (first === "1.9.0" && !existsSync(seriesDir)) return release;
    if (!existsSync(join(seriesDir, "highlights.md"))) {
        throw new Error(`${version} 缺少系列首发稿 ${first}/highlights.md`);
    }

    const body = readText(seriesDir, "highlights.md");
    if (!/^# [^#\n]/.test(body) || !/^## \S/m.test(body)) {
        throw new Error(`${version} 亮点稿需要封面标题和小标题`);
    }
    const cover = readFileSync(join(seriesDir, "cover.webp"));
    if (cover.length < 20 || cover.toString("ascii", 0, 4) !== "RIFF" ||
        cover.toString("ascii", 8, 12) !== "WEBP" || cover.readUInt32LE(4) + 8 !== cover.length) {
        throw new Error(`${first} 的 cover.webp 格式无效`);
    }
    for (const other of readdirSync(published)) {
        if (!versionPattern.test(other) || !other.endsWith(".0") || other === first) continue;
        const previous = join(published, other, "cover.webp");
        if (existsSync(previous) && readFileSync(previous).equals(cover)) {
            throw new Error(`${first} 与 ${other} 封面相同，请按本系列内容重新生成`);
        }
    }
    release.highlights = { version: first, date: releaseDate(seriesDir), body, cover: cover.toString("base64") };
    release.patches = patchHistory(published, version, dir);
    return release;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const published = join(root, "releases");
    const draft = process.argv[2] === "--draft";
    const source = draft ? join(root, "drafts") : published;
    const output = draft ? join(root, "tmp/release-preview") : join(root, "dist/client/releases");
    const versions = draft ? [process.argv[3]] : readdirSync(source).filter(name => versionPattern.test(name));
    mkdirSync(output, { recursive: true });
    for (const version of versions) {
        const release = buildRelease(source, version, published);
        const path = join(output, version + ".json");
        writeFileSync(path, JSON.stringify(release));
        console.log(release.highlights ? "更新亮点" : "仅短说明", path);
    }
}
