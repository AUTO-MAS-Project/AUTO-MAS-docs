# 扩展托管能力

插件可以在 `ScriptTypeDecl` 中补充可选声明，使用宿主提供的游戏绑定、资源预下载、配置恢复、维护任务和桌面分身等能力。以下声明均填写在插件类的 `decl = ScriptTypeDecl(...)` 中。

## 原生配置与集合信号

这一节随支持配置集合信号、原生配置触发器和 `ConfigEntry.explicit_group_patch()` 的 AUTO-MAS 及配套适配器发布。

托管和账号配置的 `action.edit_native`、`action.view_native` 对应 `SCRIPT_CONFIG`、`SCRIPT_VIEW`。按字段声明 `UiVisibility` 以控制入口。声明式页面由宿主渲染入口，原生 Vue 整页可复用 `ConfigSourceBlock` 或调用 `panel.startNativeSession()`。调度任务维护会话、锁以及保存或只读关闭流程。

`UserEntry.Info.mode` 使用 `UserConfigMode`。`SCRIPT`、`USER`、`DIRECT` 对应原有序列化值 `脚本`、`用户`、`直控`。

整套托管复制会发送运行时 `add` 事件。`event.add_arguments.source_uid` 指向来源托管，`regenerate_uuids` 为真。用 `event.uid` 定位新托管，并通过 `on_commit()` 在复制提交后建立项目副本。仅复用 MaaFW 项目时，由项目导入入口在文件就绪后补齐目标账号的空队列。[配置集合信号](/developer/core/config.md)

账号读取接口返回已保存的队列。需要联动多个字段或异步准备时，覆写账号配置的 `update()`，用 `explicit_group_patch()` 读取本次提交的字段。准备完成后显式建立事务，在事务内复核当前账号和项目状态，再调用基类的 `update()` 提交。

配套适配器使用原生配置触发器声明操作。先发布配套 wheel，再发布宿主。启动升级在业务配置激活前安装依赖并转换旧档，安装或迁移失败会中止启动并保留配置源。

MaaEnd 和 OKWW 在托管及账号配置中通过 `action.import_native` 导入原生配置。面板从配置提示读取可用性，再调用 `panel.runAction('action', 'import_native')`。处理器用 `@trigger_field("action.import_native")` 注册，持有 `lock_native_import()` 期间按当前配置调用 `native_import_directory()` 确定目标，校验来源和目标后归档并覆盖。

删除专项资源时，使用所属集合的 `register_remove_guard()` 校验并捕获资源，再用 `remove` 信号登记 `on_commit()`。整托管删除由托管集合捕获全部账号资源。系统移除类型后才能解绑。ZzzOd 把恢复历史复制到托管目录以外，并在提交后回收空闲槽。

## 游戏与设备

宿主根据插件声明提供游戏选择和账号覆盖入口，再由游戏会话取得设备订阅。账号未覆盖游戏绑定时，沿用托管配置中指定的游戏实例和设备实例。任务中的使用方式见[游戏会话](/developer/plugins/script-adapters/implementation.md#游戏会话)，订阅机制见[游戏订阅](/developer/plugins/game-adapters/framework.md#游戏订阅)。

```python
supports_game_binding=<是否接入宿主游戏管理>,
supports_account_game_override=<是否允许账号覆盖游戏绑定>,
game_binding_enabled=<动态绑定能力检查函数或 None>,
game_kinds=(<支持的游戏类别字符串>,),
game_kind=<当前游戏类别判断函数或 None>,
supports_mod_avd=<是否支持 ModAVD>,
expect_builder=<模拟器期望构建函数或 None>,
```

- `supports_game_binding`：明确声明是否使用宿主的游戏绑定。设为 `False` 时，由外部脚本自身的公开运行入口处理游戏启动。
- `supports_account_game_override`：默认值为 `True`，决定账号是否可以覆盖托管绑定。
- `game_binding_enabled`：同步函数，接收 `(<托管配置>, <待保存字段补丁>)`，返回是否启用游戏管理。静态声明允许绑定时，宿主进一步调用该函数判断当前配置。
- `game_kinds`：默认值为空元组。指定时使用以下类别。
  - `"client"`：本地游戏客户端。
  - `"emulator"`：安卓模拟器。
- `game_kind`：同步函数，接收 `(<托管配置>, <待保存字段补丁>)`，返回当前配置对应的类别字符串或 `None`。返回 `None` 时沿用 `game_kinds`。宿主用该结果提示所选游戏与配置的匹配情况。
- `supports_mod_avd`：默认值为 `False`，需要按插件实际验证的设备能力声明。
- `expect_builder`：同步函数，宿主传入当前托管配置，返回 `EmulatorExpect` 或 `None`，供设备订阅准备阶段使用。

### 模拟器期望

插件根据脚本的截图识别或运行要求构建模拟器期望。宿主将期望交给游戏会话，设备控制器在准备和退订时处理设置，规则见[设置管理](/developer/plugins/game-adapters/framework.md#设置管理)。

```python
from auto_mas_core.adapters.game import EmulatorExpect


def <模拟器期望构建函数>(config: <托管配置类>) -> EmulatorExpect | None:
    return EmulatorExpect(
        width=<任务要求的宽度>,
        height=<任务要求的高度>,
        dpi=<任务要求的 DPI 或 None>,
    )
```

其他期望字段见[模拟器任务期望](/developer/plugins/game-adapters/implementation.md#模拟器任务期望)。

## 资源预下载

插件通过 `prefetch_check` 返回本次托管运行需要的文件。宿主统一提交下载需求，并在取得托管配置锁后重新确认需求、等待资源就绪，再派发托管任务。

```python
prefetch_check=<异步资源检查函数或 None>,
```

```python
from auto_mas_core import DownloadRequest


async def <异步资源检查函数>(
    config: <托管配置类>,
) -> list[DownloadRequest]:
    return [
        DownloadRequest(
            url="<下载地址>",
            key=<自定义资源键或 None>,
            rid=<资源版本标识或 None>,
            content_hash=<内容哈希或 None>,
            downloader=<下载器名称或 None>,
        ),
    ]
```

- `key=`：资源查找键，省略时使用下载地址。
- `rid=`、`content_hash=`：确定缓存内容是否仍可复用。宿主优先使用 `rid`，其次使用内容哈希，均未提供时使用空身份。
- `downloader=`：省略时由下载服务选择，也可以填写以下值。
  - `"builtin"`：内置下载器。
  - `"fluxdown"`：FluxDown 下载器。

没有文件需求时返回空列表。下载就绪后的资源路径映射由宿主写入托管运行节点的 `info.params["prefetch_paths"]`，L3 可通过 `self.context.params` 读取本次映射，再按需传给 L4。

## 配置恢复

插件通过 `restore_pools` 登记需要归档和恢复的目标。宿主提供备份列表、创建备份、预览和恢复入口，插件提供实际文件位置与恢复行为。

```python
from auto_mas_core import ConfigRestorePool


<恢复目标声明> = ConfigRestorePool(
    key="<目标键>",
    kind=<目标类别>,
    files=<异步文件收集函数>,
    backup_root=<异步备份目录函数>,
    restore=<异步恢复函数或 None>,
    editor_scope=<编辑器作用域或 None>,
    editor_events=(<归档时机>,),
)
```

```python
restore_pools=(<恢复目标声明>,),
```

- `kind=`：用于区分目标类别。
  - `"user"`：宿主管理的账号配置。
  - `"script"`：外部脚本原生配置。
- `files=`：异步函数，接收 `RestoreContext`，返回以归档内相对路径为键、`Path`、文本字符串或字节为值的映射。返回空映射或 `None` 时，本次没有可归档内容。
- `backup_root=`：异步函数，接收 `RestoreContext`，返回备份根目录 `Path` 或 `None`，目录中不包含具体时间戳。返回 `None` 时，当前没有可用备份目录。
- `restore=`：异步函数，接收 `(<恢复上下文>, <备份时间戳字符串>)`。插件负责实际恢复、配置字段回填及恢复前需要的备份，未声明时该目标不提供恢复。
- `editor_scope=`：选择在哪一级公共配置编辑器中展示该目标。
  - `"user"`：账号编辑器。
  - `"script"`：托管编辑器。
  - `None`：不通过公共编辑器接入。
- `editor_events=`：公共编辑器自动归档的时机，默认值为 `("enter", "save")`。
  - `"enter"`：进入编辑器。
  - `"save"`：保存配置。
  - `"leave"`：离开编辑器。

### 恢复上下文

宿主调用恢复回调时传入 `RestoreContext`，插件通过该对象取得目标配置及身份：

- `config`：宿主配置管理入口。
- `script_config`：当前托管配置。
- `script_id`：托管 UID 字符串。
- `user_id`：账号 UID 字符串，托管级目标可以为 `None`。
- `force`：本次是否请求强制恢复，由具体恢复实现决定如何处理。

### 自定义备份行为

基类根据 `files` 和 `backup_root` 提供备份列表、归档、备份文件读取和文件预览。需要自定义预览或其他归档规则时，可以继续填写以下回调，显式回调优先于自动派生的行为：

- `list_backups`：异步函数，接收恢复上下文，返回按时间倒序排列的备份时间戳列表。
- `snapshot`：异步函数，接收恢复上下文，完成归档并返回 `{"created": <是否新建>, "time": "<备份时间戳>"}`。
- `preview`：异步函数，接收恢复上下文和备份时间戳，返回预览内容字典。
- `read_file`：异步函数，接收恢复上下文、备份时间戳和归档内相对路径，返回 `{"path": "<相对路径>", "size": <大小>, "content": "<文本内容>"}`。

### 配置来源

账号配置恢复目标需要记录配置来源时，可以补充以下字段：

```python
mas_base=<配置来源规则或 None>,
current_base=<异步来源读取函数或 None>,
set_base=<异步来源设置函数或 None>,
```

- `mas_base=`：仅用于 `kind="user"` 的恢复目标。
  - `"tri_state"`：备份记录当前来源，跨来源恢复时先切换来源，再执行插件的恢复回调。
  - `"user_only"`：按账号目录保存，备份标记为独立来源。
  - `"sidecar_only"`：归档配置字段，来源用于展示，恢复时不据此切换目录。
  - `None`：不启用来源增强。
- `current_base=`：异步函数，接收恢复上下文，返回当前来源字符串或 `None`。插件配置字段与基类默认读取位置不同时需要提供。
- `set_base=`：异步函数，接收恢复上下文和目标来源字符串。`tri_state` 需要跨来源恢复时必须提供。

## 维护任务

需要在配置锁保护下执行更新、修复或其他托管维护时，通过 `maintenance_expander` 提供专用 L3。宿主沿用调度任务的资源占用、取消和收尾流程。

```python
maintenance_expander=<维护账号展开任务类或 None>,
maintenance_default_user_name=<托管级维护节点名称或 None>,
```

- `maintenance_expander`：继承 `UserExpander` 的具体实现，写法与[L3](/developer/plugins/script-adapters/implementation.md#l3-账号展开任务)一致。
- `maintenance_default_user_name`：提供名称时，维护任务使用托管级 `default` 节点，无需存在真实账号；未提供时按账号范围维护。

维护 L3 同样需要构建 L4，并处理检查、准备与恢复。托管级维护的账号配置为 `None`，宿主不会为该分支选择账号覆盖的游戏会话。

## 桌面分身

插件通过 `desktop_session_check` 判断当前配置能否在桌面分身中执行。宿主从全局桌面分身设置取得运行目标，插件提供能力检查和需要在分身内执行的动作。

```python
desktop_session_check=<同步桌面分身检查函数或 None>,
```

```python
from auto_mas_core.adapters.script import DesktopSessionCheckReason


def <同步桌面分身检查函数>(
    config: <托管配置类>, elevated: bool
) -> DesktopSessionCheckReason | None:
    <检查当前托管配置及所需权限>
    return <不支持原因或 None>
```

- `elevated`：宿主当前是否已提权。
- `<不支持原因或 None>`：选择以下返回值。
  - `None`：当前配置支持桌面分身。
  - `"admin_required"`：需要管理员权限。
  - `"unsupported_config"`：当前配置不支持。

检查需要读取资源时，可以返回一个无参数的同步函数，由宿主的详情和预览流程在工作线程中执行。该函数同样返回上述原因或 `None`。

### 分身内动作

插件通过 SDK 取得当前桌面目标，再将需要操作分身窗口的动作交给分身执行。Python 任务编排继续留在主会话中。

```python
from auto_mas_core.adapters.script import (
    current_desktop_target,
    in_desktop_session,
    request_desktop_action,
)


if in_desktop_session():
    desktop = current_desktop_target()
    <退出码>, <动作结果> = await request_desktop_action(
        desktop,
        "<动作名称>",
        <动作参数字典>,
    )
```

- `<动作名称>`：宿主提供的动作，或插件在自身 `desktop_actions` 模块中实现的动作。
- `<动作参数字典>`：字符串键映射到字符串、布尔值、浮点数或 `None` 的字典，按对应动作约定填写。

托管任务启动的进程需要沿用宿主的进程归属和停止确认，使取消与收尾能够等待实际进程结束。

## 账号创建

插件可以在公共建号入口提供初始配置，并决定首次创建账号时是否进入向导。

```python
first_account_mode=<首次创建方式>,
new_user_defaults=<账号初始值构建函数或 None>,
```

- `first_account_mode`：默认值为 `"direct"`。
  - `"direct"`：使用公共账号创建入口。
  - `"wizard"`：通过插件提供的首次账号向导创建。
- `new_user_defaults`：无参数同步函数，返回账号初始配置字典，宿主在公共创建入口使用。已有账号仍按配置类读取。

新账号提交后需要创建数据或补充配置时，使用[账号配置操作](/developer/plugins/script-adapters/implementation.md#账号配置操作)中的 `on_user_added()`。

**即将移除**：`on_user_added()` 已列入清理计划，后续将改为订阅账号集合的 `add` 信号，需要在创建成功后执行的操作通过 `on_commit()` 登记。

## 游戏活动

插件使用宿主的游戏活动展示和提醒时，可以提供对应游戏标识。

```python
activity_game=<游戏活动标识或 None>,
```

`activity_game` 默认值为 `None`。该标识对应宿主活动数据中的游戏键，与游戏适配类型键分别声明。
