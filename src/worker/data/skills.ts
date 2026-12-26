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

export const skills: Skill[] = [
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
