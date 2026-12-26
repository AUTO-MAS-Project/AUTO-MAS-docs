# 实现托管任务

宿主通过 L3 账号展开任务和 L4 账号执行任务调用托管任务，后文分别简称 L3 和 L4。插件分别在托管级、账号级提供检查、准备、执行和收尾行为，各层职责见[任务执行流程](/developer/core/scheduling.md#任务执行流程)。

## 任务基类 | TaskBase

`TaskBase` 定义于 `app/task/lifecycle.py`，为 L2、L3 和 L4 提供共用的执行、异常处理和收尾机制。L3 `UserExpander` 和 L4 `ModeWorker` 都继承该基类，插件通过它们接入任务执行。

### 任务定义

任务基类依次执行主流程和收尾。主流程或收尾发生未捕获的普通异常时，框架都会执行异常处理。主流程正常结束、触发并完成异常处理或被取消时，框架都会执行本次收尾。异常处理会将该异常记录到 `self.error` 并调用 `on_crash()`。收尾触发并完成异常处理后，任务直接结束，不会重试或自动补执行。

```python
class <任务类>(TaskBase):
    def __init__(self, <任务参数>) -> None:
        super().__init__()
        <建立本次任务需要的状态>

    async def main_task(self) -> None:
        <准备并执行任务>

    async def final_task(self) -> None:
        <根据已取得的资源恢复配置并完成清理>

    async def on_crash(self, exc: BaseException) -> None:
        try:
            <补充当前任务的异常处理>
        finally:
            await super().on_crash(exc)
```

- `main_task()`：任务主流程，`TaskBase` 仅声明抽象方法，需要子类实现。L3 和 L4 已有基类实现，插件通常通过后文的 `check()`、`prepare()`、`main_logic()` 等方法提供具体行为。
- `final_task()`：任务收尾，主流程可能在任意时刻退出，收尾需要根据已取得的资源执行清理，且不能执行任何业务逻辑。`TaskBase` 仅提供空钩子。L3 和 L4 已有基类实现，负责调用 `finish()`、提交配置及完成对应层的状态处理。插件通常通过 `finish()` 补充恢复、保存和资源释放。
- `on_crash()`：处理主流程或收尾中未捕获的普通异常。已有基类实现，可以扩展能力，`TaskBase` 默认记录异常日志，异常处理自身应避免抛出未捕获异常。L3 和 L4 还会更新对应运行节点，扩展时需要保留父类处理。

### 后台启动 | start

启动任务，任务在后台异步运行，调用方可以继续执行后续操作，无需等待任务完成，仅顶层任务可用。可以直接使用，无需自行实现。托管适配插件的 L3 和 L4 由宿主派发，通常不需要自行调用。

```python
<顶层任务实例>.start()
```

### 前台执行 | run

运行任务，任务在前台异步运行，调用方通过 `await` 同步等待任务结束，再执行后续操作。可以直接使用，无需自行实现。

```python
await <任务实例>.run()
```

### 执行子任务 | spawn

需要在当前任务中执行下一级任务时，使用 `spawn()`。各级任务通过直接等待保持执行关系，不为每一级单独启动后台任务，父任务在子任务的主流程和收尾全部结束后继续执行。可以直接使用，无需自行实现。

```python
await self.spawn(<子任务实例>)
```

### 停止任务 | stop

`stop()` 请求取消顶层任务，并等待本次任务完整收尾后返回，仅通过 `start()` 启动的任务可用。可以直接使用，无需自行实现。

1. **请求取消**：框架向顶层任务发送取消，取消沿当前等待链传递到正在执行的下级主流程。
2. **逐级收尾**：框架先等待内层任务收尾，再依次执行外层任务收尾。必要收尾受到取消保护，重复停止无法中止收尾任务。
3. **结束等待**：顶层任务完成收尾和结束通知后，停止方法返回。通过 `spawn()` 执行的子任务随父任务取消，不能通过单独调用其 `stop()` 中止执行。

```python
await <顶层任务实例>.stop()
```

### 等待完成 | accomplish

只需等待任务自然结束时，可以等待基类提供的完成事件。

```python
await <任务实例>.accomplish.wait()
```

## L3 账号展开任务

L3 继承 `UserExpander[<托管配置类>]`，负责本次托管的准备与 L4 构造。宿主传入托管运行节点和已锁托管配置，基类负责账号配置锁、逐账号派发和等待下层收尾。

```python
from auto_mas_core import TaskMode
from auto_mas_core.adapters.script import UserExpander


class <账号展开任务类>(UserExpander[<托管配置类>]):
    def build_worker(self, user, config):
        workers = {
            TaskMode.AUTO_PROXY: <自动代理账号执行任务类>,
            TaskMode.SCRIPT_CONFIG: <配置编辑账号执行任务类>,
            TaskMode.SCRIPT_VIEW: <配置查看账号执行任务类>,
        }
        return workers[self.task_info.mode](
            expander=self,
            user=user,
            config=config,
        )
```

- `build_worker()`：基类仅提供空钩子，需要自行实现。仅填写 `decl.supported_modes` 中实际支持的 L4，返回实例必须绑定本次传入的 L3、运行节点和配置。
- `config`：L3 已取得锁的账号配置。托管级共享会话使用 `default` 节点，传入值为 `None`。

### 基类属性

L3 基类提供以下属性，可以直接使用，无需自行实现：

- `script_config`：当前已锁托管配置。
- `script_info`：当前托管运行节点。
- `task_info`：本次任务根节点。
- `context.params`：当前托管运行节点携带的任务参数。
- `game_session`：宿主提供的游戏会话，使用方法见[游戏会话](#游戏会话)。

需要扩展构造方法时，保留父类初始化：

```python
def __init__(self, script, config) -> None:
    super().__init__(script=script, config=config)
    <建立本次托管运行需要的状态>
```

### 托管检查 | check

基类在[L3 准备托管并派发账号](/developer/core/scheduling.md#l3-准备托管并派发账号)的“检查并准备托管”步骤首先调用此方法。已有基类实现，可以扩展能力，默认返回 `None`。

```python
from auto_mas_core.adapters.script import ScriptSkip


async def check(self) -> str | ScriptSkip | None:
    <检查当前托管配置和外部运行条件>
    return <检查结果>
```

- `<检查结果>`：选择以下返回值。
  - `None`：检查通过，继续准备。
  - 原因字符串：本次托管检查失败，基类按异常处理。
  - `ScriptSkip("<跳过原因>")`：本次托管正常跳过，尚未开始的账号记录为跳过。

### 托管准备与收尾

基类在托管准备和完整收尾时分别调用以下方法。基类仅提供空钩子，需要此能力时自行实现。

```python
async def <阶段方法名>(self) -> None:
    <完成当前阶段需要的托管适配操作>
    <提交本协程产生的配置修改>
```

- `<阶段方法名>`：按阶段分别实现。
  - `prepare`：托管检查通过后、账号派发之前调用，准备共用配置和运行资源。
  - `finish`：本次托管收尾时调用，恢复托管级临时修改、保存结果并释放共用资源。进入托管检查后即可能调用，需要处理准备尚未完成的情况。

### 延后选择设备

L2 通常在执行 L3 前，根据托管配置的 `game.game_id` 和 `game.device_id` 订阅游戏实例及设备实例。插件需要先确认存在可运行账号，再占用游戏设备时，可以将 `defer_game_session` 设为 `True`，由 L3 主动调用 `select_game_session()` 完成选择。

```python
class <账号展开任务类>(UserExpander[<托管配置类>]):
    defer_game_session = True

    async def prepare(self) -> None:
        <确认本次需要执行的账号和共用配置>
        await self.select_game_session()
```

- `defer_game_session`：基类默认值为 `False`；设为 `True` 时，L2 只传入游戏会话，延后订阅托管配置中指定的游戏实例和设备实例。
- `select_game_session()`：可以直接使用，无需自行实现。根据托管配置完成游戏和设备订阅，设备占用等待和订阅失败会在该调用位置发生。

### 账号派发

基类默认按运行清单逐个处理账号。已有基类实现，可以扩展能力，普通逐账号执行可以直接继承。

```python
async def dispatch_users(self, users: tuple[<账号运行节点类型>, ...]) -> None:
    <根据托管需求划分账号批次>
    await super().dispatch_users(<需要逐个执行的账号运行节点元组>)
```

需要在同一轮同时使用多个账号配置时，可以使用基类提供的 `lock_user_group()`。该方法取得一组真实账号配置锁，过滤已删除、已替换或不满足运行条件的账号，并在退出时释放。

```python
async with self.lock_user_group(<不同账号的运行节点元组>) as locked:
    <使用 locked 中的运行节点与已锁配置执行本批任务>
```

- `locked`：由 `(<账号运行节点>, <已锁账号配置>)` 组成的元组。
- **执行范围**：分组中需要使用不同的真实账号，`default` 共享节点不能参与。插件自定义成组执行时，需要在锁作用域内完成任务及相应收尾。

### 取消与收尾

[开发预览](/developer/plugins/script-adapters/capabilities.md#原生配置与集合信号)中的 L3 不再依赖 `on_stop_requested()` 提前通知。将仅在正常完成后执行的更新、环境确认放在可取消的主流程。需要等待外部作业退出时，由操作本身发出停止请求，确认作业结束后再关闭句柄。MaaFW 系列可为 `ServiceOperation` 选择 `CANCEL_WAIT_DONE`。

必须完成的保存、恢复和资源释放放在 `finish()` 中，由基类受取消保护的 `final_task()` 调用。重复停止会等待同一次收尾完成。确需覆写 `final_task()` 时，保留[基类收尾逻辑](#异常与取消)。

## L4 账号执行任务

L4 负责单个账号或共享配置会话。根据 `decl.supported_modes` 继承对应基类，实现 `main_logic()`。

```python
from auto_mas_core.adapters.script import (
    AutoProxyWorker,
    ScriptConfigWorker,
    ScriptViewWorker,
)


class <账号执行任务类>(<账号执行任务基类>):
    async def main_logic(self) -> None:
        <通过上游公开入口完成本次操作>
        <根据实际执行结果更新当前账号运行节点>
        <提交本协程产生的配置修改>
```

- `<账号执行任务基类>`：按声明的模式选择。
  - `AutoProxyWorker`：自动代理，负责调用脚本并读取其公开结果。
  - `ScriptConfigWorker`：打开原生配置编辑会话，并处理会话结束后的回写和恢复。
  - `ScriptViewWorker`：提供配置只读查看，并完成相应资源清理。
- `main_logic()`：基类仅提供空钩子，需要自行实现，对应[L4 执行单个账号的模式任务](/developer/core/scheduling.md#l4-执行单个账号的模式任务)的“执行本次操作”。

### 基类属性

L4 基类保存以下属性，可以直接使用，无需自行实现：

- `expander`：创建本 L4 的 L3。
- `user_config`：本次已锁账号配置，共享会话时为 `None`。
- `user_info`：当前账号运行节点。
- `script_info`：当前托管运行节点。
- `task_info`：本次任务根节点。
- `context.params`：当前账号运行节点携带的参数。

需要扩展构造方法时，保留父类初始化：

```python
def __init__(self, expander, user, config) -> None:
    super().__init__(expander=expander, user=user, config=config)
    <建立本次账号执行需要的状态>
```

### 账号检查 | check

基类在[L4 执行单个账号的模式任务](/developer/core/scheduling.md#l4-执行单个账号的模式任务)的账号检查阶段调用此方法。已有基类实现，可以扩展能力，默认返回 `None`。

```python
async def check(self) -> str | None:
    <检查本次账号配置和运行条件>
    return <失败原因字符串或 None>
```

返回 `None` 时继续执行，返回非空原因字符串时，基类按检查失败处理。

### 账号准备与收尾

基类在账号检查通过后和账号收尾时分别调用以下方法。基类仅提供空钩子，需要此能力时自行实现。

```python
async def <阶段方法名>(self) -> None:
    <完成当前阶段需要的托管适配操作>
    <提交本协程产生的配置修改>
```

- `<阶段方法名>`：按阶段分别实现。
  - `prepare`：账号检查通过后调用，为本次脚本运行或配置会话准备数据和资源。
  - `finish`：账号执行收尾时调用，结束关联进程，恢复临时配置并释放资源。进入账号检查后即可能调用，需要处理准备尚未完成的情况。

## 游戏会话

`GameSession` 负责管理一次托管运行中的游戏和设备订阅。调用方通过会话取得订阅，使用会话保存的控制器、设备标识和票据执行操作，结束后再由会话统一退订。[游戏订阅](/developer/plugins/game-adapters/framework.md#游戏订阅)的准备、等待和恢复由宿主与设备控制器执行。

游戏会话由宿主创建，以下示例中的 `<游戏会话>` 均表示已有的会话实例。主动管理订阅时，按照[主动订阅与回收](#主动订阅与回收)组织调用；使用任务框架预先订阅的会话时，见[使用预订阅会话](#使用预订阅会话)。

### 会话上下文

#### 托管运行节点 | script

会话通过此属性访问本次托管的运行节点，记录订阅等待、运行状态和回收失败等信息。可以直接使用，无需自行实现。

```python
<托管运行节点> = <游戏会话>.script
```

#### 托管配置 | config

会话通过此属性读取托管级游戏和设备绑定，作为未指定账号覆盖时的订阅目标。宿主创建会话时传入本次已锁托管配置。可以直接使用，无需自行实现。

```python
<托管配置> = <游戏会话>.config
```

#### 模拟器任务期望 | expect

会话订阅模拟器设备时，将此属性交给控制器准备设备环境。默认值为 `None`，表示没有额外任务期望。可以直接使用，无需自行实现。

```python
<游戏会话>.expect = <模拟器任务期望或 None>
```

需要调整期望时，在订阅设备之前赋值，已经取得的订阅不会因该属性赋值而重新准备。任务框架根据插件的 `expect_builder` 声明自动填写此属性，声明方式见[模拟器期望](/developer/plugins/script-adapters/capabilities.md#模拟器期望)。

### 游戏与设备订阅

#### 订阅游戏与设备 | select

调用方通过此方法按配置取得游戏和设备订阅，实现[订阅流程](/developer/plugins/game-adapters/framework.md#订阅流程)中的游戏订阅、设备等待和设备环境准备。可以直接使用，无需自行实现。

```python
await <游戏会话>.select(owner=<账号配置或 None>)
```

- `owner=`：指定本次订阅是否使用账号覆盖，默认值为 `None`。
  - `None`：使用会话 `config` 中的托管级游戏和设备绑定。
  - `<账号配置>`：插件允许账号覆盖，且账号配置指定了游戏时，使用该账号的游戏和设备绑定；否则沿用托管级绑定。

会话先判断绑定是否可用，再取得游戏控制器及订阅票据，刷新设备列表，并订阅指定设备。目标与当前订阅一致时复用，目标变化时先回收原订阅。设备被其他任务占用时，会话等待设备空闲，等待可以取消；其他订阅错误向调用方抛出。

没有选择游戏或当前不支持游戏绑定时，会话回收已有订阅并返回。本地游戏未指定设备时，仅在存在唯一可用设备的情况下自动选定。订阅失败或被取消时，可能已经取得部分资源，负责管理会话的调用方仍需执行回收。

#### 游戏控制器 | control

订阅游戏成功后，通过此属性取得对应的设备控制器，再调用它提供的设备操作方法。可以直接使用，无需自行实现。

```python
<设备控制器或 None> = <游戏会话>.control
```

尚未取得游戏订阅或已经回收时为 `None`。控制器的具体能力由游戏适配插件实现，通用方法见[设备操作](/developer/plugins/game-adapters/implementation.md#设备操作)，模拟器扩展见[模拟器控制器类](/developer/plugins/game-adapters/implementation.md#模拟器控制器类)。

#### 游戏与设备标识 | game_uid、device_uid

调用方通过以下属性确认当前订阅的游戏和设备。可以直接使用，无需自行实现。

```python
<游戏实例 UID 或 None> = <游戏会话>.game_uid
<设备实例 UID 或 None> = <游戏会话>.device_uid
```

尚未取得对应订阅或已经回收时为 `None`。调用设备操作时使用 `device_uid`；只取得游戏订阅而未订阅具体设备时，不能据此执行设备操作。标识随会话切换更新，应在执行操作时读取当前值。

#### 订阅票据 | ticket

会话通过此属性提供当前游戏订阅的操作资格，调用需要票据的控制器方法时传入。可以直接使用，无需自行实现。

```python
<游戏订阅票据或 None> = <游戏会话>.ticket
```

票据由会话在订阅时取得，退订时归还并清空；尚未订阅或已经回收时为 `None`。设备标识、控制器和票据必须来自当前同一次订阅。

#### 选择状态 | selected

通过此属性判断会话是否已经调用过 `select()`，可以直接使用，无需自行实现。

```python
<是否已调用过选择方法> = <游戏会话>.selected
```

初始值为 `False`，进入 `select()` 后设为 `True`，回收订阅后也不会重置。未选择游戏或订阅失败时也可能为 `True`，判断能否操作设备时仍需查看控制器、设备标识和票据。

### 模拟器操作入口 | emulator

当前订阅的是模拟器设备时，通过此属性取得绑定了设备标识和票据的模拟器操作入口。可以直接使用，无需自行实现，该入口借用现有订阅，不会另外订阅设备。

```python
<模拟器操作入口或 None> = <游戏会话>.emulator
```

当前控制器不是模拟器，或尚未订阅具体设备时为 `None`。直接调用模拟器控制器的方法时，仍可使用 `control`、`device_uid` 和 `ticket`，调用方式见[主动订阅与回收](#主动订阅与回收)。

### 回收订阅

#### 回收账号覆盖 | release_account

账号任务结束后，调用此方法回收本次账号覆盖的订阅，完成[订阅流程](/developer/plugins/game-adapters/framework.md#订阅流程)中的设备退订和游戏退订。可以直接使用，无需自行实现。

```python
await <游戏会话>.release_account()
```

本次使用账号覆盖时，该方法调用 `release()` 回收当前订阅；未使用账号覆盖时，保留托管级订阅。回收后不会立即重新订阅托管绑定，下次调用 `select()` 时再根据配置取得所需订阅。

#### 回收当前订阅 | release

调用方结束本次游戏使用时，通过此方法回收会话当前持有的全部订阅，无论该订阅来自托管绑定还是账号覆盖。可以直接使用，无需自行实现。

```python
await <游戏会话>.release()
```

会话在需要时先关闭模拟器，再退订游戏并触发设备设置恢复，最后清空当前控制器、游戏标识、设备标识和票据。没有持有票据时直接返回。

回收发生普通异常时，会话记录日志、将托管运行节点标记为异常，并设置 `cleanup_failed`，不重新抛出该回收异常。设备恢复失败的材料由游戏管理机制保留，供后续恢复使用，规则见[设置管理](/developer/plugins/game-adapters/framework.md#设置管理)。

#### 回收时关闭模拟器 | close_emulator_on_release

需要在结束本次订阅时一并关闭模拟器，可以设置此属性。默认值为 `False`，可以直接使用，无需自行实现。

```python
<游戏会话>.close_emulator_on_release = <回收订阅时是否关闭模拟器>
```

设为 `True` 且当前订阅了模拟器设备时，`release()` 先尝试关闭模拟器，再退订游戏；关闭等待上限为 30 秒。关闭失败时仍会尝试退订，该属性在退订前重置为 `False`。当前没有票据时，`release()` 直接返回，不执行关闭。

#### 回收失败状态 | cleanup_failed

调用方通过此属性确认本次会话是否发生过回收失败，任务框架据此记录托管结果。可以直接使用，无需自行实现。

```python
<是否发生过回收失败> = <游戏会话>.cleanup_failed
```

初始值为 `False`，`release()` 捕获普通回收异常时设为 `True`，后续订阅不会自动清除此标记。回收失败不会直接改写已经完成的账号任务结果。

### 主动订阅与回收

自行负责会话订阅的执行流程，需要将订阅和设备使用放在 `try` 中，在 `finally` 中回收。这样即使订阅只完成了一部分，或设备操作失败、执行被取消，也会进入回收流程。

```python
session = <已有游戏会话实例>
try:
    await session.select(owner=<账号配置或 None>)
    await session.control.<设备操作方法>(
        session.device_uid,
        ticket=session.ticket,
    )
finally:
    await session.release()
```

- `owner=`：省略或传入 `None` 时使用托管级绑定，传入账号配置时按覆盖能力选择账号绑定。
- `<设备操作方法>`：需要使用指定设备和订阅票据的控制器方法，按当前控制器支持的能力调用。

该示例用于配置已指定所需游戏和设备的情况。未取得具体设备订阅时，应按任务需要处理，不直接执行设备操作。会话只管理订阅及设备环境，任务自行启动的脚本进程等资源仍由任务自身收尾。

### 使用预订阅会话

游戏和设备的订阅与回收由任务调度自动管理。L2 为 L3 订阅托管配置中指定的游戏和设备，并在该任务完整收尾后回收订阅。L3 基类为使用账号独立绑定的 L4 完成订阅与回收，其余 L4 沿用托管级绑定。延后托管级订阅的用法见[延后选择设备](#延后选择设备)。

L3 和 L4 访问同一个游戏会话，通常直接使用已经取得的控制器、设备和票据执行操作：

```python
session = <游戏会话访问表达式>
await session.control.<设备操作方法>(
    session.device_uid,
    ticket=session.ticket,
)
```

- `<游戏会话访问表达式>`：根据当前任务层级选择。
  - `self.game_session`：在 L3 中访问。
  - `self.expander.game_session`：在 L4 中访问。
- `<设备操作方法>`：调用当前控制器实际支持的操作，方法说明见[设备操作](/developer/plugins/game-adapters/implementation.md#设备操作)及[模拟器控制器类](/developer/plugins/game-adapters/implementation.md#模拟器控制器类)。

未接入游戏管理时，任务可能没有游戏会话；调用设备操作前，需要确保当前任务已成功订阅所需设备。框架提供的订阅由对应任务层负责回收，插件通常不需要再次调用 `select()`、`release_account()` 或 `release()`，各层职责见[任务执行流程](/developer/core/scheduling.md#任务执行流程)。

## 运行结果与日志

插件通过当前运行节点记录实际执行情况。L4 正常返回前，需要为本次账号写入明确结果；L4 结束时账号仍处于运行状态，基类会报告异常。

```python
await self.user_info.set_state(status="<当前账号的执行结果>")
```

- `status=`：按实际结果选择。
  - `"完成"`：本次操作完成。
  - `"跳过"`：本次操作按业务条件跳过。
  - `"异常"`：本次操作失败。
  - `"已取消"`：本次操作已取消。

上游脚本执行的任务，其结果取自上游公开的退出码、日志或报告。任务运行节点的日志和状态结构见[查询状态与结果](/developer/core/scheduling.md#查询状态与结果)。

### 阶段日志

插件向当前账号的 `logs` 集合添加日志记录，并通过配置字段更新状态和正文。集合及字段修改沿用配置框架的提交方式。

```python
from auto_mas_core import LogRecord


record_uid = self.user_info.logs.add(
    LogRecord,
    payload={
        "info": {
            "status": "<当前阶段说明>",
            "phase": "<阶段标识>",
            "content": ["<日志行>"],
        },
    },
)
await self.user_info.logs.commit()

record = self.user_info.logs[record_uid]
record.info.content = [*record.info.content, "<新增日志行>"]
await record.commit()
```

### 记录账号状态 | record_user_state

L3 需要同时记录账号状态和原因时，可以使用已有基类方法：

```python
await self.record_user_state(
    <账号运行节点>,
    status="<账号状态>",
    reason="<对应原因>",
)
```

## 异常与取消

宿主通过[任务基类](#任务基类-taskbase)处理异常和取消，并执行收尾。`on_crash()` 和 `final_task()` 已有基类实现，通常通过 `finish()` 补充托管任务清理即可。确需扩展这些方法时，需要继承并将基类实现补充完整。

```python
async def on_crash(self, exc: BaseException) -> None:
    try:
        <补充托管任务异常处理>
    finally:
        await super().on_crash(exc)


async def final_task(self) -> None:
    try:
        <补充托管任务收尾>
    finally:
        await super().final_task()
```

主流程和收尾分别提交各自产生的配置暂存。插件应在 `main_logic()` 或 `prepare()` 中提交主流程修改，并在 `finish()` 中提交恢复与收尾修改。

L4 基类默认在取消时将账号节点标记为已取消。需要按插件结果规则保留账号最后状态时，可以在 L4 类上将 `mark_user_cancelled` 设为 `False`，并自行完成结果记录。
