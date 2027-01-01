import { Hono } from "hono";
import { skills } from "./data/skills";
import { plugins } from "./data/plugins";
import { AIPP_VERSION_HEADER, compareVersions, pluginsForClient, resolveClientVersion } from "./plugin-version";
import { appsApi } from "./apps";
import { agentPluginsApi } from "./agent-plugins";
import { v2Api } from "./v2";
import { getPreset, preset, refreshCatalogs } from "./onboarding";
import { getVertex } from "./vertex";
import { updates } from "./updates";


type AppEnv = {
	Bindings: Env & {
		ASSETS: Fetcher;
	};
};

const app = new Hono<AppEnv>();

// API 路由
app.get("/api/", (c) => c.json({ name: "Cloudflare" }));
app.get("/api/skills", (c) => c.json(skills));
app.get("/api/models/vertex", () => getVertex(async () => {
    const { vertex } = await refreshCatalogs();
    if (vertex.status === "rejected") throw vertex.reason;
    return vertex.value;
}));
// Hide plugins the requesting client cannot install (minAippVersion newer than the client).
// `?aippVersion=` overrides the header, which helps when inspecting the list in a browser.
app.get("/api/plugins", (c) => {
	const clientVersion = resolveClientVersion(c.req.query("aippVersion") ?? c.req.header(AIPP_VERSION_HEADER));
	c.header("Vary", AIPP_VERSION_HEADER);
	return c.json(pluginsForClient(plugins, clientVersion));
});
app.get("/api/onboarding", async (c) => {
    const client = resolveClientVersion(c.req.query("aippVersion") ?? c.req.header(AIPP_VERSION_HEADER));
    c.header("Vary", AIPP_VERSION_HEADER);
    if (compareVersions(client, resolveClientVersion(preset.minAippVersion)) < 0) {
        return c.json({ error: "请升级 AIPP 后使用首次引导", minAippVersion: preset.minAippVersion }, 426);
    }
    const response = await getPreset(task => c.executionCtx.waitUntil(task));
    return c.body(await response.text(), 200, Object.fromEntries(response.headers));
});
app.route("/api/apps", appsApi);
app.route("/api/agent-plugins", agentPluginsApi);
app.route("/api/v2", v2Api);
app.route("/", updates);

// 缺少对应版本时返回静态资源的 404，不能把首页当作版本说明。
app.get("/releases/*", (c) => c.env.ASSETS.fetch(c.req.raw));

// SPA fallback - 其他所有路由返回 index.html
app.all("*", async (c) => {
	const url = new URL("/index.html", c.req.url);
	return c.env.ASSETS.fetch(url);
});

export default Object.assign(app, { scheduled: async () => { await refreshCatalogs(); } });
