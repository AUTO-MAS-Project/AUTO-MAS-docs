# 仓库分工与 AI 助手

参与开发时，按改动内容选择相应的仓库。主程序与插件通常分别维护，文档站使用独立仓库。

| 需要修改的内容 | 查阅入口 |
| --- | --- |
| 主程序、宿主 SDK 与插件管理 | [项目结构](/developer/core/project-structure.md) |
| 独立插件的源码、配置和发行包 | [插件开发与调试](/developer/plugins/fundamentals/develop.md) |
| 开发环境、贡献流程与文档 | [开发规范](/developer/getting-start/development-specifications.md#仓库一览) |
| 主仓的 AI 助手工作流程 | [使用 AI 助手](/developer/getting-start/development-specifications.md#使用-ai-助手) |

修改插件契约前，先核对目标 SDK 的公开导出和宿主的实际调用方式。不同版本的契约可能有差异，复现问题时请注明[主程序、SDK 和插件版本](/developer/getting-start/develop.md#版本管理)。
