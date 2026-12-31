import { Hono, type Context } from "hono";
import remoteApps from "./data/remote-apps.json";
import { availableApp } from "./data/availability";
import catalog from "./data/apps.json";
import plugins from "./data/agent-plugins.json";
import translations from "./data/plugin-descriptions.zh-CN.json";
import localApps from "./data/local-mcp.json";
import aippPacks from "./data/aipp-packs.json";
import jianying from "./data/jianying-plugin.json";

export const directoryPacks = [...plugins.entries, ...jianying.entries, ...aippPacks.entries];

const groups = [
    ["productivity", "效率与协作", "Productivity", "feishu-cli notion tencent-docs todoist airtable atlassian-rovo clickup dropbox gmail google-calendar google-drive granola linear monday-com outlook-calendar outlook-email sharepoint slack teams zoom yuque box flomo kdocs tencent-meeting resend miro"],
    ["development", "开发工具", "Developer tools", "github simular-box gitee microsoft-learn context7 temporal-docs build-ios-apps build-macos-apps build-web-apps circleci cloudflare coderabbit codex-security datadog expo lovable nvidia openai-developers plugin-eval sentry supabase superpowers temporal test-android-apps twilio-developer-kit vercel n8n neon gemini-api-docs google-developer-knowledge huggingface appwrite gitlab"],
    ["creative", "设计与创作", "Design and media", "jianying douyin-cli google-stitch runway gamma-api adobe canva chatcut creative-production figma game-studio higgsfield hyperframes magicpath product-design remotion kling elevenlabs drawio assemblyai"],
    ["research", "数据与研究", "Data and research", "amap boltz-api-cli build-web-data-visualization tavily exa consensus data-analytics life-science-research mixpanel-headless ngs-analysis posthog public-equity-investing zotero variflight baidu-search perplexity tencent-map firecrawl eastmoney-miaoxiang"],
    ["commerce", "商务与营销", "Commerce", "openai-ads-conversions shopify stripe"],
    ["other", "其他", "Other", ""],
] as const;
const classification = new Map(groups.flatMap(g => g[3].split(" ").map(slug => [slug, g[0]] as const)));
for (const [id, app] of Object.entries(remoteApps)) {
    const group = groups.find(g => g[0] === app.category);
    if (group) classification.set(id, group[0]);
}
for (const entry of aippPacks.entries) {
    const group = groups.find(g => g[0] === entry.category);
    if (group) classification.set(entry.source.path.replace(/^plugins\//, ""), group[0]);
}
export const extendedOAuth = (c: Context) => c.req.query("mcp_oauth_ext") === "1";
export const queryEnabled = (c: Context) => c.req.query("mcp_query") === "1";
export type InstanceSupport = "" | ".instance" | ".instance.ragflow" | ".form2";
export function instanceSupport(c: Context): InstanceSupport {
    if (c.req.query("mcp_form") === "2") return ".form2";
    if (c.req.query("mcp_instance") !== "1") return "";
    return c.req.query("mcp_ragflow") === "1" ? ".instance.ragflow" : ".instance";
}
type Entry = (typeof catalog.apps)[number] | (typeof localApps)[number];

type Method = {fields: readonly object[]; connection: {oauth_client_auth?: string; transport?: string}};
type Recipe = {
    version: number;
    endpoint: {kind: string};
    legacy?: boolean | {kind:string; help:string; label:string};
    alternatives?: Method[];
};

function supported(entry: Entry, instance: InstanceSupport, query: boolean, extended: boolean) {
    if (!availableApp(entry.id, extended) || !supportsInstance(entry, instance)) return false;
    const form: Recipe | undefined = entry.form;
    const methods: Method[] = [entry, ...(form?.alternatives ?? [])];
    return methods.every(m => (query || !m.fields.some(f => "query_param" in f))
        && (extended || !m.connection.oauth_client_auth));
}

// Explicit opt-in for a v1 projection. New recipes must never silently lose a binding on old clients.
function supportsInstance(app: Entry, support: InstanceSupport) {
    if (!app.form) return !["http", "local_mcp"].includes(app.connection.transport);
    if (support === ".form2") return app.form.version === 2;
    const form: Recipe = app.form;
    const legacy = form.legacy;
    if (!legacy || app.form.version !== 2) return false;
    if (form.alternatives?.length || "rules" in form) return false;
    if (typeof legacy === "boolean") return form.endpoint.kind === "fixed"
        && app.fields.every(field => ["text","password","boolean","number","select"].includes(field.kind));
    if (legacy.kind === "ragflow_url") return support === ".instance.ragflow";
    if (legacy.kind === "n8n_url") return support !== "";
    return legacy.kind === "metabase_url";
}

function project(entry: Entry, support: InstanceSupport) {
    const {form, ...base} = entry;
    if (!form) return base;
    const {legacy, ...recipe}: Recipe = form;
    if (support === ".form2") return {...base, form: recipe};
    if (typeof legacy !== "object") return base;
    return {...base, fields: base.fields.map(field => field.kind === "url" ? {...field, ...legacy} : field)};
}

export function directory(local: boolean, query: boolean, instance: InstanceSupport, extended: boolean) {
    const apps = (local ? [...catalog.apps, ...localApps] : catalog.apps)
        .filter(app => supported(app, instance, query, extended));
    const connected = new Set(apps.map(a => a.plugin_source?.path));
    return {apps, packs: directoryPacks.filter(p => !connected.has(p.source.path))};
}
export const localEnabled = (c: Context) => c.req.query("local_mcp") === "1";
const version = localApps.map(a => a.id + a.version).join(".") + "." + catalog.version + "." + plugins.revision.slice(0, 12) + "." + jianying.revision.slice(0, 12) + "." + aippPacks.revision.slice(0, 12);
const english: Record<string, string> = {
    "yuque": "Search Yuque, read knowledge bases and create or update documents.",
    "kling": "Generate images, video and audio with Kling AI in China. Check jobs and credits.",
    "elevenlabs": "Generate speech and access your speech history.",
    "n8n": "Search, inspect and run workflows on your n8n instance.",
    "box": "Search Box content and manage cloud files and folders.",
    "neon": "Inspect Postgres schemas, run SQL and manage Neon projects and branches.",
    "drawio": "Create flowcharts and architecture diagrams, search shapes and look up formats.",
    "variflight": "Look up flight status, airports and travel information.",
    "flomo": "Search and capture notes and organize ideas by tag.",
    "baidu-search": "Search the web with Baidu and review source links.",
    "kdocs": "Search and edit personal KDocs documents, spreadsheets and databases.",
    "tencent-meeting": "Schedule meetings, check participants and retrieve recordings, transcripts and minutes.",
    "tencent-docs": "Search and read Tencent Docs, create documents, spreadsheets and presentations.",
    "google-stitch": "Generate UI screens from text, edit designs and manage design systems.",
    "gitee": "Search Gitee repositories, read code and manage issues and pull requests.",
    "todoist": "Review daily tasks, add and complete tasks, and manage projects and due dates.",
    "microsoft-learn": "Search Microsoft documentation, fetch full pages and find Azure and .NET code samples.",
    "context7": "Look up documentation and code examples by library and version.",
    "exa": "Search the web and retrieve page content with source links.",
    "temporal-docs": "Look up Temporal documentation and examples for workflows, activities and timeouts.",
    "tavily": "Search the web, extract page content, map links and crawl websites.",
    amap: "Search places, look up addresses and plan routes with Amap.",
    jianying: "Find drafts, edit videos and subtitles, preview and export with Jianying Desktop.",
    notion: "Search, read, and edit pages in your Notion workspace.",
    github: "Explore repositories and manage issues and pull requests.",
    "simular-box": "Give your AI a cloud Linux desktop to use Chrome and desktop apps, run commands, and work with files.",
    "gamma-api": "Generate images, PPTX and PDF files and manage your Gamma workspace with your own API key.",
    runway: "Generate images and videos with Runway in your conversation.",
    "gemini-api-docs": "Search current Gemini API and SDK documentation, including models, parameters and code examples.",
    "google-developer-knowledge": "Search and read official Google Cloud, Android, Firebase and Flutter developer documentation.",
    perplexity: "Search the web, run research and review sources with Perplexity.",
    "tencent-map": "Search places, geocode addresses, plan routes and check weather with Tencent Map.",
    firecrawl: "Search the web, scrape pages and turn them into structured data.",
    huggingface: "Find models, datasets, papers and Spaces and read their metadata.",
    appwrite: "Manage databases, storage, functions and users in your Appwrite projects.",
    "eastmoney-miaoxiang": "Look up securities, funds, quotes and research reports with Eastmoney Miaoxiang.",
    assemblyai: "Transcribe audio, summarize it and answer questions about transcripts.",
    resend: "Inspect email history and send or manage emails you authorize.",
    miro: "Search and read Miro boards, and create or update sticky notes, shapes and documents.",
    gitlab: "Browse and manage GitLab projects, issues, merge requests, code and pipelines.",
};
type Lang = "zh-CN" | "en";
const lang = (c: Context): Lang => c.req.query("lang") === "en" ? "en" : "zh-CN";
for (const [id, app] of Object.entries(remoteApps)) english[id] = app.en;
const byId = new Map(directory(true, true, ".form2", true).apps.map(a => [a.id, a]));
const sources = new Map(directoryPacks.map(p => [p.source.path,p]));

export { classification, english, groups, headers, lang, version, type Lang };
function index(language: Lang, nativeOnly: boolean, managedCli: boolean, local: boolean, query: boolean, instance: InstanceSupport, extended: boolean) {
    const {apps, packs} = directory(local, query, instance, extended);
    const native = apps.filter(app => managedCli || app.connection.transport !== "managed_cli").map(app => {
        const plugin = sources.get(app.plugin_source?.path ?? "");
        return {id:app.id, name:app.name, publisher:app.publisher, description:language === "en" ? english[app.id] ?? app.description : app.description,
            source:app.plugin_source, icon:plugin?.icon ?? app.icon, icon_dark:plugin?.icon_dark, kind:"app"};
    });
    const extra = nativeOnly ? [] : packs.map(p => ({
        id:p.source.path, name:p.name, publisher:"", description:(language === "zh-CN" ? (translations as Record<string,string>)[p.source.path] : undefined) ?? p.description,
        source:p.source, icon:p.icon, icon_dark:p.icon_dark, kind:"plugin",
    }));
    const entries = [...native,...extra].map(p => ({...p, description:Array.from(p.description).slice(0,160).join(""),
        group:classification.get(p.id.replace(/^plugins\//,"")) ?? "other"}));
    const sections = groups.map(([id,zh,en]) => ({id,name:language === "en" ? en : zh,items:entries.filter(e=>e.group===id)})).filter(g=>g.items.length);
    return {entries, sections, home:{version: version + (local ? ".local" : "") + (query ? ".query" : "") + instance + (extended ? ".oauth-ext" : ""), categories:sections.map(g=>({id:g.id,name:g.name,total:g.items.length,items:g.items.slice(0,6)}))}};
}
// Build only the language and client capability combinations actually requested.
const indexes = new Map<string, ReturnType<typeof buildIndex>>();
function directoryIndex(c: Context) {
    const language = lang(c);
    const native = c.req.query("scope") === "native";
    const cli = c.req.query("managed_cli") === "1";
    const local = localEnabled(c);
    const query = queryEnabled(c);
    const instance = instanceSupport(c);
    const extended = extendedOAuth(c);
    const key = [language, native, cli, local, query, instance, extended].join("-");
    let data = indexes.get(key);
    if (!data) {
        data = buildIndex(language, native, cli, local, query, instance, extended);
        indexes.set(key, data);
    }
    return {key, data};
}
function buildIndex(language: Lang, native: boolean, cli: boolean, local: boolean, query: boolean, instance: InstanceSupport, extended: boolean) {
    const data = index(language, native, cli, local, query, instance, extended);
    const featured = new Set(data.home.categories.flatMap(g=>g.items.map(i=>i.id)));
    const legacyBody = JSON.stringify({...data.home,schema_version:1,apps:catalog.apps.filter(a=>featured.has(a.id) && a.connection.transport === "http").map(app => project(app, ""))});
    const searchText = new Map(data.entries.map(e=>[e.id,(e.name+" "+e.description+" "+e.publisher).toLowerCase()]));
    return {...data, body: JSON.stringify(data.home), legacyBody, searchText};
}
function headers(c: Context, tag: string) {
    const etag = '"' + tag + '"';
    c.header("Cache-Control","public, max-age=300");
    c.header("ETag",etag);
    return c.req.header("If-None-Match")?.split(",").some(v=>v.trim()==="*" || v.trim().replace(/^W\//,"")===etag);
}
export const appsApi = new Hono<{Bindings: {ASSETS: Fetcher}}>();
appsApi.get("/", c => {
    const {key, data} = directoryIndex(c);
    // Bare v1 clients still need the connection recipes of the featured native apps.
    const bare = !new URL(c.req.url).search;
    const legacy = bare && c.req.header("Accept") === "*/*" && !c.req.header("User-Agent");
    if (bare) c.header("Vary", "Accept, User-Agent");
    if (headers(c,version+key+(legacy?"-v1":""))) return c.body(null,304);
    c.header("Content-Type","application/json; charset=utf-8");
    return c.body(legacy ? data.legacyBody : data.body);
});
appsApi.get("/page", c => {
    const {data} = directoryIndex(c);
    const group=c.req.query("category") ?? "", q=(c.req.query("q")??"").trim().toLowerCase();
    const offset=Number(c.req.query("cursor")??0);
    if (q.length>120 || !Number.isSafeInteger(offset) || offset<0) return c.json({error:"invalid_page"},400);
    if (c.req.query("version") && c.req.query("version")!==data.home.version) return c.json({error:"catalog_changed"},409);
    const section=data.sections.find(s=>s.id===group);
    if (group && !section) return c.json({error:"unknown_category"},404);
    const rows=section?.items ?? data.entries;
    const items: typeof data.entries = [];
    let position=offset;
    while (position<rows.length && items.length<18) {
        const item=rows[position++];
        if (!q || data.searchText.get(item.id)!.includes(q)) items.push(item);
    }
    while (q && position<rows.length && !data.searchText.get(rows[position].id)!.includes(q)) position++;
    c.header("Cache-Control","public, max-age=300");
    return c.json({version:data.home.version,items,next_cursor:position<rows.length ? position : null});
});
appsApi.get("/:id", async c => {
    const entry=byId.get(c.req.param("id"));
    if (!entry || !supported(entry, instanceSupport(c), queryEnabled(c), extendedOAuth(c)) || (entry.connection.transport === "local_mcp" && !localEnabled(c))) return c.json({error:"app_not_found"},404);
    const language=lang(c);
    const englishNotices: Record<string,string> = {
        "yuque": "Connect to the Yuque API with a personal token. Some skill workflows also require the local Yuque MCP server.",
        "kling": "Authorize a mainland China Kling account in your browser. Generation and editing consume credits.",
        "elevenlabs": "Authorize ElevenLabs in your browser. Speech generation consumes credits. SDK scripts require a separate API key.",
        "n8n": "Enable instance-level MCP access. Verify the server domain before submitting your token. Running workflows can change external data.",
        "box": "Use an OAuth access token authorized for Box MCP. Renew it when it expires. Your administrator may restrict access.",
        "neon": "Authorize Neon in the browser. Check the project and branch before modifying data or schema.",
        "drawio": "No sign-in required. Diagram content is sent to draw.io. Interactive editing depends on client support.",
        "variflight": "Enable aviation data in VariFlight AI. Access and billing depend on your plan.",
        "flomo": "Authorize flomo in your browser. Access depends on your account permissions.",
        "baidu-search": "Enable Baidu Search in Qianfan and create an API key. Searches consume quota and may incur charges.",
        "kdocs": "Use a personal WPS account token. Tools can change files, sharing and collaboration permissions.",
        "tencent-meeting": "Get a personal token from Tencent Meeting. Verify the meeting and attendees before making changes.",
        "tencent-docs": "Authorize read and write access in your browser. Available files and features depend on account permissions.",
        "google-stitch": "Create an API key in Stitch settings. Design generation and edits use account credits.",
        "gitee": "Use a Gitee personal access token with only the repository permissions you need.",
        "todoist": "Sign in to Todoist in your browser to read and update tasks and projects.",
        "microsoft-learn": "No sign-in required. Queries and documentation URLs are sent to Microsoft Learn.",
        "context7": "Use a Context7 API key. Requests count against your account quota.",
        "exa": "No sign-in required. Queries and URLs are sent to Exa. Anonymous use is rate limited.",
        "temporal-docs": "No sign-in required. Queries and submitted feedback go to Temporal. This connection does not access your workflow instances.",
        "tavily": "Queries and URLs are sent to Tavily and requests use account credits.",
        amap:"Use a Web Service key from the Amap console. Requests consume your quota.",
        jianying:"Requires Windows x64 or macOS and Node.js 18.17.0+. Some features consume Jianying credits.",
        notion:"Authorize your workspace in the browser. Notion determines permissions, billing, and quotas.",
        github:"Connect with a personal access token. Its permissions and organization policies determine the available resources.",
        "simular-box": "Sign in to Simular in your browser. Watch or take over at box.simular.ai/box. Model calls use account credits. After 14 consecutive days asleep, the computer, files and saves are deleted.",
        "gamma-api": "Generating and editing consume workspace credits. Deleting a Gamma requires workspace admin access.",
        runway:"Sign in to Runway in your browser. Generations, retries and regenerations consume credits.",
        "gemini-api-docs":"No sign-in required. Queries are sent to the public Gemini API documentation service, which rate limits anonymous use. This connection reads docs only and does not call Gemini models.",
        "google-developer-knowledge":"No sign-in required. Searches and document requests are sent to Google and anonymous use is rate limited. answer_query requires a Google Cloud project and credentials.",
        perplexity:"Connect with a Perplexity API key. Queries consume API credits and are billed by usage; a Perplexity subscription does not include API credits.",
        "tencent-map":"Use a Tencent Location Service key with the WebServiceAPI permission enabled. Requests consume the key quota.",
        firecrawl:"No sign-in required for anonymous use, which is rate limited and has a lower quota. Scrape only content you are allowed to access.",
        huggingface:"No sign-in required to search public content, with anonymous rate limits. Model downloads, inference and Spaces follow Hugging Face licenses and billing.",
        appwrite:"Authorize your Appwrite account in the browser. Available projects and actions depend on the project and role you choose. Write tools change project data.",
        "eastmoney-miaoxiang":"Connect with an Eastmoney Miaoxiang em_api_key. Available tools depend on your account. Content is for research only and does not place trades.",
        assemblyai:"Connect with an AssemblyAI API key. Transcription and summaries are billed by usage. Audio must be reachable by a public URL.",
        resend:"Connect with a Resend API key. Sending email has external side effects and is billed by usage. Verify recipients and sending domains first.",
        miro:"Authorize your Miro account in the browser. Available boards and actions depend on your account permissions. Write tools change board content.",
        gitlab:"Authorize your GitLab account in the browser. Available projects and actions depend on your account permissions; you may need to reconnect when the authorization expires. Write tools change project data."
    };
    for (const [id, app] of Object.entries(remoteApps)) englishNotices[id] = app.notice;
    const localCli = entry.connection.transport === "managed_cli" && c.req.query("cli_local") === "1";
    const cliArgs = entry.connection.transport === "managed_cli" && c.req.query("cli_args") === "1";
    const cliText = entry.connection.transport === "managed_cli" && c.req.query("cli_text") === "1";
    if (headers(c,version+":"+entry.id+":"+language+instanceSupport(c)+(localCli ? ":local" : "")+(cliArgs ? ":args" : "")+(cliText ? ":text" : ""))) return c.body(null,304);
    const asset = entry.connection.transport === "local_mcp" ? null : await c.env.ASSETS.fetch(new Request(new URL(`/app-tool-summaries/${entry.id}/${language}.json`, c.req.url)));
    if (asset && !asset.ok && asset.status !== 404) return c.json({error:"tool_summaries_unavailable"},503);
    const tools = asset?.ok ? await asset.json<Record<string,string>>() : {};
    let connection = entry.connection;
    let notice = language === "en" ? englishNotices[entry.id] ?? entry.notice : entry.notice;
    if (connection.transport === "managed_cli") {
        const manifest = await c.env.ASSETS.fetch(new Request(new URL(`/app-cli-definitions/${entry.id}.json`, c.req.url)));
        if (!manifest.ok) return c.json({error:"cli_definition_unavailable"}, 503);
        const recipe = await manifest.json<{probe_tool: string | null; tools: {name:string;local?:boolean;parameters?:unknown;output?:string}[]}>();
        recipe.tools = recipe.tools.filter(tool => (cliText || tool.output !== "text") && (cliArgs || !tool.parameters));
        if (!localCli && recipe.tools.some(tool => tool.local)) {
            recipe.tools = recipe.tools.filter(tool => !tool.local);
            notice = language === "en" ? "This client uses CLI account authorization." : "此版本通过 CLI 授权连接账号。";
        }
        if (!recipe.tools.length) return c.json({error:"client_upgrade_required",message:"请更新 AIPP 以使用此 CLI 工具。"},426);
        if (!recipe.tools.some(tool => tool.name === recipe.probe_tool)) recipe.probe_tool = null;
        connection = Object.assign({}, connection, {managed_cli: recipe});
    }
    if (connection.transport === "http_api") {
        const definition = await c.env.ASSETS.fetch(new Request(new URL(`/app-http-definitions/${entry.id}.json`, c.req.url)));
        if (!definition.ok) return c.json({error:"http_definition_unavailable"}, 503);
        connection = Object.assign({}, connection, {http_api: await definition.json()});
    }
    return c.json({schema_version:1,app:{...project(entry, instanceSupport(c)),connection,notice,...(language==="en"?{category:groups.find(g=>g[0]===classification.get(entry.id))?.[2] ?? entry.category}:{}),description:language==="en"?english[entry.id]??entry.description:entry.description,
        tool_summaries:tools}});
});
