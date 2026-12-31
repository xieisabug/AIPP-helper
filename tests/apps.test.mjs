import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const bundled = await build({ entryPoints: ['src/worker/index.ts'], bundle: true, platform: 'node', format: 'esm', write: false });
const { default: worker } = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`);
const env={ASSETS:{fetch:async request=>new Response(await readFile('public'+new URL(request.url).pathname))}};
test('home supports conditional requests and previous desktop clients', async () => {
    const url='https://helper.example/api/apps';
    const response=await worker.request(url);
    const home=await response.json();
    assert.ok(home.categories.length);
    assert.equal(home.apps,undefined);
    const etag=response.headers.get('etag');
    for(const candidate of [etag,'W/'+etag,'*']) {
        assert.equal((await worker.request(url,{headers:{'If-None-Match':candidate}})).status,304);
    }
    const legacy=await (await worker.request(url,{headers:{Accept:'*/*'}})).json();
    assert.ok(legacy.apps.some(a=>a.id==='runway' && a.connection.auth==='oauth'));
    assert.ok(legacy.apps.every(a=>!a.tool_summaries));
});
test('Runway detail includes the OAuth recipe, official icon and tool summaries', async () => {
    const {app}=await (await worker.request('https://helper.example/api/apps/runway',{},env)).json();
    assert.equal(app.icon,'https://aipp-helper.xiejingyang.com/agent-plugin-icons/runway.png');
    const logo=await readFile('public'+new URL(app.icon).pathname);
    assert.equal(logo.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(app.connection.auth,'oauth');
    assert.equal(Object.keys(app.tool_summaries).length,48);
});
test('Simular Box is discoverable and links its OAuth connection to the pinned desktop skill', async () => {
    const base = 'https://helper.example/api';
    const get = async path => (await worker.request(base + path, {}, env)).json();
    const {items} = await get('/apps/page?category=development&scope=native&q=simular');
    assert.deepEqual(items.map(item => item.id), ['simular-box']);
    const {app} = await get('/apps/simular-box');
    assert.deepEqual(app.connection, {
        transport: 'http', url: 'https://mcp.box.simular.ai/mcp', auth: 'oauth', scopes: ['boxes', 'connect'],
    });
    const english = (await get('/apps/simular-box?lang=en')).app;
    assert.deepEqual(Object.keys(app.tool_summaries), Object.keys(english.tool_summaries));
    assert.notEqual(app.tool_summaries.shell, english.tool_summaries.shell);
    assert.deepEqual(app.skill_ids, []);
    const source = app.plugin_source;
    const params = new URLSearchParams({repo: source.repo, ref: source.git_ref, path: source.path});
    const preview = await get('/agent-plugins/preview?' + params);
    assert.equal(preview.revision, '2500c46b5bca1d6cda1af20c4d66381bb74c03ee');
    assert.deepEqual(preview.skills.map(s => s.name), ['box', 'get-started']);
    assert.equal(preview.servers[0].config.url, app.connection.url);
    const archive = await worker.request(base + '/agent-plugins/archive?' + params + '&revision=' + preview.revision, {}, env);
    assert.equal(archive.status, 200);
    assert.equal(archive.headers.get('x-aipp-revision'), preview.revision);
    assert.ok(app.icon.startsWith('https://aipp-helper.xiejingyang.com/agent-plugin-icons/'));
    const logo = await readFile('public' + new URL(app.icon).pathname);
    assert.equal(logo.subarray(0,8).toString('hex'), '89504e470d0a1a0a');
});
test('directory search offers only the Gamma API key connection', async () => {
    const base = 'https://helper.example/api/apps';
    const page = await (await worker.request(base + '/page?scope=native&category=creative&q=gamma')).json();
    assert.deepEqual(page.items.map(item => item.id), ['gamma-api']);
    assert.equal((await worker.request(base + '/gamma')).status, 404);
});
test('unknown app returns a JSON 404 instead of the SPA', async () => {
    const response = await worker.request('https://helper.example/api/apps/not-found');
    assert.equal(response.status, 404);
    assert.equal((await response.json()).error, 'app_not_found');
});
test('existing Skills and plugin catalog endpoints remain available', async () => {
    for (const path of ['skills', 'plugins']) {
        const response = await worker.request(`https://helper.example/api/${path}`);
        assert.equal(response.status, 200);
        assert.ok(Array.isArray(await response.json()));
    }
});
test('application manifests contain no secret defaults or executable hooks', async () => {
    const catalog = JSON.parse(await readFile('src/worker/data/apps.json', 'utf8'));
    for (const app of catalog.apps) {
        const endpoint = new URL(app.connection.url);
        assert.equal(endpoint.protocol, 'https:');
        assert.equal(endpoint.username + endpoint.password, '');
        assert.doesNotMatch(app.connection.url, /[?#]/);
        const params = new Set();
        for (const field of app.fields) {
            if (!('query_param' in field)) continue;
            assert.equal(app.connection.transport, 'http');
            assert.equal(app.connection.auth, 'fields');
            assert.ok(field.secret && !field.prefix && field.header == null);
            assert.ok(['text', 'password'].includes(field.kind));
            assert.match(field.query_param, /^[A-Za-z0-9._~-]+$/);
            assert.ok(!params.has(field.query_param));
            params.add(field.query_param);
        }
        assert.ok(['http', 'http_api', 'managed_cli'].includes(app.connection.transport));
        assert.equal(app.connection.command, undefined);
        assert.ok(app.platforms.length);
        for (const field of app.fields) if (field.secret) assert.ok(!field.default);
    }
});
test('home previews are bounded and pages cover the directory exactly once', async () => {
    const base='https://helper.example/api/apps';
    const res=await worker.request(base+'?lang=zh-CN');
    const raw=await res.text();
    const home=JSON.parse(raw);
    assert.ok(Buffer.byteLength(raw)<24000);
    for (const field of ['tool_summaries','connection','archive','fields','skills']) assert.ok(!raw.includes('"'+field+'":'));
    const ids=new Set();
    for (const group of home.categories) {
        assert.equal(group.items.length,Math.min(6,group.total));
        const all=[];
        let cursor=0;
        do {
            const page=await (await worker.request(base+'/page?category='+group.id+'&cursor='+cursor+'&version='+home.version)).json();
            assert.ok(page.items.length<=18);
            all.push(...page.items); cursor=page.next_cursor;
        } while(cursor!==null);
        assert.equal(all.length,group.total);
        assert.deepEqual(all.slice(0,6),group.items);
        for(const item of all){assert.ok(!ids.has(item.id));ids.add(item.id);}
    }
    assert.equal(ids.size,132);
    const search=await (await worker.request(base+'/page?q=zotero')).json();
    assert.ok(search.items.some(e=>e.name.toLowerCase()==='zotero'));
    assert.equal((await worker.request(base+'/page?version=stale')).status,409);
    assert.equal((await worker.request(base+'/page?cursor=-1')).status,400);
    const detail=async lang=>(await (await worker.request(base+'/runway?lang='+lang,{},env)).json()).app;
    const zh=await detail('zh-CN'),en=await detail('en');
    assert.deepEqual(Object.keys(zh.tool_summaries),Object.keys(en.tool_summaries));
    assert.notEqual(zh.tool_summaries.generate_video,en.tool_summaries.generate_video);
    console.log('Home bytes:',Buffer.byteLength(raw),'groups:',home.categories.length,'items:',ids.size);
});

test('Gamma API key detail publishes complete REST operations and keeps credentials client-side', async () => {
    const base = 'https://helper.example/api/apps';
    const zh = (await (await worker.request(base + '/gamma-api', {}, env)).json()).app;
    const en = (await (await worker.request(base + '/gamma-api?lang=en', {}, env)).json()).app;
    assert.equal(zh.connection.url, 'https://public-api.gamma.app');
    assert.equal(zh.connection.transport, 'http_api');
    assert.equal(zh.connection.auth, 'fields');
    assert.equal(zh.fields[0].header, 'X-API-KEY');
    assert.equal(zh.fields[0].secret, true);
    const api = zh.connection.http_api;
    assert.equal(api.key_url, 'https://gamma.app/settings/api-keys');
    assert.equal(api.probe, 'get_me');
    const cases = JSON.parse(await readFile('tests/fixtures/gamma-api-cases.json', 'utf8'));
    const names = api.tools.map(t => t.name).sort();
    assert.equal(names.length, 26);
    assert.deepEqual(names, [...new Set(cases.map(c => c.tool))].sort());
    assert.deepEqual(names, Object.keys(zh.tool_summaries).sort());
    assert.deepEqual(names, Object.keys(en.tool_summaries).sort());
    for (const c of cases) {
        const op = api.tools.find(t => t.name === c.tool);
        const path = op.path.replace(/\{(\w+)\}/g, (_, key) => encodeURIComponent(c.args[key]));
        assert.equal(op.method + ' ' + path, c.wire.split('?')[0]);
        for (const key of op.input_schema.required ?? []) assert.ok(key in c.args);
    }
    const image = cases.find(c => c.tool === 'create_image_generation').reply;
    const imageResult = cases.find(c => c.tool === 'get_image_generation_status' && c.args.id === image.imageGenerationId).reply;
    assert.equal(imageResult.status, 'completed');
    assert.match(imageResult.image.url, /\.png$/);
    const generation = cases.find(c => c.tool === 'create_generation').reply;
    const deck = cases.find(c => c.tool === 'get_generation_status' && c.args.id === generation.generationId).reply;
    assert.equal(deck.status, 'completed');
    for (const format of ['pptx', 'pdf']) {
        const job = cases.find(c => c.tool === 'export_gamma' && c.args.gammaId === deck.gammaId && c.args.body.exportAs === format).reply;
        const file = cases.find(c => c.tool === 'get_export_status' && c.args.id === job.exportId).reply;
        assert.equal(file.status, 'completed');
        assert.ok(file.exportUrl.endsWith('.' + format));
    }
    assert.deepEqual(en.connection, zh.connection);
    const old = await (await worker.request(base, {headers:{Accept:'*/*'}})).json();
    assert.ok(!old.apps.some(a => a.id === 'gamma-api'));
    assert.ok(!old.apps.some(a => a.id === 'gamma'));
});

test('managed CLI details publish pinned artifacts, bundled Skills and read-only tools', async () => {
    const assets = {ASSETS:{fetch:async request=>{
        try { return new Response(await readFile('public'+new URL(request.url).pathname)); }
        catch { return new Response(null,{status:404}); }
    }}};
    for (const id of ['feishu-cli','douyin-cli']) {
        const query=id==='feishu-cli'?'飞书':'抖音';
        const page=await (await worker.request('https://helper.example/api/apps/page?managed_cli=1&q='+encodeURIComponent(query))).json();
        assert.ok(page.items.some(i=>i.id===id));
        const url = 'https://helper.example/api/apps/'+id;
        const legacy = await worker.request(url+'?cli_local=1&cli_args=1',{},assets);
        if (id === 'feishu-cli') {
            const previous = (await legacy.json()).app.connection.managed_cli;
            assert.deepEqual(previous.tools.map(tool => tool.name), ['list_skill_guides']);
            assert.equal(previous.probe_tool, 'list_skill_guides');
        } else {
            assert.equal(legacy.status,426);
        }
        const current = await worker.request(url+'?cli_local=1&cli_args=1&cli_text=1',{headers:{'If-None-Match':legacy.headers.get('ETag')}},assets);
        assert.equal(current.status,200);
        const {app} = await current.json();
        const recipe = app.connection.managed_cli;
        assert.equal(recipe.version, app.version);
        const icon = new URL(app.icon);
        assert.equal(icon.origin, 'https://aipp-helper.xiejingyang.com');
        assert.equal(page.items.find(i=>i.id===id).icon, app.icon);
        assert.match(icon.pathname,/^\/agent-plugin-icons\//);
        assert.equal((await readFile('public'+icon.pathname)).subarray(0,3).toString('hex'),'ffd8ff');
        if (id === 'douyin-cli') {
            assert.deepEqual(recipe.identity.profile.argv, ['user','profile']);
            assert.ok(recipe.identity.profile.labels.includes('/data/data/user_info/nickname'));
        }
        if (id === 'douyin-cli') {
            assert.match(recipe.login.qr_hint, /抖音.*扫一扫/);
            assert.ok(recipe.tools.every(tool => !tool.local));
            assert.deepEqual(recipe.tools.map(tool => tool.name), ['cli_help']);
            assert.equal(recipe.probe_tool,'cli_help');
        } else {
            assert.deepEqual(recipe.tools.map(tool => tool.name), ['list_skill_guides','cli_help']);
            assert.ok(recipe.tools.every(tool => tool.local));
            assert.deepEqual(recipe.tools[0].argv,['skills','list','--json']);
        }
        const help = recipe.tools.find(tool => tool.name === 'cli_help');
        assert.deepEqual(help.argv,['--help']);
        assert.equal(help.output,'text');
        assert.equal(help.parameters,undefined);
        assert.deepEqual(app.platforms, ['windows','macos','linux']);
        const targets = ['windows-x86_64','windows-aarch64','linux-x86_64','linux-aarch64','macos-x86_64','macos-aarch64'];
        if (id === 'feishu-cli') targets.push('linux-riscv64');
        assert.deepEqual(Object.keys(recipe.platforms).sort(),targets.sort());
        for (const target of targets) {
            const platform = recipe.platforms[target];
            assert.equal(platform.archives.filter(a=>a.binary).length,1);
            assert.ok(platform.archives.some(a=>a.skills));
            assert.match(platform.binary_sha256,/^[a-f0-9]{64}$/);
            for (const archive of platform.archives) assert.match(archive.sha256,/^[a-f0-9]{64}$/);
            if (id === 'douyin-cli' && !target.startsWith('windows-')) {
                const url = new URL(platform.update_endpoints.DOUYIN_OPEN_CLI_VERSION_ENDPOINT);
                const pin = JSON.parse(await readFile('public'+url.pathname, 'utf8'));
                assert.equal(pin.data.latest_version,recipe.version);
                assert.equal(Boolean(platform.login_unavailable),target === 'linux-aarch64');
            }
        }
        assert.notEqual(recipe.platforms['windows-x86_64'].binary_sha256, recipe.platforms['windows-aarch64'].binary_sha256);
        if (recipe.probe_tool) assert.ok(recipe.tools.some(t=>t.name===recipe.probe_tool && !t.parameters));
        if (recipe.login.code) assert.ok(recipe.login.complete.includes('{code}'));
        assert.ok(recipe.identity.ids.every(pointer=>pointer.startsWith('/')));
        assert.ok(recipe.tools.every(t=> !t.argv.includes('--yes')));
    }
});

test('Jianying is one creative app with a downloadable local MCP and companion Skill', async () => {
    const base = 'https://helper.example/api';
    const get = async path => (await worker.request(base + path, {}, env)).json();
    const { items } = await get('/v2/apps?category=creative&q=剪映');
    assert.equal(items.length, 1);
    const [card] = items;
    assert.equal(card.name, '剪映');
    assert.equal(card.connector_count, 1);
    assert.equal(card.skill_count, 1);
    const page = await get('/apps/page?category=creative&q=jianying');
    assert.deepEqual(page.items.map(i => i.source), [card.source]);
    const params = new URLSearchParams({repo:card.source.repo, ref:card.source.git_ref, path:card.source.path});
    const preview = await get('/agent-plugins/preview?' + params);
    assert.equal(preview.digest, card.digest);
    assert.equal(preview.skills[0].name, 'jianying-create');
    assert.deepEqual(preview.servers, [{name:'jianying', reason:null, config:{
        type:'stdio', command:'npx', args:['-y','--registry=https://registry.npmjs.org/','@capcut/jianying-mcp@latest']
    }}]);
    params.set('revision', preview.revision);
    const archive = await worker.request(base + '/agent-plugins/archive?' + params, {}, env);
    assert.equal(archive.status, 200);
    const { createHash } = await import('node:crypto');
    assert.equal(createHash('sha256').update(new Uint8Array(await archive.arrayBuffer())).digest('hex'), archive.headers.get('X-AIPP-SHA256'));
});

test('local MCP clients receive one pinned Jianying app and a separate companion Skill', async () => {
    const base = 'https://helper.example/api';
    for (const endpoint of ['/apps/page', '/v2/apps']) {
        const query = base + endpoint + '?category=creative&q=剪映';
        const legacy = await (await worker.request(query)).json();
        const local = await (await worker.request(query + '&local_mcp=1')).json();
        assert.deepEqual(legacy.items.map(item => item.id), ['plugins/jianying']);
        assert.deepEqual(local.items.map(item => item.id), ['jianying']);
        assert.equal(local.items[0].kind, 'app');
        assert.notEqual(local.version, legacy.version);
        assert.equal((await worker.request(query + '&local_mcp=1&version=' + legacy.version)).status, 409);
    }
    assert.equal((await worker.request(base + '/apps/jianying')).status, 404);
    const {app} = await (await worker.request(base + '/apps/jianying?local_mcp=1')).json();
    assert.equal(app.connection.transport, 'local_mcp');
    assert.equal(app.plugin_source.path, 'plugins/jianying');
    const spec = app.connection.local_mcp;
    assert.equal(spec.package, '@capcut/jianying-mcp');
    assert.equal(spec.version, app.version);
    assert.match(spec.version, /^\d+\.\d+\.\d+$/);
    assert.match(spec.integrity, /^sha512-[a-zA-Z0-9+/]{86}==$/);
    assert.deepEqual(spec.targets, ['windows-x86_64','macos-x86_64','macos-aarch64']);
});

test('query credentials require explicit support on both directories and direct detail', async () => {
    const base = 'https://helper.example/api';
    const get = path => worker.request(base + path, {}, env);
    for (const local of ['0', '1']) {
        const flags = '?local_mcp=' + local;
        for (const [home, page] of [['/apps', '/apps/page'], ['/v2/home', '/v2/apps']]) {
            const oldHome = await get(home + flags);
            const newHome = await get(home + flags + '&mcp_query=1');
            assert.notEqual(oldHome.headers.get('etag'), newHome.headers.get('etag'));
            const old = await oldHome.json(), current = await newHome.json();
            assert.ok(!JSON.stringify(old).includes('高德地图'));
            assert.notEqual(old.version, current.version);
            const search = page + flags + '&q=amap';
            assert.deepEqual((await (await get(search)).json()).items, []);
            const results = await (await get(search + '&mcp_query=1&version=' + current.version)).json();
            assert.deepEqual(results.items.map(item => item.id), ['amap']);
            assert.equal((await get(search + '&version=' + current.version)).status, 409);
        }
    }
    assert.equal((await get('/apps/amap')).status, 404);
    assert.equal((await get('/apps/amap?local_mcp=1&mcp_query=0')).status, 404);
    const {app} = await (await get('/apps/amap?mcp_query=1')).json();
    assert.deepEqual(app.connection, {transport:'http', url:'https://mcp.amap.com/mcp', auth:'fields'});
    assert.equal(app.fields[0].query_param, 'key');
    assert.equal(app.fields[0].header, undefined);
    assert.ok(app.fields[0].secret && app.fields[0].required);
});

test('new remote applications expose the right connection, icon and localized tool names', async () => {
    const recipes = [
        ['tencent-docs', 'productivity', 'https://docs.qq.com/openapi/mcp', ['docs:read', 'docs:write']],
        ['google-stitch', 'creative', 'https://stitch.googleapis.com/mcp', 'X-Goog-Api-Key'],
        ['gitee', 'development', 'https://api.gitee.com/mcp', 'Authorization'],
        ['todoist', 'productivity', 'https://ai.todoist.net/mcp', ['data:read_write']],
        ['microsoft-learn', 'development', 'https://learn.microsoft.com/api/mcp', null],
        ['context7', 'development', 'https://mcp.context7.com/mcp', 'Authorization'],
        ['exa', 'research', 'https://mcp.exa.ai/mcp', null],
        ['temporal-docs', 'development', 'https://docs.temporal.io/api/mcp', null],
        ['tavily', 'research', 'https://mcp.tavily.com/mcp/', 'Authorization'],
    ];
    const base = 'https://helper.example/api';
    const get = async path => (await worker.request(base + path, {}, env)).json();
    for (const [id, category, url, auth] of recipes) {
        const { app } = await get('/apps/' + id);
        const { items } = await get('/v2/apps?local_mcp=1&category=' + category + '&q=' + encodeURIComponent(app.name));
        assert.equal(items.filter(item => item.id === id).length, 1, id);
        assert.equal(app.connection.transport, 'http');
        assert.equal(app.connection.url, url);
        if (typeof auth === 'string') {
            assert.equal(app.connection.auth, 'fields');
            assert.equal(app.fields.length, 1);
            const [field] = app.fields;
            assert.ok(field.secret && field.required && field.kind === 'password');
            assert.equal(field.header, auth);
            assert.equal(field.prefix ?? '', auth === 'Authorization' ? 'Bearer ' : '');
        } else {
            assert.equal(app.connection.auth, auth ? 'oauth' : 'none');
            assert.deepEqual(app.fields, []);
            if (auth) assert.deepEqual(app.connection.scopes, auth);
        }
        assert.equal(app.icon, 'https://aipp-helper.xiejingyang.com/agent-plugin-icons/' + id + '.png');
        const icon = await readFile('public' + new URL(app.icon).pathname);
        assert.equal(icon.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
        const english = (await get('/apps/' + id + '?lang=en')).app;
        assert.notEqual(english.description, app.description);
        assert.ok(Object.keys(app.tool_summaries).length > 0);
        assert.deepEqual(Object.keys(english.tool_summaries), Object.keys(app.tool_summaries));
    }
});

test('skill cards resolve to pinned repositories and only the intended Grill Me pair', async () => {
    const all = await (await worker.request('https://helper.example/api/skills')).json();
    for (const [id, repo] of Object.entries({
        'obsidian-skills': 'obsidianmd/obsidian-skills',
        'weread-skills': 'Tencent/WeChatReading',
        'grill-me': 'mattpocock/skills',
        'marketing-skills': 'coreyhaines31/marketingskills',
    })) {
        const skill = all.find(s => s.id === id);
        assert.equal(skill.source.repo, repo);
        assert.match(skill.source.ref, /^[0-9a-f]{40}$/);
        const result = await worker.request('https://helper.example/api/v2/skills?q=' + encodeURIComponent(skill.name));
        assert.equal((await result.json()).items.filter(card => card.id === id && card.category !== 'other').length, 1);
    }
    assert.deepEqual(all.find(s => s.id === 'grill-me').dirs, ['grill-me', 'grilling'].map(to => ({
        from: 'skills/productivity/' + to, to,
    })));
    assert.deepEqual(all.find(s => s.id === 'weread-skills').dirs, [{ from: 'skills', to: 'weread-skills' }]);
});

test('native store apps link existing skill libraries without duplicating them', async () => {
    const base = 'https://helper.example/api';
    const pairs = {
        'google-stitch': 'stitch-design-md', 'microsoft-learn': 'microsoft-docs',
        yuque: 'yuque-skills', kling: 'kling-ai-cn', elevenlabs: 'elevenlabs-audio',
        n8n: 'n8n-workflows', box: 'box-tools', neon: 'neon-postgres',
    };
    const skills = await (await worker.request(base + '/skills')).json();
    for (const [id, library] of Object.entries(pairs)) {
        const {app} = await (await worker.request(base + '/apps/' + id + '?mcp_instance=1', {}, env)).json();
        assert.deepEqual(app.skill_ids, [library]);
        assert.equal(skills.filter(s => s.id === library).length, 1);
        assert.ok(!app.plugin_source);
    }
    const simular = await (await worker.request(base + '/apps/simular-box', {}, env)).json();
    assert.ok(!simular.app.skill_ids.includes('box-tools'));
});

test('instance URLs require explicit support in both indexes, pagination and detail', async () => {
    const get = path => worker.request('https://helper.example/api/' + path, {}, env);
    for (const path of ['apps/page', 'v2/apps']) {
        const query = path + '?mcp_query=1&local_mcp=1&q=n8n';
        const old = await (await get(query)).json();
        assert.equal(old.items.length, 0);
        const page = await (await get(query + '&mcp_instance=1')).json();
        assert.deepEqual(page.items.map(item => item.id), ['n8n']);
        assert.notEqual(page.version, old.version);
        assert.equal((await get(query + '&version=' + page.version)).status, 409);
        assert.equal((await get(query + '&mcp_instance=1&version=' + old.version)).status, 409);
    }
    assert.equal((await get('apps/n8n?mcp_query=1')).status, 404);
    const {app} = await (await get('apps/n8n?mcp_instance=1')).json();
    const [url, token] = app.fields;
    assert.ok(url.required && url.kind === 'n8n_url' && !url.header && !url.default);
    assert.ok(token.secret && token.required && token.header === 'Authorization');
    assert.equal(token.prefix, 'Bearer ');
});

test('application credentials, OAuth metadata, local icons and HTTP tool contracts', async () => {
    const urls = {
        kling: 'https://klingai.com/mcp/plugin',
        elevenlabs: 'https://api.elevenlabs.io/v1/mcp',
        box: 'https://mcp.box.com',
        neon: 'https://mcp.neon.tech/mcp',
        yuque: 'https://www.yuque.com/api/v2',
        drawio: 'https://mcp.draw.io/mcp',
        variflight: 'https://ai.variflight.com/servers/aviation/mcp',
        flomo: 'https://flomoapp.com/mcp',
        'baidu-search': 'https://qianfan.baidubce.com/v2/ai_search/mcp',
        kdocs: 'https://mcp-center.wps.cn/skill_hub/mcp',
        'tencent-meeting': 'https://mcp.meeting.tencent.com/mcp/wemeet-open/v1',
    };
    const headers = {box: 'Authorization', yuque: 'X-Auth-Token', variflight: 'X-API-Key',
        'baidu-search': 'Authorization', kdocs: 'Authorization', 'tencent-meeting': 'X-Tencent-Meeting-Token'};
    for (const [id, url] of Object.entries(urls)) {
        const entry = async lang => (await (await worker.request('https://helper.example/api/apps/' + id + '?lang=' + lang, {}, env)).json()).app;
        const app = await entry('zh-CN'), en = await entry('en');
        assert.equal(app.connection.url, url);
        assert.notEqual(app.description, en.description);
        assert.notEqual(app.notice, en.notice);
        assert.deepEqual(Object.keys(app.tool_summaries), Object.keys(en.tool_summaries));
        assert.ok((await readFile('public' + new URL(app.icon).pathname)).length > 128);
        if (headers[id]) {
            const field = app.fields.find(f => f.secret);
            assert.equal(field.header, headers[id]);
            assert.equal(field.prefix ?? '', headers[id] === 'Authorization' ? 'Bearer ' : '');
            assert.equal(app.connection.auth, 'fields');
        } else {
            assert.equal(app.connection.auth, id === 'drawio' ? 'none' : 'oauth');
            assert.deepEqual(app.fields, []);
        }
        if (id === 'elevenlabs') {
            const client = JSON.parse(await readFile('public' + new URL(app.connection.client_id).pathname, 'utf8'));
            assert.equal(client.client_id, app.connection.client_id);
            assert.deepEqual(client.redirect_uris, [app.connection.oauth_redirect_uri]);
            assert.equal(client.token_endpoint_auth_method, 'none');
        }
        if (id === 'yuque') {
            const api = app.connection.http_api;
            assert.equal(api.probe, 'yuque_get_user');
            assert.equal(api.tools.find(t => t.name === api.probe).path, '/user');
            const cases = JSON.parse(await readFile('tests/fixtures/yuque-cases.json', 'utf8'));
            assert.deepEqual(new Set(api.tools.map(t => t.name)), new Set(cases.map(c => c.tool)));
            assert.deepEqual(Object.keys(app.tool_summaries), api.tools.map(t => t.name));
        }
        if (id === 'tencent-meeting') assert.ok(app.fields.some(f => f.header === 'X-Skill-Version' && f.default));
    }
});

test('form v2 covers the entire MCP catalog and isolates old clients and caches', async () => {
    const apps = JSON.parse(await readFile('src/worker/data/apps.json')).apps;
    const local = JSON.parse(await readFile('src/worker/data/local-mcp.json'));
    const opts = 'local_mcp=1&mcp_query=1&mcp_oauth_ext=1&mcp_instance=1&mcp_ragflow=1';
    const get = (id, query, headers) => worker.request('https://helper.example/api/apps'+(id ? '/'+id : '')+'?'+query,{headers},{ASSETS:{fetch:async () => new Response(null,{status:404})}});
    for (const entry of [...apps, ...local]) {
        if (!['http','local_mcp'].includes(entry.connection.transport)) continue;
        assert.equal(entry.form.version, 2, entry.id);
        const old = await get(entry.id, opts);
        const current = await get(entry.id, opts+'&mcp_form=2', {'If-None-Match':old.headers.get('etag')});
        if (['redis-docs','new-relic'].includes(entry.id)) {
            assert.equal(old.status, 404);
            assert.equal(current.status, 404);
            continue;
        }
        assert.equal(current.status,200,entry.id);
        const a = (await old.json()).app, b = (await current.json()).app;
        assert.equal(a.form, undefined);
        assert.equal(b.form.version, 2);
        assert.equal(b.form.legacy, undefined);
        assert.deepEqual(b.connection, a.connection);
        if (['n8n','metabase','ragflow'].includes(entry.id)) {
            assert.equal(b.fields[0].kind, 'url');
            assert.equal(b.form.endpoint.suffix, new URL(a.connection.url).pathname);
            assert.equal(a.fields[0].kind,entry.id+'_url');
            assert.equal((await get(entry.id,'mcp_form=2&mcp_oauth_ext=1')).status,200);
        } else {
            assert.deepEqual(a.fields,b.fields);
            assert.equal(b.form.endpoint.kind,'fixed');
        }
    }
    const home = await (await get('',opts+'&mcp_form=2')).json();
    assert.match(home.version,/\.form2/);
    assert.equal((await get('page',opts+'&version='+home.version)).status,409);
});
