# 实现托管任务

宿主通过 L3 账号展开任务和 L4 账号执行任务调用托管任务，后文分别简称 L3 和 L4。插件分别在托管级、账号级提供检查、准备、执行和收尾行为，各层职责见[任务执行流程](/developer/core/scheduling.md#任务执行流程)。

## 托管配置类

托管配置继承 `ScriptEntry`，账号集合用 `collection(<账号配置类>)` 收窄。配置类名和已持久化字段名保持稳定，字段按[配置框架](/developer/core/config.md)声明。

```python
from pydantic import Field
from auto_mas_core import ConfigCollection, ScriptEntry, UserEntry, collection


class <账号配置类>(UserEntry):
    <声明账号分组和字段>


class <托管配置类>(ScriptEntry):
    users: ConfigCollection[<账号配置类>] = collection(<账号配置类>)
    <声明托管分组和字段>
```

`game` 由基类提供，托管与账号分别使用 `GameBinding`、`AccountGameBinding`。需要收窄选择范围时覆写字段定义，使用引用约束和校验器；显隐通过配置的 `ui(...)` 或字段 `@ui_visibility(...)` 提供，设备期望见[模拟器期望](/developer/plugins/script-adapters/capabilities.md#模拟器期望)。

## 账号配置类

账号配置继承 `UserEntry`，通过 `info` 提供名称、启用状态、配置来源、计划表引用等基础信息。配置来源字段使用 `UserConfigMode`，保留已保存的中文取值。新账号补齐与保存行为见[加载与保存](/developer/plugins/script-adapters/implementation.md#加载与保存)。

`info.config_path` 是原生配置所在目录的只读投影，具体专项按自身来源规则提供。读取接口不承担创建目录、补队列或修复外部配置的隐式写入。

## 计划配置类

计划配置继承 `PlanEntry`，在 `ScriptTypeDecl.plan_type` 登记；无计划表时填 `None`。账号通过已有 `info.plan_id` 或专项声明的引用字段关联计划。配置类名属于持久化契约，不能以重命名代替数据迁移。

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
    def build_worker(self, user, config, *, device=None):
        workers = {
            TaskMode.AUTO_PROXY: <自动代理账号执行任务类>,
            TaskMode.SCRIPT_CONFIG: <配置编辑账号执行任务类>,
            TaskMode.SCRIPT_VIEW: <配置查看账号执行任务类>,
        }
        return workers[self.task_info.mode](
            expander=self,
            user=user,
            config=config,
            device=device,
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
- `device`：L2 显式传入的 `DeviceHandle | None`。借用者不释放父层资源，使用方式见[设备句柄](/developer/plugins/script-adapters/implementation.md#设备句柄)。

需要扩展构造方法时，保留父类初始化：

```python
def __init__(self, script, config, *, device=None) -> None:
    super().__init__(script=script, config=config, device=device)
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

### 账号派发

基类按运行清单逐账号取得配置锁，解析绑定，构造并等待 L4 完整收尾，随后释放本轮独立取得的游戏资源和账号锁。托管资源仍由 L2 持有，账号选择其他设备不会提前归还托管设备。

```python
async def dispatch_users(self, users: tuple[<账号运行节点类型>, ...]) -> None:
    <按专项需要处理当前清单>
    await super().dispatch_users(<继续逐个执行的账号运行节点元组>)
```

基类只提供标准逐账号流程。绝区零等专项需要批量锁定、分组或一轮上游启动结算多个账号时，在自己的插件内覆写通用方法，并负责锁、订阅及结果收尾，不向基类添加成组协议。

### 停止与必要收尾

停止沿任务等待链传播。正常完成后的可选更新、环境确认等长操作放在可取消的主流程末尾；取消后不启动下一项可选工作。外部作业停止、实际退出等待、配置保存和恢复归 `finish()` 或执行器必要收尾。框架保证同一轮收尾只执行一次，重复停止等待同一次收尾完成。

收到停止请求、取消等待或超时，不表示外部服务作业、线程或进程已经退出。释放设备和配置锁之前，插件须确认本层外部工作不再继续运行或写入。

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
- `device`：L3 显式传入的 `DeviceHandle | None`，可能是托管原句柄，也可能来自账号独立订阅。

需要扩展构造方法时，保留父类初始化：

```python
def __init__(self, expander, user, config, *, device=None) -> None:
    super().__init__(expander=expander, user=user, config=config, device=device)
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

## 设备句柄

`DeviceHandle` 是操作方法与凭据的薄封装。它保存控制器、设备 UID 和本次订阅票据，调用时补入对应参数；不解析配置、不切换账号目标、不维护订阅引用计数，也不自动取得任务上下文里的票据。

### 使用传入的设备

L3 从 L2 接收 `device`，L4 从 L3 的构造参数接收 `device`。正常设备操作直接调用句柄方法，无需取出属性再拼接调用。

```python
async def prepare(self) -> None:
    if self.device is None:
        raise ValueError("<当前任务需要完整游戏与设备绑定>")


async def main_logic(self) -> None:
    await self.device.open()
    <调用上游公开入口>
    await self.user_info.set_state(status="完成")
```

`None` 是否影响业务由接收层决定。不需要设备的任务可以继续执行；配置编辑和只读查看始终收到 `None`，不为这些模式订阅或打开游戏。

- **游戏操作**：`open()`、`close()`、`show()`、`hide()`、`minimize()`、`maximize()`。
- **模拟器操作**：`open(package=None)`、`launch_app(package)`、`open_store()`、`delete_instance()`、`install_app(path)`。
- **受控设置**：`read_settings()`、`write_settings(changes, expected)`、`save_settings(changes, expected)`、`capture_baseline()`、`apply_stable_mode()`。

句柄只转发调用，具体支持范围和参数、结果、异常由控制器契约决定。新建多开没有既有设备身份，通过模拟器控制器的 `create_instance()` 调用。品牌专有功能留在对应插件内部。

### 订阅归属

L2 持托管非级联 X 锁，并在自动代理绑定完整时为 L3 取得托管游戏及设备；L3 持账号级联 X 锁，为独立选择的账号取得设备，再构造 L4。

- 账号 `"-"`：传 `None`。
- 账号 `"@parent"`：传 L2 已交给 L3 的同一个句柄；父句柄为 `None` 时继续传 `None`。
- 账号独立选择且配置完整：传 L3 本轮取得的句柄。
- 账号选择信息不完整：不订阅，传 `None`。

L4 只借用参数，不释放 L2/L3 的资源。L3 等 L4 及其必要收尾完成后，释放账号独立订阅，再解账号锁；L2 等 L3 完整结束后，释放托管订阅，再解托管锁。父设备不会因下层选择其他目标而被切换或提前释放。

### 自行申请设备

开发者自定义功能需要额外设备时，在实际申请层配对管理。使用同一本次任务根 `self.task_info.uid`，游戏票据由本次调用取得，设备操作用返回句柄。

```python
from auto_mas_core.host.core import GameManager


control, ticket = await GameManager.subscribe(
    <游戏实例 UUID>,
    subscriber_id=self.task_info.uid,
)
try:
    handle = await control.subscribe_device(
        ticket,
        <设备实例 UUID>,
        "<本次用途>",
        <设备期望或 None>,
    )
    await handle.open()
    <完成本层实际工作并等待外部作业退出>
finally:
    await GameManager.unsubscribe(ticket)
```

游戏票据已取得而设备准备失败时，也必须归还游戏订阅。退订可能恢复临时设置，取消期间仍须完整等待本层必要收尾。借用父句柄不进入这段独立申请流程。

### 票据与任务身份

任务根 UUID 标识本轮任务归属，单次游戏订阅票据标识一次取得的资格。两者职责不同。同根互斥申请被框架拒绝，不能通过重复订阅父层设备取得第二份句柄；配置应写 `"@parent"` 或显式传递已有句柄。

直接访问控制器的带票据方法时，必须显式传票。任务上下文持有票据不等于方法会自动取票：

```python
await handle.control.close(handle.device_uid, ticket=handle.ticket)
```

它与 `await handle.close()` 使用同一凭据。句柄属性用于对接确实需要这些凭据的专项方法，常用操作直接调用句柄方法即可。冲突和等待规则见[订阅冲突](/developer/plugins/game-adapters/framework.md#订阅冲突)。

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

宿主通过[任务基类](/developer/plugins/script-adapters/implementation.md#任务基类-taskbase)处理异常和取消，并执行收尾。`on_crash()` 和 `final_task()` 已有基类实现，通常通过 `finish()` 补充托管任务清理即可。确需扩展这些方法时，需要继承并将基类实现补充完整。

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

## 配置动作与资源变更

配置来源使用 `UserConfigMode`：`SCRIPT`、`USER`、`DIRECT` 沿用 `脚本`、`用户`、`直控` 的持久值。插件通过配置字段及信号处理创建、保存、复制、导入和删除，不再新增专项配置钩子。

### 原生配置动作

托管和账号提供 `action.edit_native`、`action.view_native`、`action.import_native`，由配置 UI 提示声明显隐与可用性。编辑和查看复用原生配置任务及其保存、关闭、超时和离页收尾；导入通过 `@trigger_field("action.import_native")` 绑定所属配置处理器。

导入时持有 `lock_native_import()`，用 `native_import_directory(shared=...)` 确认目标范围，覆盖前归档。前端用通用配置动作或面板 `runAction` 触发，不另建专项导入路由。

### 加载与保存

历史迁移在业务配置激活前的升级边界执行。资源预热归插件生命周期或明确的配置新增、字段变化信号；需要加载与新增都处理时区分 `init_add` 和运行时 `add`，不假定任意字段初始化时配置已经全部就绪。

单字段规则写在校验器，多字段输入转换、密码加密、任务快照整理及异步准备由配置覆写 `update()` 承接，最后复用基类提交。耗时准备放在短配置事务之前，提交前复核期间依赖的配置与外部状态。字段信号只在值改变后发送，同值保存不会触发，不能用它替代所有保存前转换。

新账号资源在账号集合的运行时 `add` 中准备，确需创建成功后才处理的行为登记 `on_commit()`；后置准备失败时反馈真实失败，不能当作新账号已自动撤销。默认任务队列在新增、项目导入或相关配置变化时补齐；只改变外部文件的导入流程需显式调用补齐，普通查询不隐式写配置。

### 整套托管复制

运行时 `add` 的 `event.add_arguments` 保存本次新增的原始传参快照，包括 `payload`、`regenerate_uuids` 和显式 `source_uid`。快照在暂存时取得，不受之后修改输入对象影响，也不持久化。

宿主按来源托管复制通用数据并调整来源账号到新账号的目录名；专项按同一事件处理自身项目和载荷，不依赖其他信号接收者先执行。普通新增和加载不复制来源目录。新托管只复用 MFW 项目与整套托管复制分别处理，前者不复制来源账号或整套配置。

### 删除与事务

删除前的占用检查及必须提前完成的处理注册到所属集合的 `register_remove_guard()`。在对象仍可读取时捕获后续资源信息，通过 `remove` 信号登记成功后的额外清理；提交前的外部变更按实际需要登记 `on_rollback()`。

删除整个托管不会逐个触发账号删除守卫和移除信号，托管删除处理需一并捕获全部账号资源。直接删除账号、删除托管和停用或卸载移除配置类型均须覆盖，避免漏清理或重复清理。成功回调失败时配置已提交，应报告失败并保留恢复依据，不能声称配置自动回退。
