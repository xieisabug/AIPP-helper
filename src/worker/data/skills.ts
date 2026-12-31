import store from "./store.json";
import guides from "./app-guides.json";
import contents from "./skill-contents.json";
import { availableApp } from "./availability";

export interface Skill {
    id: string;
    name: string;
    description: string;
    version?: string;
    source: {
        type: "zip" | "github";
        repo?: string;
        ref?: string;
        url?: string;
    };
    dirs?: {
        from: string;
        to: string;
    }[];
}

// Explicit directories keep the installer from selecting sibling skills.
const publishedAt: Record<string, string> = store.published_at;
const appGuides: Skill[] = Object.entries(guides)
    .filter(([id]) => availableApp(id.slice("aipp-".length), true))
    .map(([id, guide]) => ({
        id, name: guide.name, version: publishedAt[id] ?? "2026-12-27",
        description: Object.values(contents[id as keyof typeof contents])[0] + "。需连接对应的 AIPP 应用。",
        source: { type: "zip" as const, url: "https://aipp-helper.xiejingyang.com/app-guides/" + guide.archive },
        dirs: [{ from: id, to: id }],
    }));

export const skills: Skill[] = [
    ...appGuides,
    {
        id: "wecom-cli",
        name: "企业微信 CLI",
        description: "搜索企业微信文档、整理微盘、查询会议纪要和待办。需安装 wecom-cli 并扫码授权，选择业务技能时请保留 wecomcli-shared。",
        version: "2026-12-31",
        source: {
            type: "github",
            repo: "WecomTeam/wecom-cli",
            ref: "e65c6a09421a5c24d6d539f104c5ea08c229d44f",
        },
        dirs: [
            { from: "skills/wecomcli-shared", to: "wecomcli-shared" },
            { from: "skills/wecomcli-calendar", to: "wecomcli-calendar" },
            { from: "skills/wecomcli-contact", to: "wecomcli-contact" },
            { from: "skills/wecomcli-disk", to: "wecomcli-disk" },
            { from: "skills/wecomcli-doc-manage", to: "wecomcli-doc-manage" },
            { from: "skills/wecomcli-doc", to: "wecomcli-doc" },
            { from: "skills/wecomcli-email", to: "wecomcli-email" },
            { from: "skills/wecomcli-media", to: "wecomcli-media" },
            { from: "skills/wecomcli-meeting", to: "wecomcli-meeting" },
            { from: "skills/wecomcli-message", to: "wecomcli-message" },
            { from: "skills/wecomcli-pptx", to: "wecomcli-pptx" },
            { from: "skills/wecomcli-sheet", to: "wecomcli-sheet" },
            { from: "skills/wecomcli-smartpage", to: "wecomcli-smartpage" },
            { from: "skills/wecomcli-smartsheet", to: "wecomcli-smartsheet" },
            { from: "skills/wecomcli-todo", to: "wecomcli-todo" },
        ],
    },
    {
        id: "dingtalk-workspace",
        name: "钉钉 Workspace",
        description: "用钉钉 DWS 查询消息、文档、日程和待办，处理 AI 表格。需安装 dws 并完成企业管理员授权，建议保留 dingtalk-shared。",
        version: "2026-12-31",
        source: {
            type: "zip",
            url: "https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli/releases/download/v1.0.74/dws-skills.zip",
        },
        dirs: [
            { from: "multi/dingtalk-shared", to: "dingtalk-shared" },
            { from: "multi/dingtalk-aicard", to: "dingtalk-aicard" },
            { from: "multi/dingtalk-aisearch", to: "dingtalk-aisearch" },
            { from: "multi/dingtalk-aitable", to: "dingtalk-aitable" },
            { from: "multi/dingtalk-calendar", to: "dingtalk-calendar" },
            { from: "multi/dingtalk-chat", to: "dingtalk-chat" },
            { from: "multi/dingtalk-contact", to: "dingtalk-contact" },
            { from: "multi/dingtalk-doc", to: "dingtalk-doc" },
            { from: "multi/dingtalk-drive", to: "dingtalk-drive" },
            { from: "multi/dingtalk-event", to: "dingtalk-event" },
            { from: "multi/dingtalk-mail", to: "dingtalk-mail" },
            { from: "multi/dingtalk-minutes", to: "dingtalk-minutes" },
            { from: "multi/dingtalk-misc", to: "dingtalk-misc" },
            { from: "multi/dingtalk-tag", to: "dingtalk-tag" },
            { from: "multi/dingtalk-todo", to: "dingtalk-todo" },
            { from: "multi/dingtalk-wiki", to: "dingtalk-wiki" },
        ],
    },
    {
        id: "teach",
        name: "Teach · 私人教师",
        description: "按学习目标安排短课和练习，在当前工作目录记录学习进度。请为课程选择单独的文件夹，下次从同一目录继续。",
        version: "2026-12-31",
        source: {
            type: "github",
            repo: "mattpocock/skills",
            ref: "558baad362af1352fb24c7998d758ba15ed8d581",
        },
        dirs: [
            { from: "skills/productivity/teach", to: "teach" },
        ],
    },
    {
        id: "tencent-news",
        name: "腾讯新闻",
        description: "腾讯新闻综合信息服务：新闻搜索与热榜、较真事实查证、天气与预警、体育赛事赛程比分和高考志愿数据；需要安装 tencent-news-cli 并配置腾讯新闻 API Key。",
        version: "2026-12-26",
        source: {
            type: "zip",
            url: "https://mat1.gtimg.com/qqcdn/qqnews/cli/hub/tencent-news.zip",
        },
        dirs: [{ from: "tencent-news", to: "tencent-news" }],
    },
    {
        id: "firecrawl-search",
        name: "Firecrawl Search",
        description: "用 Firecrawl 搜索网页、提取相关摘要，并按需抓取页面内容或发现数据接口；需要 Firecrawl CLI 或 API Key 与额度。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "firecrawl/skills",
            ref: "8c54cb496df8e44d3559efa6141b2fb342e3ae12",
        },
        dirs: [{ from: "skills/core/firecrawl-search", to: "firecrawl-search" }],
    },
    {
        id: "huggingface-papers",
        name: "Hugging Face Papers",
        description: "查询和阅读 Hugging Face 论文页，并通过论文 API 获取作者、关联模型与数据集、代码仓库等结构化元数据。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "huggingface/skills",
            ref: "a36995947892afcd42e27f168c9d9962f54ff273",
        },
        dirs: [{ from: "skills/huggingface-papers", to: "huggingface-papers" }],
    },
    {
        id: "email-best-practices",
        name: "Email Best Practices",
        description: "检查邮件内容、投递质量、SPF/DKIM/DMARC 认证、合规和发信设置，帮助写出更可靠的邮件；纯指南，不需要发信 API。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "resend/resend-skills",
            ref: "293d255481a8fb8133f8c7b5365f67088d419097",
        },
        dirs: [{ from: "skills/email-best-practices", to: "email-best-practices" }],
    },
    {
        id: "ui-ux-pro-max",
        name: "UI/UX Pro Max",
        description: "本地可检索的 UI/UX 设计知识库：风格、产品配色、字体搭配、UX 准则、图标和 23 种技术栈规则，配合 Python 脚本为界面设计提供建议。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "nextlevelbuilder/ui-ux-pro-max-skill",
            ref: "90e9891cddb678badb49465bb1ebf26bdb868f07",
        },
        dirs: [{ from: ".claude/skills/ui-ux-pro-max", to: "ui-ux-pro-max" }],
    },
    {
        id: "agent-browser",
        name: "Agent Browser",
        description: "用命令行浏览器执行网页导航、截图、表单填写和 UI 测试；需要安装 agent-browser CLI 与浏览器，真实提交操作需先确认。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "vercel-labs/agent-browser",
            ref: "e461e8e92fc8b90d1952259f52b0351045ee6594",
        },
        dirs: [{ from: "skills/agent-browser", to: "agent-browser" }],
    },
    {
        id: "baidu-wenku-aippt-personal",
        name: "百度文库 AI PPT",
        description: "为个人用户根据一句话生成 AI PPT，支持多种风格、场景和配色；通过 bdpan aippt 命令实现，需要百度文库账号和官方脚本依赖。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "baidu-netdisk/bdpan-storage",
            ref: "68cf5c7ba3246036ca350af96d4123de459c22b3",
        },
        dirs: [{ from: "skills/baidu-wenku-aippt-personal", to: "baidu-wenku-aippt-personal" }],
    },
    {
        id: "gemini-api-skills",
        name: "Gemini API Skills",
        description: "Google Gemini 官方技能集：覆盖 Gemini API 的文本、多模态、图像与视频生成、语音和实时接口开发，以及 API CLI、Embeddings/RAG 与 Genie 实时世界。查询最新模型与参数可配合 Gemini API 文档 MCP；实际调用模型需自备 API Key 和配额。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "google-gemini/gemini-skills",
            ref: "f4f25e3c8b55af599231b0a00f97dfd56d031cb2",
        },
        dirs: [
            { from: "skills/gemini-api-dev", to: "gemini-api-dev" },
            { from: "skills/gemini-api-cli", to: "gemini-api-cli" },
            { from: "skills/gemini-embeddings-rag", to: "gemini-embeddings-rag" },
            { from: "skills/gemini-live-api-dev", to: "gemini-live-api-dev" },
            { from: "skills/gemini-omni-flash-api", to: "gemini-omni-flash-api" },
            { from: "skills/genie-4-live-world", to: "genie-4-live-world" },
        ],
    },
    {
        id: "google-developer-docs",
        name: "Google Developer Knowledge",
        description: "查询 Google Cloud、Android、Firebase、Flutter 等官方开发文档的官方技能，优先调用 Developer Knowledge MCP 的搜索和取文工具，必要时回退到 REST API。匿名查询有频率限制，answer_query 需要 Google Cloud 项目。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "google/skills",
            ref: "89b3b354b947a4a19d5f729591f52c4542526eb4",
        },
        dirs: [{ from: "skills/developers/retrieving-developer-knowledge", to: "retrieving-developer-knowledge" }],
    },
    {
        id: "emil-design-eng",
        name: "Emil Design Engineering",
        description: "Emil Kowalski 的界面设计工程方法：按压与悬停反馈、弹层原点、提示时机、过渡与关键帧、clip-path 和拖拽细节，适合构建或审查界面交互。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "emilkowalski/skills",
            ref: "82d613b20ae1ef6e8c1951232d8f8edabf784f95",
        },
        dirs: [{ from: "skills/emil-design-eng", to: "emil-design-eng" }],
    },
    {
        id: "animation-performance",
        name: "Animation Performance",
        description: "排查网页动画掉帧和卡顿，选择只触发合成的属性、让动效避开主线程，并定位重排与合成层问题。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "emilkowalski/skills",
            ref: "82d613b20ae1ef6e8c1951232d8f8edabf784f95",
        },
        dirs: [{ from: "skills/animation-performance", to: "animation-performance" }],
    },
    {
        id: "domain-modeling",
        name: "Domain Modeling",
        description: "梳理项目术语与边界，在讨论代码命名时维护 GLOSSARY 与 ADR，帮助团队统一领域模型。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "mattpocock/skills",
            ref: "688f28b1fffc493a91d0d92f4a41ec1a8a853194",
        },
        dirs: [{ from: "skills/engineering/domain-modeling", to: "domain-modeling" }],
    },
    {
        id: "research-visuals",
        name: "Research Visuals",
        description: "把已核实的资料转成研究报告配图：用 HTML/SVG 生成精确图表、示意图和地图，表格保留为原生格式；可选接入 Nano Banana 3 生图，需要图像工具或 API Key。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "google-gemini/demolab",
            ref: "19edd061dae1c4d792928177b7b8a16f0de8e7b6",
        },
        dirs: [{ from: "skills/research-visuals", to: "research-visuals" }],
    },
    {
        id: "gemini-frontend-design",
        name: "Gemini Frontend Design",
        description: "Google Gemini 团队的网页设计技能：从首屏、排版、配色、图像和动效出发，设计并实现有明确视觉风格的网站和 Web 应用。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "google-gemini/demolab",
            ref: "19edd061dae1c4d792928177b7b8a16f0de8e7b6",
        },
        dirs: [{ from: "skills/gemini-frontend-design", to: "gemini-frontend-design" }],
    },
    {
        id: "shadcn",
        name: "shadcn/ui",
        description: "理解和操作 shadcn/ui 组件与项目：添加、搜索、修复、调试和组合组件，维护设计系统，配合 shadcn CLI 使用。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "shadcn-ui/ui",
            ref: "7d685c2bd1f478c9227ccf762c5724d98d15bbcd",
        },
        dirs: [{ from: "skills/shadcn", to: "shadcn" }],
    },
    {
        id: "open-code-review-delegate",
        name: "Open Code Review Delegate",
        description: "阿里巴巴 Open Code Review 的委派模式：由 OCR CLI 选定审查范围和规则，宿主模型审阅 diff 并解释影响；需要先安装 ocr CLI（npm 或 release 二进制）。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "alibaba/open-code-review",
            ref: "428089487c36fb6a6212076958ef53b389d25ff9",
        },
        dirs: [{ from: "skills/open-code-review-delegate", to: "open-code-review-delegate" }],
    },
    {
        id: "transitions-dev",
        name: "Transitions.dev",
        description: "为界面添加 CSS 过渡动效的配方库：51 条免费 t-* 片段自带 prefers-reduced-motion 保护，可按 review、apply、refine 审计和改造项目。Pro 片段需订阅；许可禁止把库本身重新打包发布。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "Jakubantalik/transitions.dev",
            ref: "fbd2aee22cc504cd8e33a604e1d05efa34719b1b",
        },
        dirs: [{ from: "skills/transitions-dev", to: "transitions-dev" }],
    },
    {
        id: "cinetic-studio",
        name: "Cinetic Studio",
        description: "用代码制作可编辑短片的动效设计技能，覆盖分镜、排版、配乐、剪辑和导出检查，产出影片与可重建源码。需 Python 3.10+、FFmpeg（libx264 与 ffprobe）及多项 pip 依赖；音效素材的许可需另行核对。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "Leonxlnx/cinetic",
            ref: "3f7836b6b7b49f09c4b9768d8930b1ca8004164b",
        },
        dirs: [{ from: "skills/cinetic-studio", to: "cinetic-studio" }],
    },
    {
        id: "agent-sprite-forge",
        name: "Agent Sprite Forge",
        description: "制作 2D 游戏像素角色、动作、地图和道具素材，导出序列帧、图集或 Godot/Aseprite 资源。需 Python 3.10+、numpy/Pillow/scipy、FFmpeg 5.1+；生图生视频需服务商 API Key（计费）或本地 Codex/Grok/Antigravity CLI，版权按服务商条款。",
        version: "2026-12-26",
        source: {
            type: "github",
            repo: "0x0funky/agent-sprite-forge",
            ref: "dfdb45086a2a660443215f5780d73c1b0bae401a",
        },
        dirs: [
            { from: "skills/generate2dsprite", to: "generate2dsprite" },
            { from: "skills/video2dsprite", to: "video2dsprite" },
            { from: "skills/generate2dmap", to: "generate2dmap" },
            { from: "skills/generate2dmedia", to: "generate2dmedia" },
            { from: "skills/codeart2d", to: "codeart2d" },
        ],
    },
    {
        id: "papercraft",
        name: "Papercraft",
        description: "制作立体纸艺风格的网页、互动场景、游戏和动画。附 2D、3D 模板与示例。用配套脚本导出视频需另备 Python、Playwright、Chrome 和 FFmpeg（含 ffprobe）。",
        version: "2026-12-22",
        source: {
            type: "github",
            repo: "xikhar/papercraft",
            ref: "d47993ebd53cb26e9ea9ad8af4a145ef8bfe033b",
        },
        dirs: [{ from: "skills/papercraft", to: "papercraft" }],
    },
    {
        id: "obsidian-skills",
        name: "Obsidian Skills",
        description: "整理 Obsidian 笔记、双向链接、Canvas 画布和 Bases 数据库。命令行技能需另装对应工具。",
        version: "2026-12-22",
        source: {
            type: "github",
            repo: "obsidianmd/obsidian-skills",
            ref: "43d0e1faa2c671b07264cfd5e2406d6f5745eba5",
        },
    },
    {
        id: "weread-skills",
        name: "微信读书",
        description: "搜索图书、查看书架与阅读统计、导出划线和笔记。需在运行环境中配置微信读书的 WEREAD_API_KEY。",
        version: "2026-12-22",
        source: {
            type: "github",
            repo: "Tencent/WeChatReading",
            ref: "0db7d475d3fa959fa630d47b7df3fbc0c92ee3c9",
        },
        dirs: [{ from: "skills", to: "weread-skills" }],
    },
    {
        id: "grill-me",
        name: "Grill Me",
        description: "通过多轮追问澄清需求、检验方案假设。请同时安装并启用 grill-me 和 grilling。",
        version: "2026-12-22",
        source: {
            type: "github",
            repo: "mattpocock/skills",
            ref: "6634aff3416b6cd9cc6ac825ab68349096ff35eb",
        },
        dirs: [
            { from: "skills/productivity/grill-me", to: "grill-me" },
            { from: "skills/productivity/grilling", to: "grilling" },
        ],
    },
    {
        id: "marketing-skills",
        name: "Marketing Skills",
        description: "撰写营销文案、制定内容策略、研究竞品和检查网站 SEO。可按需选择技能，部分分析需要外部数据。",
        version: "2026-12-22",
        source: {
            type: "github",
            repo: "coreyhaines31/marketingskills",
            ref: "52e78c716af775e50b80f72025413872aa0b09b5",
        },
    },
    {
        id: "humanizer",
        name: "Humanizer",
        description: "按作者原有的语气润色文章，删去套话和重复表达，保留事实、引文和数字。主要面向英文写作。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "blader/humanizer",
            ref: "772ddef05eaca885ea74a24eb3ff56c96a200a3b",
        },
        dirs: [{ from: ".", to: "humanizer" }],
    },
    {
        id: "yuque-skills",
        name: "语雀知识库",
        description: "从语雀知识库查找答案、整理会议记录、汇总文档更新。可连接语雀应用读写文档，部分操作需本地 yuque-mcp。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "yuque/yuque-ecosystem",
            ref: "433be8edb3e71ad81ba1e90f6988e588541c99d6",
        },
        dirs: [
            { from: "skills/smart-search", to: "smart-search" },
            { from: "skills/knowledge-capture", to: "knowledge-capture" },
            { from: "skills/changes-digest", to: "changes-digest" },
            { from: "skills/ymd-syntax", to: "ymd-syntax" },
            { from: "skills/kb-health", to: "kb-health" },
            { from: "skills/notes-inbox", to: "notes-inbox" },
        ],
    },
    {
        id: "kling-ai-cn",
        name: "可灵 AI 创作",
        description: "为图片、视频和音频编写提示词，规划镜头和生成参数。请同时安装主技能和所需子技能。实际生成请连接可灵 AI（中国区），会消耗额度。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "klingai-tech/claude-plugin-cn",
            ref: "f78c03d1afb372d3f4cee1b9a046828db0e38036",
        },
        dirs: [
            { from: "skills/kling-ai", to: "kling-ai" },
            { from: "skills/kling-ai-generate-image", to: "kling-ai-generate-image" },
            { from: "skills/kling-ai-generate-video", to: "kling-ai-generate-video" },
            { from: "skills/kling-ai-generate-audio", to: "kling-ai-generate-audio" },
        ],
    },
    {
        id: "baidu-ai-map",
        name: "百度地图 Agent Plan",
        description: "查询地点、天气和经纬度，规划驾车、步行、骑行或公交路线。需 curl 和环境变量 BAIDU_MAP_AUTH_TOKEN。查询内容和位置会发送给百度地图。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "baidu-maps/map-skills",
            ref: "42f0adca7f3f46d604cf476c70d49855b8937f08",
        },
        dirs: [{ from: "skills/baidu-ai-map", to: "baidu-ai-map" }],
    },
    {
        id: "handoff",
        name: "Handoff 会话交接",
        description: "将长对话整理成交接文档，写明已完成的工作、关键决定和待办事项。文档保存在本机临时目录。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "mattpocock/skills",
            ref: "9ea1c1c10c8cb59cb34d2f9f3c9f20199c144280",
        },
        dirs: [{ from: "skills/productivity/handoff", to: "handoff" }],
    },
    {
        id: "stitch-design-md",
        name: "Stitch 设计规范",
        description: "分析 Stitch 项目的页面、字体、配色和组件，生成可供后续开发使用的 DESIGN.md。读取项目需先连接 Google Stitch。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "google-labs-code/stitch-skills",
            ref: "5f0a59a4b58fd4e1eac60b95447bfb8005412902",
        },
        dirs: [{ from: "plugins/stitch-utilities/skills/design-md", to: "design-md" }],
    },
    {
        id: "elevenlabs-audio",
        name: "ElevenLabs 音频制作",
        description: "为旁白配音、生成音效、转写录音和制作多语言配音。语音生成可连接 ElevenLabs 应用，脚本另需 API Key 和 SDK。音频会发往云端并可能计费。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "elevenlabs/skills",
            ref: "0b96c4747da23706eb3dcd1a305f3424417d3c10",
        },
        dirs: [
            { from: "text-to-speech", to: "text-to-speech" },
            { from: "speech-to-text", to: "speech-to-text" },
            { from: "dubbing", to: "dubbing" },
            { from: "sound-effects", to: "sound-effects" },
        ],
    },
    {
        id: "volcengine-mediakit",
        name: "火山引擎 MediaKit",
        description: "处理视频、音频和图片，提取字幕、剪辑片段或检测画质。需安装 mediakit-cli 和共享技能。云端处理会上传素材，需 MEDIAKIT_API_KEY，可能计费。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "volcengine/mediakit-cli",
            ref: "c22061de2d74c6abaed775f88debdb1eceb45c96",
        },
        dirs: [
            { from: "skills/byted-mediakit-shared", to: "byted-mediakit-shared" },
            { from: "skills/byted-mediakit-video", to: "byted-mediakit-video" },
            { from: "skills/byted-mediakit-audio", to: "byted-mediakit-audio" },
            { from: "skills/byted-mediakit-image", to: "byted-mediakit-image" },
            { from: "skills/byted-mediakit-editing", to: "byted-mediakit-editing" },
        ],
    },
    {
        id: "notion-cli",
        name: "Notion CLI",
        description: "通过 Notion 命令行工具查询页面、上传文件和管理 Workers。需另装 ntn 并登录，命令行授权独立于 AIPP 的 Notion 连接。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "makenotion/skills",
            ref: "10e976aa591995fd60c75ef13beba1a8aa827fcc",
        },
        dirs: [{ from: "skills/notion-cli", to: "notion-cli" }],
    },
    {
        id: "box-tools",
        name: "Box 文件管理",
        description: "指导助手配置 Box 连接、查找云端文件和批量整理目录。可连接 Box 应用。使用 CLI 时需单独授权。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "box/skills",
            ref: "d80489934a4cdf9ff8430e37f53dea7d1f621e57",
        },
        dirs: [
            { from: "skills/box-cli", to: "box-cli" },
            { from: "skills/box-mcp", to: "box-mcp" },
        ],
    },
    {
        id: "metabase-learning",
        name: "Metabase 入门课",
        description: "分阶段学习如何查询数据、设计图表和搭建仪表盘。每节课都有练习和小测，使用自己的数据需另接 Metabase。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "metabase/agent-skills",
            ref: "215be67b74480aff0a2b8bd4b08a8a94145b6155",
        },
        dirs: [{ from: "skills/metabase-learning", to: "metabase-learning" }],
    },
    {
        id: "n8n-workflows",
        name: "n8n 工作流",
        description: "设计自动化流程，配置节点、表达式和数据表，定位运行失败的原因。可直接分析工作流文件，操作实例请连接 n8n 应用。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "n8n-io/skills",
            ref: "626f50fdf2934116eea2c5469339e03d2d524e83",
        },
        dirs: [
            { from: "skills/n8n-agents-official", to: "n8n-agents-official" },
            { from: "skills/n8n-ai-nodes-official", to: "n8n-ai-nodes-official" },
            { from: "skills/n8n-binary-and-data-official", to: "n8n-binary-and-data-official" },
            { from: "skills/n8n-code-nodes-official", to: "n8n-code-nodes-official" },
            { from: "skills/n8n-credentials-and-security-official", to: "n8n-credentials-and-security-official" },
            { from: "skills/n8n-data-tables-official", to: "n8n-data-tables-official" },
            { from: "skills/n8n-debugging-official", to: "n8n-debugging-official" },
            { from: "skills/n8n-error-handling-official", to: "n8n-error-handling-official" },
            { from: "skills/n8n-expressions-official", to: "n8n-expressions-official" },
            { from: "skills/n8n-extending-mcp-official", to: "n8n-extending-mcp-official" },
            { from: "skills/n8n-loops-official", to: "n8n-loops-official" },
            { from: "skills/n8n-node-configuration-official", to: "n8n-node-configuration-official" },
            { from: "skills/n8n-subworkflows-official", to: "n8n-subworkflows-official" },
            { from: "skills/n8n-workflow-lifecycle-official", to: "n8n-workflow-lifecycle-official" },
            { from: "skills/using-n8n-skills-official", to: "using-n8n-skills-official" },
        ],
    },
    {
        id: "gh-fix-ci",
        name: "GitHub Actions 排障",
        description: "检查拉取请求中失败的 GitHub Actions 检查项，提取日志并拟定修复方案。需要 Python 和已登录的 GitHub CLI。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "openai/skills",
            ref: "49f948faa9258a0c61caceaf225e179651397431",
        },
        dirs: [{ from: "skills/.curated/gh-fix-ci", to: "gh-fix-ci" }],
    },
    {
        id: "karpathy-guidelines",
        name: "Karpathy 编程指南",
        description: "引导助手在修改代码前明确假设和验收方法，控制改动范围，验证修改结果。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "multica-ai/andrej-karpathy-skills",
            ref: "2c606141936f1eeef17fa3043a72095b4765b9c2",
        },
        dirs: [{ from: "skills/karpathy-guidelines", to: "karpathy-guidelines" }],
    },
    {
        id: "microsoft-docs",
        name: "Microsoft Learn 文档检索",
        description: "指导助手查阅微软官方文档、核对版本和引用来源。可配合 Microsoft Learn 应用使用，也可通过 Node.js 和 npx 调用 Learn CLI。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "MicrosoftDocs/mcp",
            ref: "866ce7dc865ce2097309b0e400c8b83502674d5f",
        },
        dirs: [{ from: "skills/microsoft-docs", to: "microsoft-docs" }],
    },
    {
        id: "mongodb-atlas-design",
        name: "MongoDB 数据建模与查询优化",
        description: "根据访问模式设计集合结构，分析索引和慢查询。可使用脱敏的查询计划和样例数据，在线分析需另行授权数据库访问。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "mongodb/agent-skills",
            ref: "8ac2ad547e92e29c2c4e4ceb692088a214e14967",
        },
        dirs: [
            { from: "skills/mongodb-schema-design", to: "mongodb-schema-design" },
            { from: "skills/mongodb-query-optimizer", to: "mongodb-query-optimizer" },
        ],
    },
    {
        id: "firebase-basics",
        name: "Firebase 应用开发",
        description: "配置 Firebase 项目、用户登录和 Firestore 数据库，检查访问规则与索引。操作线上项目需安装 Firebase CLI 并登录。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "firebase/agent-skills",
            ref: "6bacac67107360520b53232f54c1cd44e373a813",
        },
        dirs: [
            { from: "skills/firebase-basics", to: "firebase-basics" },
            { from: "skills/firebase-auth-basics", to: "firebase-auth-basics" },
            { from: "skills/firebase-firestore", to: "firebase-firestore" },
        ],
    },
    {
        id: "neon-postgres",
        name: "Neon Postgres",
        description: "了解 Neon 服务，规划数据库分支、连接方式和架构变更。可连接 Neon 应用管理云端数据库，CLI 需单独授权。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "neondatabase/agent-skills",
            ref: "e9c49e3135ea4ba3efe1fc6a5272b42997a876c2",
        },
        dirs: [
            { from: "plugins/neon-postgres/skills/neon", to: "neon" },
            { from: "plugins/neon-postgres/skills/neon-postgres", to: "neon-postgres" },
        ],
    },
    {
        id: "postman-api-discovery",
        name: "Postman API 发现",
        description: "查找已有接口定义、负责人和调用方，评估接口改动的影响。检索团队工作区需安装并登录 Postman CLI。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "postmanlabs/postman-plugin",
            ref: "b5e99a6e4d480f04ae07aefdf2515b64c9813770",
        },
        dirs: [{ from: "skills/api-discovery", to: "api-discovery" }],
    },
    {
        id: "azure-diagnostics",
        name: "Azure 故障诊断",
        description: "结合日志和监控指标排查 Azure 应用故障。可先分析已有报错，读取云端资源需另行配置 Azure 工具和权限。",
        version: "2026-12-23",
        source: {
            type: "github",
            repo: "microsoft/azure-skills",
            ref: "0d4ddd407ee765b60b432b58b725ee0a7094e19e",
        },
        dirs: [{ from: "skills/azure-diagnostics", to: "azure-diagnostics" }],
    },
    {
        id: "aipp-skills",
        name: "AIPP Skills",
        description:
            "教会助手更好地使用 AIPP：构建 Artifact、查询与维护 AIPP 数据、开发 AIPP 插件，以及在管家模式下通过 SuperAdmin 管理助手、模型、MCP、Skills 与定时任务。",
        version: "2026-11-26",
        source: {
            type: "github",
            repo: "xieisabug/AIPP-skills",
        },
    },
    {
        id: "vercel-labs-skills-find-skills",
        name: "Vercel Labs find-skills",
        description: "按任务查找可用的技能，了解用途和安装方式。",
        version: "2026-03-10",
        source: {
            type: "github",
            repo: "vercel-labs/skills",
        },
    },
    {
        id: "anthropics-skills",
        name: "Anthropics Skills",
        description: "Anthropic 提供的技能集合，涵盖文档处理、视觉设计、网页测试和技能开发。",
        version: "2026-03-10",
        source: {
            type: "github",
            repo: "anthropics/skills",
        },
    },
    {
        id: "vercel-labs-agent-skills",
        name: "Vercel Labs agent-skills",
        description: "用 Vercel 的开发实践检查 React 性能、组件设计和网页可用性。",
        version: "2026-03-10",
        source: {
            type: "github",
            repo: "vercel-labs/agent-skills",
        },
    },
    {
        id: "remotion-dev-skills",
        name: "Remotion Skills",
        description: "用 React 编写 Remotion 视频，安排动画、音频、字幕和转场。",
        version: "2026-03-10",
        source: {
            type: "github",
            repo: "remotion-dev/skills",
        },
    },
    {
        id: "taste-skill",
        name: "Taste Skill",
        description: "指导助手设计网页的排版、配色、布局和动效，减少重复的模板化样式。",
        version: "2026-03-10",
        source: {
            type: "github",
            repo: "Leonxlnx/taste-skill",
        },
    },
];
