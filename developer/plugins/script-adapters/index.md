# 托管适配插件

托管适配插件将外部脚本的管理方式接入 AUTO-MAS。宿主负责管理托管、账号和任务，插件提供托管配置、账号展开和脚本执行的具体实现。

接入 MaaFramework 项目时，先看 [MFW 插件架构](./mfw/index.md)，再判断是否需要[开发独立专项](./mfw/develop.md)。

## 术语解释

### 托管专项适配

宿主登记的外部脚本管理能力，简称托管适配，由插件类上的 `script_type_key` 标识。每种托管适配声明自己的托管配置、账号配置和任务实现，同一类型可以创建多个托管。

### 托管

托管涵盖管理一个外部脚本所需的配置信息、配置文件和控制方法，由配置管理、任务执行等部分共同实现。概念定义见[托管 | Script](/developer/core/terminology.md#托管-script)。

### 账号

账号涵盖管理一个外部脚本的子配置所需的配置信息、配置文件和控制方法，由配置管理、任务执行等部分共同实现。概念定义见[账号 | User](/developer/core/terminology.md#账号-user)。

### 托管配置 | ScriptEntry

托管的数据配置基类，其实例保存在 `Config.ScriptConfig` 中，负责保存托管中的结构化配置信息及账号集合。插件继承后扩展所需的配置字段，并将 `users` 收窄为自己的账号配置类型。

### 账号配置 | UserEntry

账号的数据配置基类，承载单个账号在宿主中保存的结构化配置信息，包括账号信息、脚本配置来源、游戏设备绑定、计划表关联和通知选项。其实例属于托管配置的 `users` 集合，是账号在配置模型中的数据对象。

### 计划配置 | PlanEntry

计划表的数据配置基类，承载计划表的名称及插件定义的计划内容。其实例保存在 `Config.PlanConfig` 中，可由多个账号关联。概念定义见[计划表 | Plan](/developer/core/terminology.md#计划表-plan)。

### L3 账号展开任务 | UserExpander

托管任务在任务调度 L3 层的执行对象，负责组织一次托管运行中的账号任务，涵盖托管级检查、共用资源准备、账号派发和托管级收尾。其下属的 L4 分别承担各账号的具体执行。

### L4 账号执行任务 | ModeWorker

账号任务在任务调度 L4 层的执行对象，代表一个账号在指定执行模式下的一次运行，涵盖账号级检查、运行准备、具体执行和收尾。自动代理、配置编辑和配置查看是其对应的三种执行模式。

## 声明托管类型

从 `auto_mas_core.adapters.script` 导入 `ScriptAdapterPlugin` 和 `ScriptTypeDecl`。在插件类上声明类型键和适配实现，并按[导出插件入口](/developer/plugins/fundamentals/develop.md#导出插件入口)将插件类导出为 `PLUGIN`。

```python
from auto_mas_core import TaskMode
from auto_mas_core.adapters.script import ScriptAdapterPlugin, ScriptTypeDecl


class <插件类>(ScriptAdapterPlugin):
    script_type_key = "<托管类型键>"
    decl = ScriptTypeDecl(
        script_type=<托管配置类>,
        user_type=<账号配置类>,
        expander_class=<账号展开任务类>,
        plan_type=<计划配置类或 None>,
        supported_modes=(<支持的 TaskMode 枚举值>,),
    )


PLUGIN = <插件类>
```

- `script_type_key`：用于列出托管类型和创建托管的标识，发布后保持稳定。
- `decl`：宿主登记配置类型和调用托管适配实现的声明。

  - `script_type`：继承 `ScriptEntry` 的具体配置类，写法见[托管配置类](/developer/plugins/script-adapters/implementation.md#托管配置类)。
  - `user_type`：继承 `UserEntry` 的具体配置类，应与 `script_type.users` 的成员类型一致，写法见[账号配置类](/developer/plugins/script-adapters/implementation.md#账号配置类)。
  - `expander_class`：继承 `UserExpander` 的具体任务类，写法见[L3](/developer/plugins/script-adapters/implementation.md#l3-账号展开任务)。
  - `plan_type`：可选，默认值为 `None`。需要该托管类型的计划表时，提供继承 `PlanEntry` 的配置类，写法见[计划配置类](/developer/plugins/script-adapters/implementation.md#计划配置类)。
  - `supported_modes`：非空的执行模式元组。基类默认声明以下三种模式，插件应按已实现的能力选择。

    - `TaskMode.AUTO_PROXY`：自动代理。
    - `TaskMode.SCRIPT_CONFIG`：编辑脚本配置。
    - `TaskMode.SCRIPT_VIEW`：只读查看脚本配置。

  - `supports_game_binding`：可选，声明是否接入宿主游戏管理，见[游戏与设备](/developer/plugins/script-adapters/capabilities.md#游戏与设备)。
  - `supports_account_game_override`：可选，声明是否允许账号覆盖托管的游戏绑定，见[游戏与设备](/developer/plugins/script-adapters/capabilities.md#游戏与设备)。
  - `game_binding_enabled`：可选，根据当前托管配置判断是否启用游戏绑定，见[游戏与设备](/developer/plugins/script-adapters/capabilities.md#游戏与设备)。
  - `game_kinds`：可选，声明支持的游戏类别，见[游戏与设备](/developer/plugins/script-adapters/capabilities.md#游戏与设备)。
  - `game_kind`：可选，根据当前托管配置判断游戏类别，见[游戏与设备](/developer/plugins/script-adapters/capabilities.md#游戏与设备)。
  - `supports_mod_avd`：可选，声明是否支持 ModAVD，见[游戏与设备](/developer/plugins/script-adapters/capabilities.md#游戏与设备)。
  - `expect_builder`：可选，提供模拟器任务期望，见[模拟器期望](/developer/plugins/script-adapters/capabilities.md#模拟器期望)。
  - `prefetch_check`：可选，提供运行所需的文件需求，见[资源预下载](/developer/plugins/script-adapters/capabilities.md#资源预下载)。
  - `restore_pools`：可选，登记配置归档与恢复目标，见[配置恢复](/developer/plugins/script-adapters/capabilities.md#配置恢复)。
  - `maintenance_expander`：可选，提供维护任务的 L3，见[维护任务](/developer/plugins/script-adapters/capabilities.md#维护任务)。
  - `maintenance_default_user_name`：可选，指定托管级维护任务的运行节点名称，见[维护任务](/developer/plugins/script-adapters/capabilities.md#维护任务)。
  - `desktop_session_check`：可选，检查当前配置是否支持桌面分身，见[桌面分身](/developer/plugins/script-adapters/capabilities.md#桌面分身)。
  - `first_account_mode`：可选，指定首次创建账号的方式，见[账号创建](/developer/plugins/script-adapters/capabilities.md#账号创建)。
  - `new_user_defaults`：可选，提供账号初始配置，见[账号创建](/developer/plugins/script-adapters/capabilities.md#账号创建)。
  - `activity_game`：可选，提供游戏活动标识，见[游戏活动](/developer/plugins/script-adapters/capabilities.md#游戏活动)。
