# 扩展托管能力

插件通过配置字段定义游戏绑定与设备期望，在 `ScriptTypeDecl` 中补充资源预下载、配置恢复和执行会话等独立能力。

## 游戏与设备

托管和账号的 `game` 字段分别使用 `GameBinding` 和 `AccountGameBinding`。插件通过字段的引用范围、校验器和界面显隐条件指定可选的游戏及设备。设备使用见[设备句柄](/developer/plugins/script-adapters/implementation.md#设备句柄)。

- 托管的 `game.game_id` 接受游戏 UUID 或 `"-"`；`"-"` 表示未选择。
- 账号另可填写 `"@parent"`，借用托管传下来的同一个句柄。账号填 `"-"` 时不使用托管设备。
- 托管未选择游戏时，账号不能继承；托管清空游戏时只清空继承账号，独立选择的账号保持原状。重新选择游戏后不自动恢复。
- 游戏已选择而设备未选择属于配置不完整；上层不订阅，向下传 `None`，接收层在 `prepare()` 中按业务需要处理。
- 游戏管理功能隐藏时，由具体配置定义显隐；保存转换与多字段联动仍由该配置的校验器、`update()` 和信号处理。隐藏不能代替输入校验。

游戏相关的插件声明只保留 ModAVD 准入：

```python
supports_mod_avd=<是否实际支持 ModAVD>,
```

默认值为 `False`。声明支持前，需要验证插件实际使用的设备和 ADB 能力。

### 模拟器期望

托管和账号的 `game.expect` 是只读虚拟字段，默认返回 `None`。具体配置从自身字段计算期望，不额外持久化一份重复设置。

```python
from auto_mas_core import EmulatorExpect, virtual_field


class <托管配置类>(ScriptEntry):
    @virtual_field("game.expect")
    def _get_game_expect(self) -> EmulatorExpect | None:
        return EmulatorExpect(
            width=<任务要求的宽度>,
            height=<任务要求的高度>,
            dpi=<任务要求的 DPI 或 None>,
        )
```

账号独立选择游戏时，在账号配置中按相同写法提供期望。L2 为 L3 订阅时读取托管期望；L3 为独立账号订阅时读取账号期望。继承只传递已有句柄，不合并账号期望或重新准备设备。配置求值不执行设备操作。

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

## 手动游戏客户端更新

手动检查或更新游戏客户端使用普通 `TaskMode.SCRIPT_CONFIG`。插件通过自己的配置触发器或面板入口提交标准要求树，并在自身任务参数中表达更新操作；L3 在自己的 `build_worker(..., device=None)` 中选择对应配置执行器。

框架按普通配置任务锁定托管及真实账号，向 L3、L4 传入 `None`，不识别更新业务、不增加隐藏执行模式。共享 `default` 不对应真实账号，其配置为 `None`，由托管锁保护。插件确实需要设备时，在实际使用层显式订阅并在该层收尾中释放。

设备插件自己的组件维护接口见[组件检查与版本更新](/developer/plugins/game-adapters/implementation.md#组件检查与版本更新)，与此处的托管脚本任务分别使用。

## 执行会话

托管在主会话运行时沿用通常的任务准备流程。需要在桌面分身等非主会话中执行自动代理时，在 `ScriptTypeDecl` 中声明 `execution_session_check`，并在 `supported_modes` 中包含 `TaskMode.AUTO_PROXY`。

### 检查执行条件

宿主将托管配置和 `ExecutionSessionCheckContext` 传给同步检查函数。插件可以通过 `context.session` 读取目标会话。_以下示例要求托管已选择游戏_，其他专项应按自己的运行条件检查。

```python
from auto_mas_core import ScriptEntry
from auto_mas_core.adapters.script import (
    ExecutionSessionCheckContext,
    ExecutionSessionCheckReason,
)


def check_session(
    script: ScriptEntry, context: ExecutionSessionCheckContext
) -> ExecutionSessionCheckReason | None:
    if script.game.game_id == "-":
        return "unsupported_config"
    return None
```

在 `ScriptTypeDecl` 中填写 `execution_session_check=check_session`。返回 `None` 表示允许执行，`"unsupported_config"` 表示当前配置不支持。需要进行耗时检查时，可以返回一个无参函数，宿主在线程中执行并取得相同形式的结果。

### 声明占用槽位

多个托管共用安装目录并需要区分槽位时，可声明 `execution_session_used_slots`。宿主传入托管配置和本次选中的账号 UID 集合（`frozenset[str]`），由掌握完整配置的主进程计算占用情况，返回 `set[int]`。子执行器只接收所需的槽位编号。

### 准备执行环境

需要预先安装资源时，声明异步函数 `execution_session_prepare(task, script)`。两个参数分别是 `TaskScriptItem` 和 `ScriptEntry`。主进程在持有托管锁时调用，准备失败或取消时不启动子执行器。准备结束后释放安装占用，由子执行器重新取得并核对。资源预下载只负责取得文件。

### 在子执行器中运行

L3 和 L4 在目标会话内调用本地进程接口。需要区分运行位置时，从 `auto_mas_core.execution_session` 导入 `is_worker` 并调用 `is_worker()`。插件无需再为跨会话调用登记动作。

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

新账号需要创建数据或补充配置时，订阅账号集合的运行时 `add` 信号。需要在创建成功后才执行的操作通过 `on_commit()` 登记；后置处理失败仍保留新账号并反馈原因。见[加载与保存](/developer/plugins/script-adapters/implementation.md#加载与保存)。

## 游戏活动

插件使用宿主的游戏活动展示和提醒时，可以提供对应游戏标识。

```python
activity_game=<游戏活动标识或 None>,
```

`activity_game` 默认值为 `None`。该标识对应宿主活动数据中的游戏键，与游戏适配类型键分别声明。
