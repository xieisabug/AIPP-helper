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
