# 应用目录协议 v1

本期覆盖 #290–293 的连接核心。用户明确暂不做账号级权限矩阵，复用助手服务器授权、工具开关及已有执行审核。Skill Server 为独立仓库 `AIPP-helper`，客户端不维护第二份外部应用列表。

## MCP 连接表单 v2

HTTP 和本机 MCP 的配置写在 apps.json、local-mcp.json。首页、分页和详情由客户端声明 mcp_form=2，旧版 local_mcp、mcp_query、mcp_oauth_ext 能力开关仍生效。每次变更更新目录版本和条目版本。新条目省略 legacy，只向能理解表单的客户端展示。已有条目的 legacy=true 表示连接和字段可原样投影给老版本，三个历史实例条目另存旧字段。引入不兼容的字段或绑定时必须移除 legacy 或提供兼容投影。已安装连接使用客户端本地快照。

固定目标使用 {"version":2,"endpoint":{"kind":"fixed"}}。下面的实例型配置接受完整地址或带部署前缀的根地址。

~~~json
{
  "connection": {"transport":"http","auth":"fields","url":"https://instance.invalid/api/v1/mcp"},
  "fields": [
    {"key":"instance","kind":"url","label":"实例地址","required":true},
    {"key":"key","kind":"password","label":"API Key","secret":true,"required":true,"header":"Authorization","prefix":"Bearer "}
  ],
  "form": {
    "version":2,
    "endpoint":{"kind":"base","field":"instance","suffix":"/api/v1/mcp"},
    "rules":{"instance":{"placeholder":"https://team.example.org"},"key":{"help_url":"https://example.org/settings/keys","min_length":8}}
  }
}
~~~

- endpoint 也支持 full（检查 suffix）、region（select 对应 choices 中的固定地址）、template（仅允许一个 {value} 填入子域名或完整路径段）。禁止在 URL 里放令牌、查询参数或片段。
- fields 支持 text、url、password、boolean、number、select、multiselect 和 textarea。default 和选项 value 使用字符串，多选以逗号分隔，选项本身不得含逗号。visible_when 使用 field 和 equals，只能依赖始终可见的普通字段。rules 可设置 min、max、min_length、max_length、pattern、placeholder 和 help_url。秘密不能有默认值。
- 远程字段可绑定 header 加 prefix 或 query_param。OAuth 继续使用 connection 中的认证声明，用户自备客户端凭据使用 oauth_client_id 和 oauth_client_secret。多种认证方式设置 form.method、form.label 和 form.alternatives 数组，每项完整声明 method、label、connection、fields 和可选 rules。各方式共用 endpoint。
- 本机安装声明仍固定 npm 包及完整性。rules 中 env 仅接受 MCP_ 开头的大写环境变量，argument 仅限非秘密字段并作为单个 --name=value 参数传递。不得下发 shell、运行时选项或可执行路径。

## 远程 MCP 查询参数凭据

桌面端在 `/api/apps`、`/api/apps/page`、`/api/apps/:id` 和 `/api/v2` 首页及分页请求中声明 `mcp_query=1`。helper 按字段是否含 `query_param` 过滤整个条目。未声明能力时，搜索和首页不包含该应用，直取详情返回 404。目录版本和 ETag 区分能力组合，翻页时版本不一致返回 409。

以[高德地图 MCP](https://lbs.amap.com/api/mcp-server/gettingstarted) 的连接字段为例，目录只发布以下声明。

```json
{
  "connection": { "transport": "http", "auth": "fields", "url": "https://mcp.amap.com/mcp" },
  "fields": [
    { "key": "api_key", "label": "高德 Key", "kind": "password", "required": true, "secret": true, "query_param": "key" }
  ]
}
```

每个查询字段必须是秘密文本或密码字段，不允许默认值、请求头或前缀。参数名在条目内唯一，仅支持英文字母、数字和 `-._~`。端点必须是无用户信息、查询串和片段的公共 HTTPS 地址。普通配置只保存公共地址、字段定义、非秘密配置和凭据引用。参数名和值一起保存在加密连接凭据中，按连接身份及精确端点解析。

验证连接、发现工具、调用和会话维护均由 Rust 在发送前编码参数。工具参数只进入 MCP 消息体。客户端不跟随重定向，在交给 MCP 库前清理响应中的原值及 URL 编码值。服务返回 HTTP 401 或 403 时提示重新填写凭据。服务商能读取请求地址，上架前需确认其日志处理方式。

## 数据来源与接口

- `GET /api/apps` 返回 `{schema_version:1, version, apps:[...]}`；`GET /api/apps/:id` 返回 `{schema_version:1, app:{...}}` 单项详情。
- 保留 `/api/skills` 与 `/api/plugins`。普通插件、独立 Skills、模型供应商入口不变。
- `apps` 的每项包含 `id/version/name/description/publisher/category/platforms/connection/fields`；可选 `icon/homepage/notice/skill_ids`。
- `connection` 声明固定 HTTPS MCP 地址及 `auth: none | fields | oauth`。OAuth 为授权码 + S256 PKCE 公共客户端；可声明 `client_id/scopes`，未提供 client_id 时要求服务支持动态注册。
- `fields` 支持 text/password/select/boolean/number，默认值、必填、帮助、选项及 `visible_when:{field,equals}`。`header/prefix` 表示受控请求头绑定；`secret:true` 的值不保存到普通配置。目录不接受可执行脚本和任意命令。本机 MCP 的声明和安装确认见下文。
- 新的协议或认证机制需要客户端适配；不能把未知方式标成已支持。
- 客户端缓存通过校验的目录，刷新失败明确显示缓存时间和错误。服务器下线不影响内置工具及已有连接的管理。

## 客户端状态与身份

`mcp_server.id` 仍是连接实例身份。`app_connection` 只记录应用关联、描述快照、配置名称、非秘密字段、凭据引用和状态，不复制工具。相同服务可创建多个独立连接；创建请求 UUID 幂等，不按地址或名称合并。高级自定义 MCP 保留原数据。

状态区分 connecting/available/unchecked/auth_required/disconnected/error；重启后旧 available 不视为当前验证成功。开关启用与服务可用是两个维度。OAuth 只在明确连接操作中启动，正常工具调用不自动弹出授权或换账号。

等待登录时可重新打开同一次授权页面；重复创建请求返回原连接。晚到的授权、检测和失败结果不能覆盖已经重新配置的连接。未检测工具数量显示未知，不能以 0 冒充检测结果。详情显示声明的 OAuth scopes、配套技能及安装向导入口；技能须用户主动安装。

内置条目由本地 `builtin_templates()` 提供，客户端合并展示；远端不能占用 `builtin:` 命名空间。实际工具定义、平台限制、禁删和管家专用范围以本地能力为准。

## 凭据与执行

目录连接的凭据使用系统钥匙串，MCP headers 仅保存不可直接解出的引用；引用绑定 server ID 与精确服务地址。凭据在 Rust HTTP 传输创建时注入，普通模型和原生 Agent bridge 继续走原有执行链。重定向不携带认证继续请求，回调校验 state、路径、授权码唯一性，刷新序列化。响应对已知认证字符串脱敏，这不代表任意编码数据或同用户恶意进程的强隔离。

共同执行入口重新读取已有助手绑定和工具开关，HTTP 初始化后、实际调用前再次校验；旧工具列表不是授权凭证。持久化工具请求绑定连接配置版本，重新登录后原排队请求和批准失效，需重新发起。凭据刷新被取消时，后台存储写入仍与断开串行，避免清理后又写回。服务商返回 invalid_grant/invalid_client 或 HTTP 401 等明确认证失败时，连接停用并提示重新授权。

连接配置可单独调整 MCP 超时和全局代理开关，不必重新授权；HTTP 测试、发现及调用使用相同代理配置。启用代理但全局代理为空或无效时明确报错。

Windows Credential Manager / macOS Keychain / Linux Secret Service 使用 keyring 的原生后端。Android 尚未接入这套连接凭据存储，目录中的认证应用明确禁用新建；现有远程自定义 MCP 与内置工具继续按既有平台规则管理。Linux/macOS 后端尚需各自实机验收。

断开先停用连接、取消等待中的授权。若 OAuth 元数据声明 revocation_endpoint，依次撤销刷新令牌和访问令牌，再删除本机凭据；撤销失败保留凭据供重试并显示具体失败，用户可明确选择仅删除本机凭据。未提供撤销端点或 PAT 连接只清理本机，提示去服务商账户设置撤销。断开不回滚已执行操作。普通分享、跨端迁移以及任意 shell 凭据隔离仍属于后续凭据需求，不能宣称已覆盖 #298–302。

## 应用目录条目


- Notion：官方 HTTP MCP，浏览器 OAuth；无客户端注册信息时动态注册。
- Runway：连接官方创作 MCP，通过浏览器登录并授权 `api:read_write`。服务支持公共客户端动态注册和 S256 PKCE，OAuth resource 与 MCP 地址相同。生成和重新生成都会消耗 Runway 账号积分。
- GitHub：官方 HTTP MCP，用户主动提供 PAT 的独立接入方式。未配置 AIPP 的 OAuth 应用，因此不展示浏览器登录，也不把 PAT 当 OAuth 失败后的自动降级。

服务端发布前客户端可能收到旧 SPA HTML 或接口错误，会显示目录加载失败，不能显示虚假的外部应用或连接成功。服务端目录与客户端可以分别发布；helper 发布须验证既有 Skills/Plugins 接口，不能夹带工作区未提交的无关改动。

## 验收

1. 打开设置 → 应用与工具：目录包含内置工具；我的应用保留已有 MCP。
2. 通过详情管理旧内置工具，检验原工具/提示词开关及禁删保护；旧 HTTP/stdio 编辑和 JSON 导入仍可达。
3. 发布 `/api/apps` 后出现外部应用；断网刷新显示缓存及错误，现有连接可管理。
4. 用测试账号执行 Notion OAuth 和 GitHub PAT；验证拒绝、过期、重启、重新登录、断开以及两个不同连接，不能用模拟测试替代。
5. 从助手授权页检查原绑定；停用的连接也显示保存的授权，不因全局停用伪装成未授权。
6. 普通模型和原生 Agent 分别读取/调用所选工具；没有助手授权时不发现工具，原执行审核继续生效。

## Agent 插件目录（客户端不访问 GitHub）

普通目录沿用 `/api/apps`，`plugin_source` 关联完整 Agent 插件。新增 `/api/agent-plugins/catalog`、`/preview`、`/archive`。catalog/preview 直接读取随发布的 JSON，无需访问 GitHub；archive 仅返回已发布 repo/ref/path/commit 的静态归档分块，不开放任意 URL 代理，也不重定向桌面客户端。详情 JSON 在 public/agent-plugins，必须随 Worker 静态资源一起发布。

当前预解析版本：openai/plugins @ d420d13051bffe4543ed39e30fa46b87148e47dd，62 包。Notion 实际4个技能，与 ChatGPT 托管目录并非同一发布集合。上游许可证声明保留在各详情 manifest；不执行技能正文。client_secret 从展示元数据移除。原始安装包由客户端解包并重新校验摘要。

维护流程：在 AIPP 使用与客户端相同的 bundles 解析器，从固定 ZIP 导出元数据（显式维护命令 `AIPP_PLUGIN_TEST_ARCHIVE=<zip>`、`AIPP_PLUGIN_EXPORT=<output.json>`，`cargo test --manifest-path src-tauri/Cargo.toml --lib test_export_helper_plugin_catalog -- --ignored`；当前导出器固定这一提交，升级提交需同步来源与夹具）。在 helper 根目录执行 `node scripts/import-agent-plugins.mjs <output.json> <verified.zip>`，审核新增能力和来源，然后运行 `node --test tests/apps.test.mjs tests/agent-plugins.test.mjs`、`npm run build`，发布完整 Worker 与 assets。`apps.json` 中的服务配置与插件关联单独审核，不会被导入脚本覆盖。

发布应从已提交源码构建；工作区存在未提交改动时，用提交快照构建，避免混入其他任务。

安装包以小于25MiB的分块随helper静态资源发布，Worker按顺序流式返回原ZIP并附带SHA-256。目录、详情和下载均不依赖运行时访问GitHub。

### 目录首页、分类分页和应用详情

- `GET /api/apps?lang=zh-CN` 返回版本和分类。每类含稳定标识、名称、总数及最多 6 张卡片。默认中文；支持英文。首页支持 ETag 和 304，客户端先显示本地缓存，5 分钟后后台验证。
- `GET /api/apps/page?category=development&cursor=0&version=…` 每页最多 18 张卡片。使用返回的 `next_cursor` 继续；为空表示结束。可传 `q` 跨全目录搜索，或传 `scope=native` 只浏览可连接应用。版本变化返回 409，客户端刷新后从第一页加载。
- `GET /api/apps/:id?lang=zh-CN` 返回单个应用的连接定义和 `tool_summaries`。摘要按应用和语言存为静态资源，首页及分页无需读取。工具权限和实际能力仍由连接返回。旧桌面客户端请求裸路径时保留有界的兼容清单。

### 声明式 HTTP 应用

连接类型 `http_api` 的详情从 `public/app-http-definitions/<id>.json` 加载版本、密钥创建地址、无参数 GET 探测工具和操作清单。首页只发布卡片。旧版兼容清单保留原有 MCP 应用。操作的输入 schema 与路径参数、查询、指定的自定义请求头、JSON 或 Base64 二进制请求体对应。客户端保存安装快照并直接请求服务商。

Gamma · API Key 覆盖 [官方 REST 索引](https://developers.gamma.app/llms.txt) 的 26 项操作，连接用 GET /me。出图、生成演示文稿和导出分别提交与查状态，完成后提供文件链接。删除要求工作区管理员权限。每次修改公开定义时应递增应用版本和目录版本。

回归用例在 `tests/fixtures/gamma-api-cases.json`，独立维护每项操作的 HTTP 方法、路径、参数与模拟响应。跨仓库验证时，将已发布详情中的 app 和该文件的数组组装为 `{"app": ..., "cases": [...]}`，设置 `AIPP_HTTP_APP_CONTRACT` 为这个临时 JSON 文件的绝对路径，在 AIPP 运行 `cargo test --manifest-path src-tauri/Cargo.toml --lib mcp::apps::declarative::tests -- --include-ignored`。该测试仅向本机模拟服务发送虚构密钥。

## 官方插件目录（/api/plugins）

`src/worker/data/plugins.ts` 保存每一次发布：plugins-v0.1.0 旧条目（不再修改，sha256 对应已发布 zip）、`official-plugins.json`（最新 `plugins-v*` 的 CI 产物，原样复制）和独立发布的 Office 预览。同一插件可以有多个版本，`pluginsForClient` 按 `X-AIPP-Version` 给每个插件挑客户端能运行的最新一版；不带头的请求按 1.2.0 处理（1.2.0～1.6.1 无法区分）。

发布新一批插件：AIPP 推 `plugins-vX.Y.Z` 标签，等 Package official plugins 完成后执行 `node scripts/sync-plugin-release.mjs plugins-vX.Y.Z`（校验 sha256、来源、dirs、预览图前缀，写入 `official-plugins.json`，预览图写入 `public/plugin-previews/`），再运行 `node --test tests/plugins.test.mjs`、`npm run build` 后部署。预览图只接受 `https://aipp-helper.xiejingyang.com/plugin-previews/` 前缀，客户端会丢弃其他地址。

## 本机 MCP 应用

桌面目录请求附带 `local_mcp=1`。v1 首页、分页和详情以及 v2 首页、应用列表按此标记选择版本，分页版本不匹配时返回 409。未声明支持的客户端只看到已有的能力包。对应的能力包通过 `plugin_source` 合并，不重复展示。

在 `src/worker/data/local-mcp.json` 增加条目，在 `apps.ts` 指定分类、英文介绍和提示。连接使用 `transport: local_mcp`、`auth: none`、空 fields 和固定 HTTPS 包页面。启动由 AIPP 根据 `connection.local_mcp` 生成。支持自包含的 npm 包，须有唯一 Node.js 入口，不能要求外部运行依赖、安装脚本、额外参数或凭据。包下载最多 32 MiB、解压文件最多 8192 个、内容合计最多 128 MiB。每次更新核对 npm 官方源的包名、精确版本、dist.integrity、最低 Node 版本和运行平台，应用版本与包版本保持一致。仅变更描述或其他元数据时也需提升目录版本以刷新缓存。

连接时先检测平台、Node.js 和已有连接。确认后按固定版本下载，核对 SHA-512、包身份和入口，通过初始化和工具发现后才替换连接。启动时使用设备本地保存的归档重新校验并解压到独立临时目录，不执行 npm 安装脚本，不依赖 npx。跨设备同步不会自动下载安装。用户在另一台设备上需要重新配置。断开会禁止后续调用，保留技能、缓存和用户文件。

剪映使用 [官方指南](https://jianying.com/jianying-pc-mcp.md) 提供的 @capcut/jianying-mcp。已验证版本 0.8.116 的 Windows x64 工具发现。旧版能力包 plugins/jianying 仍按官方指南用 npx 启动 latest。新版可选安装同包内的 jianying-create，不自动创建第二个连接。配套 Skill 原始 ZIP 的 SHA-256 为 7cc83570ab0bddc57e4daa9faa030208e6210faa443d67edbf0692f4e47777a0。剪映草稿验证为用户主动发起的 list_projects 查询，可能唤起剪映客户端。

发布前运行 `node --test tests/*.test.mjs` 和 `npm run build`，同时验证新旧客户端各自只显示一个条目。保持旧能力包的独立来源与下载地址可用。

## 应用与现有技能库的关联

原生应用通过 `skill_ids` 引用 `/api/skills` 中的库 ID。用户可在应用详情查看并选择安装。v2 的原生卡片显示关联库数量。带来源的能力包沿用包内技能计数和安装机制。

| 应用 | 技能库 | 接入方式 |
| --- | --- | --- |
| Google Stitch | stitch-design-md | 沿用原 API Key 连接 |
| Microsoft Learn | microsoft-docs | 沿用免登录连接 |
| 语雀 | yuque-skills | 个人令牌绑定 X-Auth-Token，调用[语雀 API](https://github.com/yuque/yuque-mcp-server/blob/main/src/services/yuque-client.ts)。支持 10 项文档与知识库操作，不能替代所有本地 MCP 功能 |
| 可灵 AI（中国区） | kling-ai-cn | [中国区 MCP](https://github.com/klingai-tech/claude-plugin-cn)，浏览器授权 |
| ElevenLabs | elevenlabs-audio | [托管 MCP](https://elevenlabs.io/docs/eleven-agents/operate/hosted-mcp)。以公开的 /oauth/elevenlabs.json 作为 OAuth 客户端标识，使用固定本机回调和 PKCE。修改回调须同步更新元数据。SDK 脚本另配密钥 |
| n8n | n8n-workflows | [实例级 MCP](https://docs.n8n.io/advanced-ai/accessing-n8n-mcp-server/)，地址和令牌由用户提供 |
| Box | box-tools | [Box MCP](https://developer.box.com/guides/box-mcp/setup) 的 OAuth 访问令牌，需手动续期。与 Simular Box 分开 |
| Neon | neon-postgres | [Neon MCP](https://neon.com/docs/ai/neon-mcp-server)，浏览器授权 |

旧版协议下 n8n 仅对声明 `mcp_instance=1` 的客户端提供。目录中的 `instance.invalid` 是保留占位域名。桌面端根据必填的 `n8n_url` 校验实例 HTTPS 地址，在创建凭据和保存连接前绑定实际目标。实例地址和令牌都不经 helper。高德沿用独立的 `mcp_query=1`。两个开关分别影响 v1/v2 首页、列表版本和详情可见性。

其他应用使用服务商 MCP。draw.io 免登录，[flomo](https://help.flomoapp.com/advance/mcp/) 使用浏览器授权，[飞常准](https://ai.variflight.com/docs/aviation) 使用 X-API-Key，[百度搜索](https://cloud.baidu.com/doc/qianfan/s/nmweljpt3) 与[个人金山文档](https://bbs.wps.cn/topic/85760) 使用 Bearer，[腾讯会议](https://meeting.tencent.com/support/topic/2233/index.html) 使用 X-Tencent-Meeting-Token 和 X-Skill-Version。工具摘要只对已知工具名提供翻译，客户端连接后从服务端获取实际工具列表。能获取列表不代表账号授权成功。

语雀回归数据在 `tests/fixtures/yuque-cases.json`，按 Gamma 的 AIPP_HTTP_APP_CONTRACT 流程校验请求路径、参数、正文和错误脱敏。发布前检查旧客户端看不到 n8n 和高德，支持对应标记的客户端能查到各自的详情。对照完整目录检查所有关联库 ID、图标和 ElevenLabs 公开元数据。

## AIPP 轻量远程应用和指南

`store.skills` 中的 `appOnly: true` 表示技能只在应用详情提供安装入口。v2 发现页只展示应用，`/api/skills` 保留安装清单。Google Stitch 仍关联 Google Labs 的 `stitch-design-md`。

- [Agent Reach Cloud](https://agent-reach.ai/llms.txt) 使用云端 MCP 和浏览器授权。连接地址保留结尾的斜杠，`oauth_resource` 与[服务声明](https://agent-reach.ai/.well-known/oauth-protected-resource/mcp)一致，不带结尾斜杠。只用 `read({"target":"account"})` 验证，避免触发收费查询。配套指南不安装本地 CLI。
- [Lusor](https://github.com/lusor-ai/skills/tree/816438693022b9bc96fae82845a9b8747536dade/skills/core/lusor) 使用远程 MCP 的 OAuth 连接。AIPP 指南只描述已配对隔离测试机的只读验收，不安装整套应用技能和可执行任务。OAuth 本身允许操作手机，验收前应关闭其余工具。

优先使用远程 MCP 或轻量 CLI。可以复用用户已有的应用和运行环境。只计算为接入 MCP 额外下载的服务包、插件、运行时、间接依赖及首次启动资源，分别注明已有环境和缺少环境时的下载量。若必须额外下载几百 MB，通常不建议收录，特别有用的工具可单独评估。是否需要改动项目或启用插件另行说明。每个应用和指南使用对应的专属图标。

- 在 `src/worker/data/apps.json` 声明连接、凭据字段与 `skill_ids`，在 `remote-apps.json` 维护英文文案和分类。AIPP 编写的指南以 `aipp-<应用 ID>` 命名，发布者为 AIPP。独立的厂商技能保留原有发布者。
- 在 `app-guides/` 编辑 Markdown，运行 `python scripts/build-app-guides.py`，同步检查 `app-guides.json`、`public/app-guides/`、`skill-contents.json` 和 `store.json`。每个 ZIP 只含 `guides/<技能 ID>/SKILL.md`，客户端去掉最外层后按目录安装。更新内容时同步调整技能版本和目录版本。
- `availability.ts` 管理暂缓应用和扩展授权支持。暂停时应用及 AIPP 配套指南一并隐藏。恢复前验证服务初始化、工具列表及真实只读调用。独立技能的可见性不依赖应用状态。
- `mcp_oauth_ext=1` 对应 Make、Adobe for Developers、HubSpot 和 Metabase。腾讯乐享使用 `mcp_query=1`，组织标识与令牌分开保存。v1 应用目录和 v2 发现页按能力过滤，分页版本与缓存也要区分。旧版 `/api/skills` 提供安装清单，不依赖上述客户端标记。

## 本地能力包与独立 Skill

`plugins/catalog.json` 登记由 AIPP 维护的目录项。每个目录含清单、专属图标和一个 Skill。需要本机服务的包另有 `.mcp.json`。运行 `python scripts/build-aipp-packs.py` 生成归档、预览和 `aipp-packs.json`。打包时统一文本换行符，文件摘要、权限摘要和来源键与桌面安装器一致。仓库来源使用 `xieisabug/AIPP-helper` 的 `HEAD`，与使用 `main` 的剪映存量发布分开查询。安装包由 Helper 下发。更新时同步版本、中文介绍、发布日期和测试。

- Firebase 复用 PATH 里的 CLI，启动参数为 `mcp --only firestore`。还会显示核心工具，权限以实际账号为准。能力包不自动安装 CLI。连接前用支持 MCP 的版本在本机登录。
- Chrome DevTools、Doc2X 和 Excalidraw 只在用户连接时用 npx 启动固定版本。Chrome 使用隔离会话，关闭用量统计和 CrUX 查询。Doc2X 凭据只填连接环境变量 `DOC2X_API_KEY`。Excalidraw 使用本地画布。
- Godot 通过 uvx 使用已有 Python。编辑器项目需自行启用同版插件。Windows 若保留端口 9080，可在连接环境变量设置 `GODOT_MCP_BRIDGE_URL` 为 `ws://127.0.0.1:19080` 并同步调整插件地址。仅检测工具列表不能证明已经连接项目。
- Horizon 和 Visual Explainer 是 AIPP 自编的轻量技能，复用已有工具，不包含原项目的运行环境、独立后端或视频渲染组件。

远程应用中，百度地图开发者文档、滴滴出行、高德打车使用 `mcp_query=1`。打车指南只做询价和跳转。指南不会过滤厂商返回的高权限工具，账号拥有下单权限时应在 AIPP 管理工具的启用范围。

## 2026-12-31 服务与技能

- 企查查接入[企业信息服务](https://agent.qcc.com/docs/auth)，申请 `mcp:tools`，按实际查询计费。[得到大脑](https://www.biji.com/openapi)只申请笔记、知识库与检索读取权限，不沿用服务端挑战中包含写入和删除的全部权限。
- [MOSS](https://platform.moss.cn/docs/mcp) 和 [Ardot](https://docs.ardot.tencent.com/ardot-mcp/remote-mcp.html) 使用浏览器授权。MOSS 可用公开音色列表验证，Ardot 用测试画板读取验证。不要用付费生成或写入验证连接。
- [Wolfram Cloud](https://www.wolfram.com/ai/mcp/cloud/) 支持匿名 HTTP。选品时初始化返回 503，经用户指定保留目录入口，业务验证待用户单独进行。
- [RAGFlow](https://github.com/infiniflow/ragflow/blob/v1.1.0/plugins/ragflow/.mcp.json) 需同时声明 `mcp_instance=1&mcp_ragflow=1`，以区别仅支持 n8n 地址的客户端。目录地址为占位符。客户端绑定用户输入的 HTTPS 服务地址和独立 Bearer 凭据。配套指南要求按指定知识库传入非空 `dataset_ids`，实际访问权限由实例控制。
- 六项应用的 AIPP 指南随连接安装，均设置 `appOnly`。图标取自各自官网，Wolfram 使用官网触屏图标，RAGFlow 使用官网 SVG。
- [企业微信](https://github.com/WecomTeam/wecom-cli/tree/e65c6a09421a5c24d6d539f104c5ea08c229d44f/skills) 和 [钉钉 Workspace](https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli/releases/tag/v1.0.74) 在技能页提供官方 CLI 技能。安装预览包括共享技能。钉钉使用官方独立 ZIP，SHA-256 为 `f032c036aa92d694bd1b881cf22eac9588e5a36a3944f16402ad83b7c904ea81`，根目录含 LICENSE、NOTICE 和 multi。Windows x64 两项技能下载分别约 1.92 MB、1.50 MB，已有 CLI 时无需重复安装。缺少 CLI 时，企业微信 1.3.6 在已有 npm 环境下另需约 4.20 MB，钉钉 1.0.74 二进制压缩包约 26.76 MB。运行环境与账号授权另行准备。
- [Teach](https://github.com/mattpocock/skills/tree/558baad362af1352fb24c7998d758ba15ed8d581/skills/productivity/teach) 固定提交，只安装教学目录及格式文件。使用独立学习工作区保留进度。
