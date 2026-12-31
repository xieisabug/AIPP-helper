import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const bundled = await build({ entryPoints: ['src/worker/index.ts'], bundle: true, platform: 'node', format: 'esm', write: false });
const { default: worker } = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`);
const store = JSON.parse(await readFile('src/worker/data/store.json', 'utf8'));
const appOnly = new Set(['stitch-design-md', 'aipp-agent-reach-cloud', 'aipp-lusor',
    'aipp-qcc', 'aipp-biji', 'aipp-moss', 'aipp-ardot', 'aipp-wolfram-cloud', 'aipp-ragflow']);
const base = 'https://helper.example/api/v2';
const get = async path => (await worker.request(base + path)).json();
const env = { ASSETS: { fetch: async request => { try { return new Response(await readFile('public' + new URL(request.url).pathname)); } catch { return new Response('', { status: 404 }); } } } };
async function collect(tab, query = '') {
    const items = [];
    let cursor = 0;
    do {
        const page = await get(`/${tab}?cursor=${cursor}${query}`);
        assert.ok(page.items.length <= 18);
        items.push(...page.items);
        cursor = page.next_cursor;
    } while (cursor !== null);
    return items;
}
const skillOnly = card => card.kind === 'pack' && card.skill_count > 0 && card.connector_count === 0;
const assertNewest = items => {
    const dates = items.map(i => i.published_at ?? '');
    for (let i = 1; i < dates.length; i++) assert.ok(dates[i - 1] >= dates[i] || dates[i] === '', `${dates[i - 1]} before ${dates[i]}`);
};

test('v2 home serves featured cards, topics and rankings with conditional requests', async () => {
    const response = await worker.request(base + '/home');
    assert.equal(response.status, 200);
    const home = await response.json();
    assert.equal(home.schema_version, 2);
    assert.equal(home.featured.length, store.featured.length);
    for (const [i, card] of home.featured.entries()) {
        assert.equal(card.item.id, store.featured[i].ref);
        assert.equal(card.type, card.item.kind);
        assert.ok(card.includes);
        assert.equal(card.icons.length, store.featured[i].icons.length);
    }
    assert.equal(home.topics.length, 3);
    for (const topic of home.topics) {
        assert.ok(['apps', 'skills'].includes(topic.target.tab));
        assert.ok(home.tabs[topic.target.tab].categories.some(c => c.id === topic.target.category));
        assert.ok(['recommended', 'newest'].includes(topic.target.sort));
        assert.equal(topic.icons.length, 3);
    }
    for (const tab of ['apps', 'skills']) {
        const {recommended, newest} = home.rankings[tab];
        assert.deepEqual(recommended.map(i => i.id), store.rank[tab].slice(0, 5));
        assert.ok(newest.length <= 5 && newest.every(i => i.published_at));
        assertNewest(newest);
        assert.equal(home.tabs[tab].total, home.tabs[tab].categories.reduce((n, c) => n + c.total, 0));
    }
    assert.ok(Buffer.byteLength(JSON.stringify(home)) < 24000);
    const etag = response.headers.get('etag');
    for (const candidate of [etag, 'W/' + etag]) {
        assert.equal((await worker.request(base + '/home', {headers: {'If-None-Match': candidate}})).status, 304);
    }
    assert.notEqual((await worker.request(base + '/home?lang=en')).headers.get('etag'), etag);
});

test('apps and skills tabs cover the v1 directory and standalone Skills exactly once', async () => {
    const home = await get('/home');
    const apps = await collect('apps'), skills = await collect('skills');
    assert.equal(apps.length, home.tabs.apps.total);
    assert.equal(skills.length, home.tabs.skills.total);
    const ids = new Set();
    for (const card of [...apps, ...skills]) { assert.ok(!ids.has(card.id), card.id); ids.add(card.id); }
    const v1 = [];
    let cursor = 0;
    do {
        const page = await (await worker.request('https://helper.example/api/apps/page?managed_cli=1&cursor=' + cursor)).json();
        v1.push(...page.items); cursor = page.next_cursor;
    } while (cursor !== null);
    const official = (await (await worker.request('https://helper.example/api/skills')).json()).map(s => s.id);
    const extendedOnly = ['aipp-make', 'aipp-adobe-developers', 'aipp-hubspot', 'aipp-lexiang', 'aipp-didi', 'aipp-amap-ride', 'aipp-baidu-map-docs'];
    assert.deepEqual([...ids].sort(), [...v1.map(i => i.id), ...official.filter(id => !extendedOnly.includes(id) && !appOnly.has(id))].sort());
    assert.ok(apps.every(card => card.tab === 'apps' && !skillOnly(card)));
    assert.ok(skills.every(card => card.tab === 'skills' && (card.kind === 'skill' || skillOnly(card))));
    assert.ok(skills.some(card => card.id === 'plugins/adobe'));
    assert.ok(apps.some(card => card.id === 'feishu-cli'));
    const notion = apps.find(card => card.id === 'notion');
    assert.equal(notion.source.path, 'plugins/notion');
    assert.equal(notion.skill_count, 4);
    assert.ok(!ids.has('plugins/notion'));
    const aipp = skills.find(card => card.id === 'aipp-skills');
    assert.equal(aipp.category, 'productivity');
    assert.equal(aipp.published_at, aipp.version);
});

test('v2 pages sort, filter and search', async () => {
    const recommended = await collect('apps');
    assert.deepEqual(recommended.slice(0, store.rank.apps.length).map(i => i.id), store.rank.apps);
    assert.deepEqual(recommended.map(i => i.featured_rank).slice(0, 3), [1, 2, 3]);
    assertNewest(await collect('apps', '&sort=newest'));
    assertNewest(await collect('skills', '&sort=newest'));
    const creative = await collect('skills', '&category=creative');
    assert.ok(creative.length && creative.every(i => i.category === 'creative'));
    assert.ok(creative.some(i => i.id === 'taste-skill'));
    const page = await get('/skills?category=creative');
    assert.equal(page.total, creative.length);
    const found = await collect('skills', '&q=remotion');
    assert.deepEqual(found.map(i => i.id).sort(), ['plugins/remotion', 'remotion-dev-skills']);
    assert.ok((await collect('apps', '&q=notion')).some(i => i.id === 'notion'));
    // A search reports its own hit count, so the client can label groups and show the empty state.
    assert.equal((await get('/skills?q=remotion')).total, found.length);
    const none = await get('/apps?q=zzz-no-such-capability');
    assert.equal(none.total, 0);
    assert.deepEqual(none.items, []);
    assert.equal(none.next_cursor, null);
    assert.equal((await worker.request(base + '/apps?category=nope')).status, 404);
    assert.equal((await worker.request(base + '/apps?sort=hot')).status, 400);
    assert.equal((await worker.request(base + '/apps?cursor=-1')).status, 400);
    assert.equal((await worker.request(base + '/skills?version=stale')).status, 409);
});

test('pack and app cards carry the install digest of their pack', async () => {
    const preview = async key => JSON.parse(await readFile(`public/agent-plugins/${key}.json`, 'utf8'));
    const byPath = new Map();
    for (const file of ['agent-plugins.json', 'simular-box-plugin.json', 'jianying-plugin.json', 'aipp-packs.json']) {
        const data = JSON.parse(await readFile(`src/worker/data/${file}`, 'utf8'));
        for (const entry of data.entries) {
            if (file !== 'simular-box-plugin.json') byPath.set(entry.source.path, entry);
            const expected = await preview(entry.key);
            assert.equal(entry.version, expected.version, `${file} ${entry.key}`);
            assert.equal(entry.digest, expected.digest, `${file} ${entry.key}`);
            assert.match(entry.digest, /^[a-f0-9]{64}$/);
        }
    }

    const apps = await collect('apps'), skills = await collect('skills');
    let packs = 0;
    for (const card of [...apps, ...skills]) {
        if (card.kind === 'skill') { assert.equal(card.digest, null, card.id); continue; }
        if (card.kind === 'pack') {
            const expected = await preview(byPath.get(card.id).key);
            assert.equal(card.version, expected.version, card.id);
            assert.equal(card.digest, expected.digest, card.id);
            packs++;
            continue;
        }
        assert.equal(card.digest, byPath.get(card.source?.path ?? '')?.digest ?? null, card.id);
    }
    assert.ok(packs > 0);
    assert.match(apps.find(card => card.id === 'notion').digest, /^[a-f0-9]{64}$/);
});

test('editorial config only references published items', async () => {
    const apps = await collect('apps'), skills = await collect('skills');
    const tabOf = new Map([...apps, ...skills].map(card => [card.id, card.tab]));
    const categories = new Set(['productivity', 'development', 'creative', 'research', 'commerce', 'other']);
    for (const entry of store.featured) assert.ok(tabOf.has(entry.ref), entry.ref);
    for (const entry of [...store.featured, ...store.topics]) for (const ref of entry.icons) assert.ok(tabOf.has(ref), ref);
    for (const topic of store.topics) assert.ok(categories.has(topic.target.category));
    for (const tab of ['apps', 'skills']) for (const id of store.rank[tab]) assert.equal(tabOf.get(id), tab, id);
    const published = new Set([...tabOf.keys(), ...(await collect('apps', allRemoteFlags)).map(card => card.id), ...(await collect('skills', allRemoteFlags)).map(card => card.id)]);
    for (const [id, date] of Object.entries(store.published_at)) {
        assert.equal(published.has(id), !["redis-docs","new-relic"].includes(id) && !appOnly.has(id), id);
        assert.match(date, /^\d{4}-\d{2}-\d{2}$/, id);
    }
    const official = (await (await worker.request('https://helper.example/api/skills')).json()).map(s => s.id);
    assert.deepEqual(Object.keys(store.skills).sort(), [...official, "aipp-redis-docs", "aipp-new-relic"].sort());
    for (const meta of Object.values(store.skills)) assert.ok(categories.has(meta.category));
});

test('v1 endpoints keep their previous shape', async () => {
    const skills = await (await worker.request('https://helper.example/api/skills')).json();
    assert.ok(skills.every(s => !('category' in s) && !('published_at' in s)));
    const page = await (await worker.request('https://helper.example/api/apps/page?managed_cli=1')).json();
    assert.ok(page.items.every(i => !('featured_rank' in i) && !('tab' in i)));
});

test('Papercraft is a searchable creative skill with a single complete installation directory', async () => {
    const page = await get('/skills?category=creative&local_mcp=1&q=' + encodeURIComponent('纸艺'));
    const cards = page.items.filter(item => item.id === 'papercraft');
    assert.equal(cards.length, 1);
    assert.equal(cards[0].kind, 'skill');
    assert.equal(cards[0].publisher, 'xikhar');
    const catalog = await (await worker.request('https://helper.example/api/skills')).json();
    const recipe = catalog.find(skill => skill.id === 'papercraft');
    assert.equal(recipe.source.type, 'github');
    assert.equal(recipe.source.repo, 'xikhar/papercraft');
    assert.match(recipe.source.ref, /^[0-9a-f]{40}$/);
    assert.deepEqual(recipe.dirs, [{ from: 'skills/papercraft', to: 'papercraft' }]);
});

test('Transitions.dev, Cinetic Studio and Agent Sprite Forge are listed with pinned sources and complete directories', async () => {
    const cards = await collect('skills', '&local_mcp=1');
    const catalog = await (await worker.request('https://helper.example/api/skills')).json();
    const expected = {
        'transitions-dev': {
            repo: 'Jakubantalik/transitions.dev',
            dirs: [{ from: 'skills/transitions-dev', to: 'transitions-dev' }],
        },
        'cinetic-studio': {
            repo: 'Leonxlnx/cinetic',
            dirs: [{ from: 'skills/cinetic-studio', to: 'cinetic-studio' }],
        },
        'agent-sprite-forge': {
            repo: '0x0funky/agent-sprite-forge',
            dirs: [
                { from: 'skills/generate2dsprite', to: 'generate2dsprite' },
                { from: 'skills/video2dsprite', to: 'video2dsprite' },
                { from: 'skills/generate2dmap', to: 'generate2dmap' },
                { from: 'skills/generate2dmedia', to: 'generate2dmedia' },
                { from: 'skills/codeart2d', to: 'codeart2d' },
            ],
        },
    };
    for (const [id, spec] of Object.entries(expected)) {
        const card = cards.find(entry => entry.id === id);
        assert.equal(card?.kind, 'skill', id);
        assert.equal(card.category, 'creative', id);
        assert.equal(card.published_at, '2026-12-26', id);
        const recipe = catalog.find(skill => skill.id === id);
        assert.equal(recipe.source.type, 'github', id);
        assert.equal(recipe.source.repo, spec.repo, id);
        assert.match(recipe.source.ref, /^[0-9a-f]{40}$/, id);
        assert.deepEqual(recipe.dirs, spec.dirs, id);
        assert.deepEqual(Object.keys(card.skill_contents).sort(), spec.dirs.map(d => d.to).sort(), id);
        assert.ok(card.examples.length > 0, id);
    }
});

test('Gemini API Docs, Google Developer Knowledge, Perplexity and Tencent Map are listed with verified endpoints', async () => {
    const cards = await collect('apps', '&local_mcp=1&mcp_query=1');
    const get = async path => (await worker.request('https://helper.example/api' + path, {}, env)).json();
    const expected = {
        'gemini-api-docs': { category: 'development', url: 'https://gemini-api-docs-mcp.dev/', auth: 'none', icon: 'gemini-api-docs.png', skills: ['gemini-api-skills'] },
        'google-developer-knowledge': { category: 'development', url: 'https://developerknowledge.googleapis.com/mcp', auth: 'none', icon: 'google-developer-knowledge.png', skills: ['google-developer-docs'] },
        'perplexity': { category: 'research', url: 'https://api.perplexity.ai/mcp', auth: 'fields', icon: 'perplexity.png', skills: [] },
        'tencent-map': { category: 'research', url: 'https://mcp.map.qq.com/mcp', auth: 'fields', icon: 'tencent-map.ico', skills: [] },
    };
    for (const [id, spec] of Object.entries(expected)) {
        const card = cards.find(entry => entry.id === id);
        assert.equal(card?.kind, 'app', id);
        assert.equal(card.category, spec.category, id);
        assert.equal(card.published_at, '2026-12-26', id);
        assert.equal(card.icon, 'https://aipp-helper.xiejingyang.com/agent-plugin-icons/' + spec.icon, id);
        assert.ok((await readFile('public' + new URL(card.icon).pathname)).length, id);
        const { app } = await get('/apps/' + id + '?mcp_query=1');
        assert.equal(app.connection.transport, 'http', id);
        assert.equal(app.connection.url, spec.url, id);
        assert.equal(app.connection.auth, spec.auth, id);
        assert.deepEqual(app.skill_ids, spec.skills, id);
        if (spec.auth === 'fields') {
            const [field] = app.fields;
            assert.equal(app.fields.length, 1, id);
            assert.ok(field.secret && field.required && field.kind === 'password', id);
            if (id === 'perplexity') {
                assert.equal(field.header, 'Authorization', id);
                assert.equal(field.prefix, 'Bearer ', id);
            } else {
                assert.equal(field.query_param, 'key', id);
                assert.equal(field.header, undefined, id);
            }
        } else {
            assert.deepEqual(app.fields, [], id);
        }
        const english = (await get('/apps/' + id + '?lang=en&mcp_query=1')).app;
        assert.notEqual(english.description, app.description, id);
    }
    assert.equal((await worker.request('https://helper.example/api/apps/tencent-map', {}, env)).status, 404);
    const skillCatalog = await (await worker.request('https://helper.example/api/skills')).json();
    for (const [id, repo] of [['gemini-api-skills', 'google-gemini/gemini-skills'], ['google-developer-docs', 'google/skills']]) {
        const recipe = skillCatalog.find(skill => skill.id === id);
        assert.equal(recipe.source.repo, repo, id);
        assert.match(recipe.source.ref, /^[0-9a-f]{40}$/, id);
    }
});

test('Emil, Domain Modeling, Demolab, shadcn and Open Code Review skills are listed with pinned sources', async () => {
    const cards = await collect('skills', '&local_mcp=1');
    const catalog = await (await worker.request('https://helper.example/api/skills')).json();
    const expected = {
        'gemini-api-skills': { repo: 'google-gemini/gemini-skills', category: 'development', dirs: ['gemini-api-dev', 'gemini-api-cli', 'gemini-embeddings-rag', 'gemini-live-api-dev', 'gemini-omni-flash-api', 'genie-4-live-world'].map(to => ({ from: 'skills/' + to, to })) },
        'google-developer-docs': { repo: 'google/skills', category: 'development', dirs: [{ from: 'skills/developers/retrieving-developer-knowledge', to: 'retrieving-developer-knowledge' }] },
        'emil-design-eng': { repo: 'emilkowalski/skills', category: 'development', dirs: [{ from: 'skills/emil-design-eng', to: 'emil-design-eng' }] },
        'animation-performance': { repo: 'emilkowalski/skills', category: 'development', dirs: [{ from: 'skills/animation-performance', to: 'animation-performance' }] },
        'domain-modeling': { repo: 'mattpocock/skills', category: 'development', dirs: [{ from: 'skills/engineering/domain-modeling', to: 'domain-modeling' }] },
        'research-visuals': { repo: 'google-gemini/demolab', category: 'creative', dirs: [{ from: 'skills/research-visuals', to: 'research-visuals' }] },
        'gemini-frontend-design': { repo: 'google-gemini/demolab', category: 'creative', dirs: [{ from: 'skills/gemini-frontend-design', to: 'gemini-frontend-design' }] },
        'shadcn': { repo: 'shadcn-ui/ui', category: 'development', dirs: [{ from: 'skills/shadcn', to: 'shadcn' }] },
        'open-code-review-delegate': { repo: 'alibaba/open-code-review', category: 'development', dirs: [{ from: 'skills/open-code-review-delegate', to: 'open-code-review-delegate' }] },
    };
    for (const [id, spec] of Object.entries(expected)) {
        const card = cards.find(entry => entry.id === id);
        assert.equal(card?.kind, 'skill', id);
        assert.equal(card.category, spec.category, id);
        assert.equal(card.published_at, '2026-12-26', id);
        const recipe = catalog.find(skill => skill.id === id);
        assert.equal(recipe.source.type, 'github', id);
        assert.equal(recipe.source.repo, spec.repo, id);
        assert.match(recipe.source.ref, /^[0-9a-f]{40}$/, id);
        assert.deepEqual(recipe.dirs, spec.dirs, id);
        assert.deepEqual(Object.keys(card.skill_contents).sort(), spec.dirs.map(d => d.to).sort(), id);
        assert.ok(card.examples.length > 0, id);
    }
});

test('Firecrawl, Hugging Face, Appwrite, Eastmoney, AssemblyAI and Resend are listed with verified endpoints', async () => {
    const cards = await collect('apps', '&local_mcp=1&mcp_query=1');
    const get = async path => (await worker.request('https://helper.example/api' + path, {}, env)).json();
    const expected = {
        firecrawl: { category: 'research', url: 'https://mcp.firecrawl.dev/v2/mcp', auth: 'none', icon: 'firecrawl.png', skills: ['firecrawl-search'] },
        huggingface: { category: 'development', url: 'https://huggingface.co/mcp', auth: 'none', icon: 'huggingface.png', skills: ['huggingface-papers'] },
        appwrite: { category: 'development', url: 'https://mcp.appwrite.io/', auth: 'oauth', icon: 'appwrite.png', skills: [] },
        'eastmoney-miaoxiang': { category: 'research', url: 'https://mxapi.eastmoney.com/mxds/mcp', auth: 'fields', icon: 'eastmoney.png', skills: [] },
        assemblyai: { category: 'creative', url: 'https://mcp.assemblyai.com/mcp', auth: 'fields', icon: 'assemblyai.png', skills: ['aipp-assemblyai'] },
        resend: { category: 'productivity', url: 'https://mcp.resend.com/mcp', auth: 'fields', icon: 'resend.png', skills: ['email-best-practices'] },
    };
    for (const [id, spec] of Object.entries(expected)) {
        const card = cards.find(entry => entry.id === id);
        assert.equal(card?.kind, 'app', id);
        assert.equal(card.category, spec.category, id);
        assert.equal(card.published_at, '2026-12-26', id);
        assert.equal(card.icon, 'https://aipp-helper.xiejingyang.com/agent-plugin-icons/' + spec.icon, id);
        assert.ok((await readFile('public' + new URL(card.icon).pathname)).length, id);
        const { app } = await get('/apps/' + id);
        assert.equal(app.connection.transport, 'http', id);
        assert.equal(app.connection.url, spec.url, id);
        assert.equal(app.connection.auth, spec.auth, id);
        assert.deepEqual(app.skill_ids, spec.skills, id);
        if (spec.auth === 'fields') {
            const [field] = app.fields;
            assert.equal(app.fields.length, 1, id);
            assert.ok(field.secret && field.required && field.kind === 'password', id);
            if (id === 'eastmoney-miaoxiang') {
                assert.equal(field.header, 'em_api_key', id);
                assert.equal(field.prefix, undefined, id);
            } else {
                assert.equal(field.header, 'Authorization', id);
                assert.equal(field.prefix, 'Bearer ', id);
            }
        } else if (spec.auth === 'oauth') {
            assert.deepEqual(app.fields, [], id);
            assert.deepEqual(app.connection.scopes, ['openid', 'profile', 'email', 'project:all'], id);
        } else {
            assert.deepEqual(app.fields, [], id);
        }
        const english = (await get('/apps/' + id + '?lang=en')).app;
        assert.notEqual(english.description, app.description, id);
    }
});

test('Firecrawl, Hugging Face, Resend, ui-ux-pro-max, Agent Browser and Wenku skills are listed with pinned sources', async () => {
    const cards = await collect('skills', '&local_mcp=1');
    const catalog = await (await worker.request('https://helper.example/api/skills')).json();
    const expected = {
        'firecrawl-search': { repo: 'firecrawl/skills', category: 'research', dirs: [{ from: 'skills/core/firecrawl-search', to: 'firecrawl-search' }] },
        'huggingface-papers': { repo: 'huggingface/skills', category: 'research', dirs: [{ from: 'skills/huggingface-papers', to: 'huggingface-papers' }] },
        'email-best-practices': { repo: 'resend/resend-skills', category: 'productivity', dirs: [{ from: 'skills/email-best-practices', to: 'email-best-practices' }] },
        'ui-ux-pro-max': { repo: 'nextlevelbuilder/ui-ux-pro-max-skill', category: 'creative', dirs: [{ from: '.claude/skills/ui-ux-pro-max', to: 'ui-ux-pro-max' }] },
        'agent-browser': { repo: 'vercel-labs/agent-browser', category: 'development', dirs: [{ from: 'skills/agent-browser', to: 'agent-browser' }] },
        'baidu-wenku-aippt-personal': { repo: 'baidu-netdisk/bdpan-storage', category: 'creative', dirs: [{ from: 'skills/baidu-wenku-aippt-personal', to: 'baidu-wenku-aippt-personal' }] },
    };
    for (const [id, spec] of Object.entries(expected)) {
        const card = cards.find(entry => entry.id === id);
        assert.equal(card?.kind, 'skill', id);
        assert.equal(card.category, spec.category, id);
        assert.equal(card.published_at, '2026-12-26', id);
        const recipe = catalog.find(skill => skill.id === id);
        assert.equal(recipe.source.type, 'github', id);
        assert.equal(recipe.source.repo, spec.repo, id);
        assert.match(recipe.source.ref, /^[0-9a-f]{40}$/, id);
        assert.deepEqual(recipe.dirs, spec.dirs, id);
        assert.deepEqual(Object.keys(card.skill_contents).sort(), spec.dirs.map(d => d.to).sort(), id);
        assert.ok(card.examples.length > 0, id);
    }
});

test('Miro and GitLab are listed with OAuth endpoints and Tencent News is listed as a zip skill', async () => {
    const cards = await collect('apps', '&local_mcp=1&mcp_query=1');
    const get = async path => (await worker.request('https://helper.example/api' + path, {}, env)).json();
    const expected = {
        miro: { category: 'productivity', url: 'https://mcp.miro.com/', scopes: ['boards:read', 'boards:write', 'openid', 'email'], icon: 'miro.png' },
        gitlab: { category: 'development', url: 'https://gitlab.com/api/v4/mcp', scopes: ['mcp'], icon: 'gitlab.png' },
    };
    for (const [id, spec] of Object.entries(expected)) {
        const card = cards.find(entry => entry.id === id);
        assert.equal(card?.kind, 'app', id);
        assert.equal(card.category, spec.category, id);
        assert.equal(card.published_at, '2026-12-26', id);
        assert.equal(card.icon, 'https://aipp-helper.xiejingyang.com/agent-plugin-icons/' + spec.icon, id);
        assert.ok((await readFile('public' + new URL(card.icon).pathname)).length, id);
        const { app } = await get('/apps/' + id);
        assert.equal(app.connection.transport, 'http', id);
        assert.equal(app.connection.url, spec.url, id);
        assert.equal(app.connection.auth, 'oauth', id);
        assert.deepEqual(app.connection.scopes, spec.scopes, id);
        assert.deepEqual(app.fields, [], id);
        assert.deepEqual(app.skill_ids, id === 'miro' ? ['aipp-miro'] : [], id);
        const english = (await get('/apps/' + id + '?lang=en')).app;
        assert.notEqual(english.description, app.description, id);
        assert.notEqual(english.notice, app.notice, id);
    }
    const skillCards = await collect('skills', '&local_mcp=1');
    const card = skillCards.find(entry => entry.id === 'tencent-news');
    assert.equal(card?.kind, 'skill');
    assert.equal(card.category, 'research');
    assert.equal(card.published_at, '2026-12-26');
    assert.equal(card.icon, 'https://aipp-helper.xiejingyang.com/agent-plugin-icons/tencent-news.png');
    assert.ok((await readFile('public' + new URL(card.icon).pathname)).length);
    assert.ok(card.examples.length > 0);
    const catalog = await (await worker.request('https://helper.example/api/skills')).json();
    const recipe = catalog.find(skill => skill.id === 'tencent-news');
    assert.deepEqual(recipe.source, { type: 'zip', url: 'https://mat1.gtimg.com/qqcdn/qqnews/cli/hub/tencent-news.zip' });
    assert.deepEqual(recipe.dirs, [{ from: 'tencent-news', to: 'tencent-news' }]);
    assert.deepEqual(Object.keys(card.skill_contents), ['tencent-news']);
});

test('skill icons load from helper assets in the directory and Papercraft carousel', async () => {
    const ids = ['papercraft', 'obsidian-skills', 'weread-skills', 'grill-me', 'marketing-skills'];
    const cards = await collect('skills', '&local_mcp=1');
    const icons = new Set();
    for (const id of ids) {
        const card = cards.find(entry => entry.id === id);
        assert.equal(card.kind, 'skill');
        const url = new URL(card.icon);
        assert.equal(url.origin, 'https://aipp-helper.xiejingyang.com');
        assert.match(url.pathname, /^\/agent-plugin-icons\/[\w-]+\.(png|svg)$/);
        const bytes = await readFile('public' + url.pathname);
        if (url.pathname.endsWith('.png')) {
            assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
        } else {
            assert.match(bytes.toString(), /<svg\b/);
        }
        icons.add(card.icon);
    }
    assert.equal(icons.size, ids.length);
    const home = await get('/home?local_mcp=1');
    const slides = home.featured.filter(slide => slide.item.id === 'papercraft');
    assert.equal(slides.length, 1);
    assert.equal(slides[0].type, 'skill');
    assert.equal(slides[0].item.icon, cards.find(card => card.id === 'papercraft').icon);
    assert.equal(slides[0].includes, 'xikhar');
});

test('every discoverable item has a local brand asset and official skills have usage examples', async () => {
    const options = '&local_mcp=1&mcp_query=1';
    const cards = [...await collect('apps', options), ...await collect('skills', options)];
    for (const card of cards) {
        assert.ok(card.icon, card.id);
        for (const icon of [card.icon, card.icon_dark].filter(Boolean)) {
            const url = new URL(icon);
            assert.equal(url.origin, 'https://aipp-helper.xiejingyang.com');
            assert.match(url.pathname, /^\/agent-plugin-icons\/[\w-]+\.(png|svg|jpg|ico)$/);
            assert.ok((await readFile('public' + url.pathname)).length, card.id);
        }
        if (card.kind === 'skill') {
            assert.ok(card.examples?.length, card.id);
            assert.ok(card.skill_count > 0, card.id);
            assert.equal(Object.keys(card.skill_contents).length, card.skill_count);
            assert.ok(Object.values(card.skill_contents).every(text => text.trim()), card.id);
        }
    }
    const home = await get('/home');
    for (const slide of home.featured) assert.deepEqual(slide.icons, []);
});

test('skill details list exactly the directories installed by explicit GitHub recipes', async () => {
    const contents = JSON.parse(await readFile('src/worker/data/skill-contents.json', 'utf8'));
    const catalog = await (await worker.request('https://helper.example/api/skills')).json();
    const cards = new Map((await collect('skills')).map(card => [card.id, card]));
    const targets = new Set();
    for (const skill of catalog) {
        if (!skill.dirs?.length || skill.source.type !== 'github') continue;
        const card = cards.get(skill.id);
        assert.match(skill.source.ref, /^[a-f0-9]{40}$/, skill.id);
        const listed = appOnly.has(skill.id) ? contents[skill.id] : card.skill_contents;
        assert.deepEqual(Object.keys(listed).sort(), skill.dirs.map(d => d.to).sort(), skill.id);
        for (const dir of skill.dirs) {
            assert.ok(!targets.has(dir.to), dir.to);
            targets.add(dir.to);
        }
    }
});

const allRemoteFlags = '&local_mcp=1&mcp_query=1&mcp_instance=1&mcp_oauth_ext=1&mcp_ragflow=1';

test('Stitch, Agent Reach Cloud and Lusor have one discovery card and an installable related skill', async () => {
    const recipes = await (await worker.request('https://helper.example/api/skills')).json();
    const entries = [
        ['stitch', 'google-stitch', 'stitch-design-md'],
        ['agent reach', 'agent-reach-cloud', 'aipp-agent-reach-cloud'],
        ['lusor', 'lusor', 'aipp-lusor'],
    ];
    for (const [query, id, skill] of entries) {
        assert.equal(recipes.filter(s => s.id === skill).length, 1);
        for (const flags of ['', allRemoteFlags]) {
            const search = '&q=' + encodeURIComponent(query) + flags;
            const apps = await collect('apps', search);
            assert.deepEqual(apps.map(a => a.id), [id]);
            assert.equal(apps[0].skill_count, 1);
            assert.deepEqual(await collect('skills', search), []);
        }
        const {app} = await (await worker.request('https://helper.example/api/apps/' + id, {}, env)).json();
        assert.deepEqual(app.skill_ids, [skill]);
        if (id === 'google-stitch') {
            assert.equal(app.fields[0].header, 'X-Goog-Api-Key');
        } else {
            assert.deepEqual(app.fields, []);
            assert.equal(app.connection.transport, 'http');
            assert.equal(app.connection.auth, 'oauth');
            if (id === 'agent-reach-cloud') {
                assert.equal(app.connection.url, 'https://agent-reach.ai/mcp/');
                assert.equal(app.connection.oauth_resource, 'https://agent-reach.ai/mcp');
                assert.deepEqual(app.connection.scopes, ['reach']);
                assert.match(app.notice, /按量计费/);
            } else {
                assert.equal(app.connection.url, 'https://mcp.lusor.ai/mcp');
                assert.match(app.notice, /操作手机/);
                const guide = await readFile('app-guides/aipp-lusor.md', 'utf8');
                assert.deepEqual([...new Set(guide.match(/lusor_\w+/g))].sort(), [
                    'lusor_check_connection', 'lusor_get_phone', 'lusor_list_phones', 'lusor_screen_state', 'lusor_screenshot',
                ]);
            }
        }
    }
});

test('remote guides are small single-file archives tied to the displayed service and icon', async () => {
    const apps = await collect('apps', allRemoteFlags);
    const cards = await collect('skills', allRemoteFlags);
    const recipes = await (await worker.request('https://helper.example/api/skills')).json();
    const guides = JSON.parse(await readFile('src/worker/data/app-guides.json', 'utf8'));
    for (const [id, guide] of Object.entries(guides)) {
        const appId = id.slice('aipp-'.length);
        const recipe = recipes.find(s => s.id === id);
        if (['new-relic', 'redis-docs'].includes(appId)) {
            assert.ok(!recipe && !cards.some(c => c.id === id) && !apps.some(c => c.id === appId));
            assert.equal((await worker.request('https://helper.example/api/apps/' + appId + '?lang=en' + allRemoteFlags, {}, env)).status, 404);
            continue;
        }
        const card = cards.find(c => c.id === id);
        const app = apps.find(a => a.id === appId);
        assert.ok(app && recipe, id);
        if (appOnly.has(id)) {
            assert.equal(card, undefined);
            assert.equal(store.skills[id].publisher, 'AIPP');
            assert.equal(store.skills[id].category, app.category);
            assert.equal(new URL(app.icon).pathname, '/agent-plugin-icons/' + store.skills[id].icon);
        } else {
            assert.equal(card.publisher, 'AIPP');
            assert.equal(card.icon, app.icon);
            assert.equal(card.category, app.category);
        }
        assert.ok((await readFile('public' + new URL(app.icon).pathname)).length > 128);
        const detail = await (await worker.request('https://helper.example/api/apps/' + appId + '?lang=en' + allRemoteFlags, {}, env)).json();
        assert.ok(detail.app.skill_ids.includes(id));
        assert.equal(detail.app.connection.transport, 'http');
        assert.deepEqual(recipe.dirs, [{from: id, to: id}]);
        assert.equal(recipe.source.url, 'https://aipp-helper.xiejingyang.com/app-guides/' + guide.archive);
        const zip = await readFile('public' + new URL(recipe.source.url).pathname);
        const source = await readFile('app-guides/' + id + '.md', 'utf8');
        assert.ok(zip.length < 8192);
        assert.equal(zip.readUInt32LE(0), 0x04034b50);
        assert.equal(zip.readUInt16LE(8), 0); // Stored, no compression
        const end = 30 + zip.readUInt16LE(26);
        assert.equal(zip.subarray(30, end).toString(), 'guides/' + id + '/SKILL.md');
        assert.equal(zip.subarray(end + zip.readUInt16LE(28), end + zip.readUInt16LE(28) + zip.readUInt32LE(18)).toString(), source.replaceAll('\r\n', '\n'));
        assert.equal(zip.readUInt16LE(zip.length - 12), 1); // Single central directory entry
    }
});

test('extended OAuth recipes and their guides are hidden on incompatible clients', async () => {
    const flags = '&mcp_query=1&mcp_instance=1&local_mcp=1';
    const before = await collect('apps', flags);
    const current = await collect('apps', allRemoteFlags);
    const oldSkills = await collect('skills', flags);
    const details = async id => (await (await worker.request('https://helper.example/api/apps/' + id + '?lang=zh-CN' + allRemoteFlags, {}, env)).json()).app;
    for (const id of ['make', 'adobe-developers', 'metabase', 'hubspot']) {
        assert.ok(current.some(c => c.id === id));
        assert.ok(!before.some(c => c.id === id));
        assert.ok(!oldSkills.some(c => c.id === 'aipp-' + id));
        assert.equal((await worker.request('https://helper.example/api/apps/' + id + '?lang=en' + flags, {}, env)).status, 404);
        const app = await details(id);
        assert.equal(app.connection.auth, 'oauth');
        if (id === 'metabase') {
            assert.equal(app.fields[0].kind, 'metabase_url');
            assert.deepEqual(app.skill_ids, ['metabase-learning']);
        } else if (id === 'hubspot') {
            assert.equal(app.connection.oauth_client_auth, 'client_secret_post');
            assert.ok(app.fields[1].secret && app.fields[1].required && !app.fields[1].default);
        } else {
            assert.equal(app.connection.oauth_client_auth, 'dcr_client_secret_post');
            assert.deepEqual(app.fields, []);
        }
    }
    for (const prefix of ['https://helper.example/api/apps/page', base + '/apps', base + '/skills']) {
        const url = prefix + '?lang=zh-CN' + flags;
        const v = (await (await worker.request(url)).json()).version;
        assert.equal((await worker.request(url + '&mcp_oauth_ext=1&version=' + v)).status, 409);
    }
    const lexiang = await details('lexiang');
    assert.deepEqual(lexiang.fields.map(f => [f.secret, f.query_param, f.header]), [[true, 'company_from', undefined], [true, undefined, 'Authorization']]);
    assert.equal((await details('mapbox')).fields[0].prefix, 'Bearer ');
    assert.equal((await details('postman')).connection.url, 'https://mcp.postman.com/minimal');
});

test('remote services use the expected origin and keep credentials out of public URLs', async () => {
    const gated = new Map([['baidu-map-docs', 'ak'], ['amap-ride', 'key'], ['didi', 'key']]);
    const expected = new Map([
        ['processon', 'https://www.processon.com/api/activity/mcp'],
        ['baidu-map-docs', 'https://docs.map.baidu.com/mcp/'],
        ['lucid', 'https://mcp.lucid.app/mcp'],
        ['anarlog', 'https://api.anarlog.so/mcp'],
        ['prisma', 'https://mcp.prisma.io/mcp'],
        ['aws-core', 'https://aws-mcp.us-east-1.api.aws/mcp'],
        ['fenxiang', 'https://api.fenxianglife.com/njia/mcp'],
        ['didi', 'https://mcp.didichuxing.com/mcp-servers'],
        ['amap-ride', 'https://mcp.amap.com/rest/amap_car/dev/mcp'],
    ]);
    const legacyApps = await collect('apps');
    const legacySkills = await collect('skills');
    for (const [id, url] of expected) {
        const endpoint = 'https://helper.example/api/apps/' + id;
        const {app} = await (await worker.request(endpoint + '?mcp_query=1', {}, env)).json();
        assert.equal(app.connection.url, url);
        assert.deepEqual(app.skill_ids, ['aipp-' + id]);
        assert.equal(legacyApps.some(item => item.id === id), !gated.has(id));
        assert.equal(legacySkills.some(item => item.id === 'aipp-' + id), !gated.has(id));
        if (gated.has(id) || id === 'processon') {
            assert.equal(app.connection.auth, 'fields');
            assert.equal(app.fields.length, 1);
            const [field] = app.fields;
            assert.ok(field.secret && field.required && !field.default);
            if (gated.has(id)) {
                assert.equal((await worker.request(endpoint, {}, env)).status, 404);
                assert.equal(field.query_param, gated.get(id));
                assert.ok(!field.header);
            } else {
                assert.equal(field.header, 'Authorization');
                assert.equal(field.prefix, 'Bearer ');
            }
        } else {
            assert.equal(app.connection.auth, id === 'fenxiang' ? 'none' : 'oauth');
            assert.deepEqual(app.fields, []);
        }
    }
});

test('AIPP desktop packs have matching install receipts and expose only their intended commands', async () => {
    const {createHash} = await import('node:crypto');
    const hash = value => createHash('sha256').update(value).digest('hex');
    const length = value => {
        const size = Buffer.alloc(8);
        size.writeBigUInt64LE(BigInt(value.length));
        return size;
    };
    const commands = {
        'chrome-devtools': 'chrome-devtools-mcp@1.17.0',
        doc2x: '@noedgeai-org/doc2x-mcp@0.1.7',
        excalidraw: 'mcp-excalidraw-server@2.2.0',
        firebase: './firebase.cjs',
        'godot-editor': 'godot-editor-mcp==2026.12.11',
    };
    const endpoint = 'https://helper.example/api/agent-plugins/';
    const cards = [...await collect('apps', allRemoteFlags), ...await collect('skills', allRemoteFlags)];
    for (const slug of [...Object.keys(commands), 'visual-explainer', 'horizon']) {
        const folder = 'plugins/' + slug;
        const matches = cards.filter(item => item.id === folder);
        assert.equal(matches.length, 1, slug);
        const [card] = matches;
        assert.equal(card.tab, commands[slug] ? 'apps' : 'skills');
        assert.equal(card.connector_count, commands[slug] ? 1 : 0);
        assert.equal(card.skill_count, 1);
        assert.notEqual(card.category, 'other');
        const query = new URLSearchParams({repo:card.source.repo, ref:card.source.git_ref, path:folder});
        const preview = await (await worker.request(endpoint + 'preview?' + query, {}, env)).json();
        assert.equal(preview.key, hash(card.source.repo.toLowerCase() + '/' + folder).slice(0,24));
        assert.equal(preview.digest, card.digest);
        assert.equal(preview.skills[0].name, 'aipp-' + slug);
        assert.equal(preview.skills[0].content, (await readFile(folder + '/' + preview.skills[0].path, 'utf8')).replaceAll('\r\n','\n'));
        if (commands[slug]) {
            const {config} = preview.servers[0];
            assert.ok(config.args.includes(commands[slug]));
            assert.equal(config.command, slug === 'firebase' ? 'node' : slug === 'godot-editor' ? 'uvx' : 'npx');
            assert.ok(!config.args.join(' ').includes('@latest'));
            if (slug === 'doc2x') assert.equal(config.env.DOC2X_API_KEY, '${DOC2X_API_KEY}');
            if (slug === 'chrome-devtools') assert.ok(config.args.includes('--isolated'));
            if (slug === 'godot-editor') assert.ok(config.args.includes('--no-python-downloads'));
        } else assert.deepEqual(preview.servers, []);
        const content = createHash('sha256');
        const modeHash = createHash('sha256');
        for (const name of [...preview.files].sort()) {
            const data = name.endsWith('.png') ? await readFile(folder + '/' + name)
                : Buffer.from((await readFile(folder + '/' + name, 'utf8')).replaceAll('\r\n','\n'));
            assert.equal(hash(data), preview.file_hashes[name]);
            content.update(length(name)).update(name).update(length(data)).update(data);
        }
        modeHash.update(content.digest('hex'));
        for (const name of [...preview.files].sort()) {
            const mode = Buffer.alloc(4);
            mode.writeUInt32LE(0o644);
            modeHash.update(length(name)).update(name).update(mode);
        }
        assert.equal(modeHash.digest('hex'), card.digest);
        assert.equal((await worker.request(endpoint + 'archive?' + query + '&revision=stale', {}, env)).status, 409);
        query.set('revision', preview.revision);
        const archive = await worker.request(endpoint + 'archive?' + query, {}, env);
        assert.equal(archive.status, 200);
        const bytes = Buffer.from(await archive.arrayBuffer());
        assert.ok(bytes.length < 64 * 1024);
        assert.equal(hash(bytes), archive.headers.get('X-AIPP-SHA256'));
    }
});

test('December 31 services offer one application each with its own companion', async () => {
    const apps = await collect('apps', allRemoteFlags);
    const skills = await collect('skills', allRemoteFlags);
    for (const [id, url, auth] of [
        ['qcc', 'https://agent.qcc.com/mcp/company/stream', 'oauth'],
        ['biji', 'https://openapi.biji.com/mcp', 'oauth'],
        ['moss', 'https://moss-mcp.moss.cn/mcp', 'oauth'],
        ['ardot', 'https://ardot.tencent.com/mcp', 'oauth'],
        ['wolfram-cloud', 'https://agenttools.wolfram.com/mcp', 'none'],
        ['ragflow', 'https://instance.invalid/api/v1/mcp', 'fields'],
    ]) {
        const [card, duplicate] = apps.filter(item => item.id === id);
        assert.ok(card && !duplicate, id);
        assert.equal(card.skill_count, 1);
        assert.equal(card.published_at, '2026-12-31');
        assert.ok(!skills.some(item => item.id === 'aipp-' + id));
        const {app} = await (await worker.request('https://helper.example/api/apps/' + id + '?lang=zh-CN' + allRemoteFlags, {}, env)).json();
        assert.equal(app.connection.url, url);
        assert.equal(app.connection.auth, auth);
        assert.deepEqual(app.skill_ids, ['aipp-' + id]);
        if (id === 'biji') {
            assert.ok(app.connection.scopes.includes('note.content.read'));
            assert.ok(app.connection.scopes.every(scope => scope.endsWith('.read')));
        }
        if (id === 'ragflow') {
            const [address, token] = app.fields;
            assert.equal(address.kind, 'ragflow_url');
            assert.ok(address.required && !address.default && !address.header);
            assert.ok(token.required && token.secret && !token.default);
            assert.equal(token.header, 'Authorization');
            assert.equal(token.prefix, 'Bearer ');
        }
    }
});

test('RAGFlow requires both instance support and the RAGFlow endpoint format', async () => {
    const root = 'https://helper.example/api/';
    for (const path of ['apps/page', 'v2/apps']) {
        const url = root + path + '?q=ragflow&mcp_oauth_ext=1';
        const old = await (await worker.request(url + '&mcp_instance=1')).json();
        assert.deepEqual(old.items, []);
        const current = url + '&mcp_instance=1&mcp_ragflow=1';
        assert.deepEqual((await (await worker.request(current)).json()).items.map(item => item.id), ['ragflow']);
        assert.equal((await worker.request(current + '&version=' + old.version)).status, 409);
    }
    for (const flags of ['', '?mcp_instance=1', '?mcp_ragflow=1']) {
        assert.equal((await worker.request(root + 'apps/ragflow' + flags, {}, env)).status, 404);
    }
});

test('official CLI skill bundles include shared skills and Teach installs only its own directory', async () => {
    const recipes = await (await worker.request('https://helper.example/api/skills')).json();
    const cards = await collect('skills');
    for (const [id, prefix, count, shared] of [
        ['wecom-cli', 'skills/', 15, 'wecomcli-shared'],
        ['dingtalk-workspace', 'multi/', 16, 'dingtalk-shared'],
        ['teach', 'skills/productivity/', 1, 'teach'],
    ]) {
        const card = cards.find(item => item.id === id);
        const recipe = recipes.find(item => item.id === id);
        assert.equal(card.skill_count, count);
        assert.equal(recipe.dirs.length, count);
        assert.ok(Object.hasOwn(card.skill_contents, shared));
        assert.deepEqual(recipe.dirs, Object.keys(card.skill_contents).map(to => ({from: prefix + to, to})));
        if (id === 'dingtalk-workspace') {
            assert.equal(recipe.source.url, 'https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli/releases/download/v1.0.74/dws-skills.zip');
        }
    }
});

test('v2 form negotiation keeps home, pages, skills and legacy caches consistent',async () => {
    const flags='local_mcp=1&mcp_query=1&mcp_oauth_ext=1';
    const modern=flags+'&mcp_form=2';
    const legacy=flags+'&mcp_instance=1&mcp_ragflow=1';
    const current=await get('/home?'+modern);
    assert.notEqual(current.version,(await get('/home?'+legacy)).version);
    for (const tab of ['apps','skills']) {
        const ids=async q => (await collect(tab,'&'+q)).map(item=>item.id).sort();
        const found=await ids(modern+'&version='+current.version);
        assert.deepEqual(found,await ids(legacy));
        if(tab==='apps') for(const id of ['n8n','ragflow','metabase','jianying']) assert.ok(found.includes(id));
        assert.equal((await worker.request(base+'/'+tab+'?'+legacy+'&version='+current.version)).status,409);
    }
});

test('a new declarative app needs no product flag and never reaches v1 clients', async () => {
    const data = JSON.parse(await readFile('src/worker/data/apps.json','utf8'));
    const sample = {
        ...data.apps.find(a=>a.id==='n8n'),id:'sample-new',name:'Sample',skill_ids:[],plugin_source:undefined,
        form:{version:2,endpoint:{kind:'base',field:'instance',suffix:'/api/v1/mcp'},rules:{token:{min_length:7}}},
    };
    data.apps.push(sample,{...sample,id:'future',form:{version:3,endpoint:{kind:'fixed'}}});
    const output=await build({entryPoints:['src/worker/index.ts'],bundle:true,platform:'node',format:'esm',write:false,
        plugins:[{name:'sample',setup(b){b.onLoad({filter:/[\\/]data[\\/]apps\.json$/},()=>({contents:JSON.stringify(data),loader:'json'}))}}]});
    const custom=(await import('data:text/javascript;base64,'+Buffer.from(output.outputFiles[0].text).toString('base64'))).default;
    for (const [query,visible] of [['mcp_form=2',true],['mcp_instance=1&mcp_ragflow=1',false],['',false]]) {
        const detail=await custom.request('https://helper.example/api/apps/sample-new?'+query,{},env);
        assert.equal(detail.status,visible?200:404);
        if(visible) assert.deepEqual((await detail.json()).app.form,sample.form);
        const page=await (await custom.request(base+'/apps?q=Sample&'+query)).json();
        assert.equal(page.items.some(item=>item.id===sample.id),visible);
        assert.ok(page.items.every(item=>item.id!=='future'));
    }
});
