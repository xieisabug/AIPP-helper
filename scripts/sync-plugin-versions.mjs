// Copies each published plugin's version and install digest from its preview
// (public/agent-plugins/<key>.json) into the catalog data files, so clients can
// tell which installed plugins have updates without fetching every preview.
// Safe to re-run; exits without writing if any preview is missing or malformed.
import { readFile, writeFile } from 'node:fs/promises';

const catalogs = ['src/worker/data/agent-plugins.json', 'src/worker/data/simular-box-plugin.json'];
const updates = [];
for (const path of catalogs) {
    const raw = await readFile(path, 'utf8');
    const catalog = JSON.parse(raw);
    for (const entry of catalog.entries) {
        const preview = JSON.parse(await readFile(`public/agent-plugins/${entry.key}.json`, 'utf8'));
        if (preview.key !== entry.key) throw new Error(`${entry.key}: preview key mismatch`);
        if (!/^[a-f0-9]{64}$/.test(preview.digest ?? '')) throw new Error(`${entry.key}: invalid digest`);
        if (typeof preview.version !== 'string' || !preview.version) throw new Error(`${entry.key}: missing version`);
        entry.version = preview.version;
        entry.digest = preview.digest;
    }
    // Keep the file's existing layout (indent, CRLF on Windows checkouts) so the diff only adds fields.
    const indent = /^\{\r?\n( +)/.exec(raw)?.[1].length ?? 2;
    const eol = raw.includes('\r\n') ? '\r\n' : '\n';
    const text = JSON.stringify(catalog, null, indent) + (/\r?\n$/.test(raw) ? '\n' : '');
    updates.push([path, eol === '\n' ? text : text.replace(/\n/g, eol)]);
}
for (const [path, text] of updates) await writeFile(path, text);
for (const [path] of updates) console.log('updated', path);
