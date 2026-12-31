import { Hono, type Context } from "hono";
import translations from "./data/plugin-descriptions.zh-CN.json";
import skillContents from "./data/skill-contents.json";
import store from "./data/store.json";
import { skills } from "./data/skills";
import guides from "./data/app-guides.json";
import { extendedOAuth, classification, directory, directoryPacks, localEnabled, queryEnabled, instanceSupport, type InstanceSupport, english, groups, headers, lang, version as directoryVersion, type Lang } from "./apps";

/**
 * v2 directory for the client's capabilities page: native apps, agent-plugin packs and official
 * Skills become one card list split into an "apps" and a "skills" tab. Featured cards, topics and
 * the recommended ranking come from the editorial config in data/store.json. v1 endpoints
 * (/api/apps, /api/skills) are untouched.
 *
 * Tab rule: a pack that only carries Skills (skill_count > 0, connector_count = 0) is a skills card;
 * every other pack, and every native app (already merged with its pack via plugin_source), is an app.
 */
type Tab = "apps" | "skills";
type Sort = "recommended" | "newest";
type Kind = "app" | "pack" | "skill";
interface Source { repo: string; git_ref: string; path: string }
export interface Card {
    id: string; kind: Kind; tab: Tab; name: string; publisher: string; description: string;
    icon: string | null; icon_dark: string | null; source: Source | null; category: string;
    /** 1-based position in the editorial ranking of its tab; null when unranked. */
    featured_rank: number | null;
    /** YYYY-MM-DD; official Skills fall back to their catalog version date. */
    published_at: string | null;
    examples?: string[];
    skill_contents?: Record<string, string>;
    skill_count: number; connector_count: number;
    version: string | null;
    /** Install digest of the pack (for apps: the pack they install); clients compare it with their receipt to detect updates. */
    digest: string | null;
}
interface SkillMeta { category: string; publisher?: string; icon: string; examples: string[]; appOnly?: boolean }
const contents: Record<string, Record<string, string>> = skillContents;
const packIcons: Record<string, string> = store.packIcons;
const iconUrl = (file?: string) => file ? `https://aipp-helper.xiejingyang.com/agent-plugin-icons/${file}` : null;
const PAGE = 18;
const TABS: readonly Tab[] = ["apps", "skills"];
const SORTS: readonly Sort[] = ["recommended", "newest"];
const publishedAt = store.published_at as Record<string, string>;
const skillMeta = store.skills as Record<string, SkillMeta>;
const rank = Object.fromEntries(TABS.map(tab => [tab, new Map((store.rank[tab] as string[]).map((id, i) => [id, i + 1]))])) as Record<Tab, Map<string, number>>;

function fnv(text: string) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, "0");
}
// Pack digests are part of the hash so cached clients (ETag) pick up content-only pack updates.
export const version = `${directoryVersion}.${store.revision}.${fnv(JSON.stringify([skills, skillContents, directoryPacks.map(p => p.digest)]))}`;

const sources = new Map(directoryPacks.map(p => [p.source.path, p]));

const groupOf = (id: string) => classification.get(id.replace(/^plugins\//, "")) ?? "other";
const groupName = (id: string, language: Lang) => {
    const group = groups.find(g => g[0] === id);
    return group ? (language === "en" ? group[2] : group[1]) : id;
};

type Draft = Omit<Card, "tab" | "featured_rank" | "published_at">;
function finish(draft: Draft, tab: Tab, fallbackDate: string | null = null): Card {
    return {...draft, tab, description: Array.from(draft.description).slice(0, 160).join(""),
        featured_rank: rank[tab].get(draft.id) ?? null, published_at: publishedAt[draft.id] ?? fallbackDate};
}

function build(language: Lang, local: boolean, query: boolean, instance: InstanceSupport, extended: boolean): Card[] {
    const entries = directory(local, query, instance, extended);
    const apps = entries.apps.map(app => {
        const plugin = sources.get(app.plugin_source?.path ?? "");
        return finish({id: app.id, kind: "app", name: app.name, publisher: app.publisher,
            description: language === "en" ? english[app.id] ?? app.description : app.description,
            icon: plugin?.icon ?? app.icon ?? null, icon_dark: plugin?.icon_dark ?? null,
            source: (app.plugin_source as Source | undefined) ?? null, category: groupOf(app.id),
            skill_count: plugin?.skill_count ?? app.skill_ids?.length ?? 0, connector_count: Math.max(1, plugin?.connector_count ?? 0),
            version: app.version, digest: plugin?.digest ?? null}, "apps");
    });
    const packs = entries.packs.map(p => finish({
        id: p.source.path, kind: "pack", name: p.name, publisher: "",
        description: (language === "zh-CN" ? (translations as Record<string, string>)[p.source.path] : undefined) ?? p.description,
        icon: p.icon ?? iconUrl(packIcons[p.source.path]), icon_dark: p.icon_dark, source: p.source, category: groupOf(p.source.path),
        skill_count: p.skill_count, connector_count: p.connector_count, version: p.version, digest: p.digest,
    }, p.skill_count > 0 && p.connector_count === 0 ? "skills" : "apps"));
    const visible = new Set(apps.map(app => app.id));
    // Keep app-only installation recipes in /api/skills for AppRelatedSkills.
    const official = skills.filter(skill => {
        if (skillMeta[skill.id]?.appOnly) return false;
        return !Object.hasOwn(guides, skill.id) || visible.has(skill.id.slice("aipp-".length));
    }).map(skill => finish({
        id: skill.id, kind: "skill", name: skill.name, publisher: skillMeta[skill.id]?.publisher ?? "",
        description: skill.description,
        icon: iconUrl(skillMeta[skill.id]?.icon),
        examples: skillMeta[skill.id]?.examples,
        skill_contents: contents[skill.id],
        icon_dark: null, source: null,
        category: skillMeta[skill.id]?.category ?? "other", skill_count: Object.keys(contents[skill.id] ?? {}).length, connector_count: 0, version: skill.version ?? null, digest: null,
    }, "skills", skill.version ?? null));
    return [...apps, ...official, ...packs];
}

function order(items: Card[], sort: Sort): Card[] {
    return items.map((item, i) => ({item, i})).sort((a, b) => {
        if (sort === "newest") {
            const x = a.item.published_at ?? "", y = b.item.published_at ?? "";
            return x === y ? a.i - b.i : x < y ? 1 : -1;
        }
        const x = a.item.featured_rank ?? Number.MAX_SAFE_INTEGER, y = b.item.featured_rank ?? Number.MAX_SAFE_INTEGER;
        return x - y || a.i - b.i;
    }).map(entry => entry.item);
}

function includes(item: Card, language: Lang) {
    if (item.kind === "skill") {
        if (item.publisher === "AIPP") return language === "en" ? "Official Skills" : "官方技能";
        return item.publisher || (language === "en" ? "Skills" : "技能");
    }
    const parts: string[] = [];
    if (item.connector_count) parts.push(language === "en" ? `${item.connector_count} connection${item.connector_count > 1 ? "s" : ""}` : `${item.connector_count} 个连接`);
    if (item.skill_count) parts.push(language === "en" ? `${item.skill_count} Skill${item.skill_count > 1 ? "s" : ""}` : `${item.skill_count} 个技能`);
    return parts.join(" · ");
}

type Lists = Record<Tab, Record<Sort, Card[]>>;
function home(language: Lang, byId: Map<string, Card>, lists: Lists) {
    const icons = (refs: string[]) => refs.map(ref => byId.get(ref)?.icon).filter((icon): icon is string => Boolean(icon));
    const featured = store.featured.flatMap(entry => {
        const item = byId.get(entry.ref);
        return item ? [{type: entry.type, eyebrow: entry.eyebrow, title: entry.title, tagline: entry.tagline,
            includes: includes(item, language), icons: icons(entry.icons), item}] : [];
    });
    const topics = store.topics.map(topic => ({id: topic.id, title: topic.title, icons: icons(topic.icons), target: topic.target}));
    const rankings = Object.fromEntries(TABS.map(tab => [tab, {
        recommended: lists[tab].recommended.slice(0, 5),
        newest: lists[tab].newest.filter(item => item.published_at).slice(0, 5),
    }]));
    const tabs = Object.fromEntries(TABS.map(tab => {
        const items = lists[tab].recommended;
        const categories = groups.map(([id]) => ({id, name: groupName(id, language), total: items.filter(i => i.category === id).length})).filter(g => g.total);
        return [tab, {total: items.length, categories}];
    }));
    return {schema_version: 2, version, featured, topics, rankings, tabs};
}

function buildIndex(language: Lang, local: boolean, query: boolean, instance: InstanceSupport, extended: boolean) {
    const all = build(language, local, query, instance, extended);
    const byId = new Map(all.map(card => [card.id, card]));
    const lists = Object.fromEntries(TABS.map(tab => {
        const items = all.filter(card => card.tab === tab);
        return [tab, {recommended: order(items, "recommended"), newest: order(items, "newest")}];
    })) as Lists;
    const searchText = new Map(all.map(card => [card.id, `${card.name} ${card.description} ${card.publisher}`.toLowerCase()]));
    const requestedVersion = version + (local ? ".local" : "") + (query ? ".query" : "") + instance + (extended ? ".oauth-ext" : "");
    return {lists, searchText, requestedVersion, body: JSON.stringify({...home(language, byId, lists), version: requestedVersion})};
}
const indexes = new Map<string, ReturnType<typeof buildIndex>>();
function index(c: Context) {
    const language = lang(c), local = localEnabled(c), query = queryEnabled(c), instance = instanceSupport(c);
    const extended = extendedOAuth(c);
    const key = [language, local, query, instance, extended].join("-");
    let data = indexes.get(key);
    if (!data) {
        data = buildIndex(language, local, query, instance, extended);
        indexes.set(key, data);
    }
    return {key, data};
}
const categoryIds = new Set(groups.map(g => g[0] as string));

export const v2Api = new Hono<{Bindings: {ASSETS: Fetcher}}>();
v2Api.get("/home", c => {
    const {key, data} = index(c);
    if (headers(c, `${version}:home:${key}`)) return c.body(null, 304);
    c.header("Content-Type", "application/json; charset=utf-8");
    return c.body(data.body);
});
for (const tab of TABS) v2Api.get("/" + tab, c => {
    const {data} = index(c);
    const {requestedVersion} = data;
    const sort = (c.req.query("sort") ?? "recommended") as Sort;
    const category = c.req.query("category") ?? "", q = (c.req.query("q") ?? "").trim().toLowerCase();
    const offset = Number(c.req.query("cursor") ?? 0);
    if (!SORTS.includes(sort) || q.length > 120 || !Number.isSafeInteger(offset) || offset < 0) return c.json({error: "invalid_page"}, 400);
    if (c.req.query("version") && c.req.query("version") !== requestedVersion) return c.json({error: "catalog_changed"}, 409);
    if (category && !categoryIds.has(category)) return c.json({error: "unknown_category"}, 404);
    const listed = category ? data.lists[tab][sort].filter(item => item.category === category) : data.lists[tab][sort];
    // total and cursor count matches only, so a search reports its own hit count (0 = empty state).
    const rows: Card[] = q ? listed.filter(item => data.searchText.get(item.id)!.includes(q)) : listed;
    const items = rows.slice(offset, offset + PAGE);
    const position = offset + items.length;
    c.header("Cache-Control", "public, max-age=300");
    return c.json({version: requestedVersion, items, total: rows.length, next_cursor: position < rows.length ? position : null});
});
