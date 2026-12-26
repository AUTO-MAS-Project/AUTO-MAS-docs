import { defineConfig, type DefaultTheme } from "vitepress";
import { enThemeConfig } from "./config/en";
import { sharedThemeConfig } from "./config/shared";
import { zhThemeConfig } from "./config/zh";

function developerSidebar(locale: "zh" | "en"): DefaultTheme.SidebarItem[] {
    const prefix = locale === "en" ? "/en" : "";
    const text = (zh: string, en: string) => locale === "en" ? en : zh;
    const page = (zh: string, en: string, path: string): DefaultTheme.SidebarItem => ({
        text: text(zh, en),
        link: prefix + path,
    });

    return [
        page("导读", "Developer Guide", "/developer/"),
        {
            text: text("开发起步", "Getting Started"),
            items: [
                page("环境配置", "Environment Setup", "/developer/getting-start/environment"),
                page("开发规范", "Development Standards", "/developer/getting-start/development-specifications"),
                ...(locale === "zh" ? [page("开发与调试", "", "/developer/getting-start/develop")] : []),
                page("测试与验证", "Testing and Verification", "/developer/getting-start/testing"),
                page("构建与发布", "Build and Release", "/developer/getting-start/build-and-publish"),
            ],
        },
        {
            text: text("主程序开发", "Core Application Development"),
            items: [
                page("项目结构", "Project Structure", "/developer/core/project-structure"),
                page("术语解释", "Terminology", "/developer/core/terminology"),
                ...(locale === "zh" ? [
                    page("启动与更新", "", "/developer/core/startup"),
                    page("插件环境管理", "", "/developer/core/plugin-environment"),
                ] : []),
                page("配置框架", "Configuration Framework", "/developer/core/config"),
                page("前端开发", "Frontend Development", "/developer/core/api"),
                page("任务调度", "Task Scheduling", "/developer/core/scheduling"),
                page("通知系统", "Notification System", "/developer/core/notification"),
            ],
        },
        {
            text: text("插件开发", "Plugin Development"),
            items: [
                {
                    ...page("插件基础", "Plugin Fundamentals", "/developer/plugins/fundamentals/"),
                    collapsed: true,
                    items: [
                        page("开发与调试", "Development and Debugging", "/developer/plugins/fundamentals/develop"),
                        page("插件生命周期", "Plugin Lifecycle", "/developer/plugins/fundamentals/runtime"),
                        page("声明插件能力", "Declare Plugin Capabilities", "/developer/plugins/fundamentals/service"),
                        page("登记专项适配", "Register Adapter Types", "/developer/plugins/fundamentals/register-adapters"),
                        page("调用宿主能力", "Use Host Capabilities", "/developer/plugins/fundamentals/host-capabilities"),
                        ...(locale === "zh" ? [
                            page("开发插件界面", "", "/developer/plugins/fundamentals/frontend"),
                            page("合规检查", "", "/developer/plugins/fundamentals/compliance"),
                        ] : []),
                        page("打包与发布", "Packaging and Publishing", "/developer/plugins/fundamentals/publish"),
                    ],
                },
                ...(locale === "zh" ? [page("工具插件", "", "/developer/plugins/tool-plugins/")] : []),
                {
                    ...page("游戏适配插件", "Game Adapter Plugins", "/developer/plugins/game-adapters"),
                    ...(locale === "zh" && {
                        collapsed: true,
                        items: [
                            page("游戏管理框架", "Game Management Framework", "/developer/plugins/game-adapters/framework"),
                            page("实现游戏适配", "Implement Game Adapters", "/developer/plugins/game-adapters/implementation"),
                        ],
                    }),
                },
                {
                    ...page("托管适配插件", "Script Adapters", "/developer/plugins/script-adapters/"),
                    collapsed: true,
                    items: [
                        ...(locale === "zh"
                            ? [
                                page("实现托管任务", "", "/developer/plugins/script-adapters/implementation"),
                                page("扩展托管能力", "", "/developer/plugins/script-adapters/capabilities"),
                            ]
                            : [
                                page("独立脚本插件", "Standalone Script Plugins", "/developer/plugins/script-adapters/standalone"),
                                page("主程序内置专项", "Built-in Script Adapters", "/developer/plugins/script-adapters/#built-in-script-adapters"),
                                page("专项配置语义", "Script Configuration Semantics", "/developer/plugins/script-adapters/config-semantics"),
                            ]),
                        {
                            ...page("MFW 插件架构", "MFW Plugin Architecture", "/developer/plugins/script-adapters/mfw/"),
                            collapsed: true,
                            items: [
                                page("总体架构", "Architecture", "/developer/plugins/script-adapters/mfw/architecture"),
                                page("开发 MFW 专项", "Developing an MFW Adapter", "/developer/plugins/script-adapters/mfw/develop"),
                                page("专项差异与扩展", "Adapter Differences and Extensions", "/developer/plugins/script-adapters/mfw/flavor"),
                                page("导入与载荷视图", "Import and Payload", "/developer/plugins/script-adapters/mfw/import-and-payload"),
                                page("运行", "Execution", "/developer/plugins/script-adapters/mfw/run"),
                                page("运行环境", "Runtime Environment", "/developer/plugins/script-adapters/mfw/runtime-env"),
                                page("项目更新", "Project Updates", "/developer/plugins/script-adapters/mfw/update"),
                                page("前端与交互", "Frontend and Interaction", "/developer/plugins/script-adapters/mfw/frontend"),
                                page("外壳配置导入与问题包", "Shell Import and Issue Reports", "/developer/plugins/script-adapters/mfw/shell-import-and-issue-report"),
                                page("设计取舍", "Design Trade-offs", "/developer/plugins/script-adapters/mfw/tradeoffs"),
                            ],
                        },
                    ],
                },
            ],
        },
    ];
}

// https://vitepress.dev/reference/site-config
export default defineConfig({
    base: "/",
    lang: "zh-CN",
    title: "AUTO-MAS",
    head: [
        // 添加图标
        ["link", { rel: "icon", href: "/icons/AUTO-MAS.ico" }],
    ],
    description: "AUTO-MAS",
    srcExclude: ["README.md", "public/**"],
    rewrites: {
        // 中文首页迁入目录后，沿用旧地址以匹配尚未迁移的英文首页。
        "developer/plugins/game-adapters/index.md": "developer/plugins/game-adapters.md",
    },
    vite: {
        ssr: {
            noExternal: ["@theojs/lumen", "dayjs"],
        },
    },
    themeConfig: sharedThemeConfig,
    locales: {
        root: {
            label: "简体中文",
            lang: "zh-CN",
            link: "/",
            themeConfig: {
                ...zhThemeConfig,
                sidebar: {
                    ...zhThemeConfig.sidebar,
                    "/developer/": developerSidebar("zh"),
                },
            },
        },
        en: {
            label: "English",
            lang: "en-US",
            link: "/en/",
            title: "AUTO-MAS",
            description: "AUTO-MAS documentation",
            themeConfig: {
                ...enThemeConfig,
                sidebar: {
                    ...enThemeConfig.sidebar,
                    "/en/developer/": developerSidebar("en"),
                },
            },
        },
    },
});
