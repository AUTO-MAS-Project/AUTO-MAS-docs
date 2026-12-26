# MFW 插件架构

MFW 让 AUTO-MAS 按 MaaFramework 项目里的 `interface.json` 或 `interface.jsonc` 组织任务、准备运行环境并执行账号队列。通用 MFW 可以直接运行项目。M9A 和 MSS 有各自的托管、账号和任务规则，三者共用项目更新、环境管理与执行服务。

::: info 阅读范围
本节按 [共享包 #10](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/pull/10) · [MFW #30](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/pull/30) · [M9A #25](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/pull/25) · [MSS #24](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-mss/pull/24) 的草稿实现梳理。宿主基线为 [dev 188ed773a](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/plugins/auto_mas_core/pyproject.toml)。文中提到的包、接口和行为用于开发联调。
:::

## 为什么有九个包

三个专项分别依赖同一组六个共享包。只选 M9A 时，这个家族中有 **7 个包**。再加 MSS 只多一个专项包。三个专项都选中时，才需要联验 **9 个包**。宿主提供的 `auto-mas-core` 和其他 Python 依赖另计。

<script setup>
import MfwPackages from '../../../../.vitepress/components/MfwPackages.vue'
</script>

<MfwPackages />

共享仓里既有可直接导入的库，也有宿主负责启停的插件。图中列的是安装关系。要查运行时谁调用谁，见[总体架构](/developer/plugins/script-adapters/mfw/architecture.md)。

## 从问题出发

| 想弄清什么 | 建议从这里读起 |
| --- | --- |
| 为什么装了依赖，调用时仍找不到服务？ | [总体架构](/developer/plugins/script-adapters/mfw/architecture.md) · [专项差异与扩展](/developer/plugins/script-adapters/mfw/flavor.md) |
| 为一个新项目增加专门的账号流程要改哪里？ | [开发 MFW 专项](/developer/plugins/script-adapters/mfw/develop.md) |
| 选择来源目录后，项目实际从哪里运行？ | [导入与载荷视图](/developer/plugins/script-adapters/mfw/import-and-payload.md) · [项目更新](/developer/plugins/script-adapters/mfw/update.md) |
| 为什么两个托管共用项目文件，仍需要各自准备环境？ | [运行环境](/developer/plugins/script-adapters/mfw/runtime-env.md) |
| 账号排队时被删除，后面的账号还能跑吗？ | [运行](/developer/plugins/script-adapters/mfw/run.md) · [设计取舍](/developer/plugins/script-adapters/mfw/tradeoffs.md) |
| 如何追踪面板保存、外壳任务导入和口令处理？ | [前端与交互](/developer/plugins/script-adapters/mfw/frontend.md) · [外壳配置导入与问题包](/developer/plugins/script-adapters/mfw/shell-import-and-issue-report.md) |

## 先分清这些对象

- **项目、托管、账号**。项目声明可以运行的任务。托管选择项目来源、控制器和更新设置。账号保存自己的任务快照，包括顺序、开关和选项。
- **来源、载荷、视图**。来源是用户选中的项目目录。载荷保存可以复用的项目文件。每个托管有自己的运行视图，界面称为“副本”，运行时产生的私有状态留在这里。
- **谱系与组**。谱系表示项目身份。谱系和更新渠道一起决定版本同步范围。托管可以复用同一载荷，仍保留各自的账号和视图。
- **运行池、worker、Agent**。运行池提供执行任务所需的环境。运行器启动独立 worker 连接 MaaFramework。项目还可以提供 Agent，处理自定义识别或动作。
- **项目任务与队列实例**。同一个任务名可在账号队列中出现多次，每个实例有自己的选项和位置。周期设置按任务名管理。
