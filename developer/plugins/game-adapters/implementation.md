# 实现游戏适配

游戏适配插件继承 `GameAdapterPlugin`，通过 `decl` 提供宿主管理该游戏类型所需的配置类、发现函数和设备控制器。项目结构和插件加载方式见[开发与调试](/developer/plugins/fundamentals/develop.md)。

## 插件类声明

```python
from auto_mas_core import PLUGIN_API_VERSION
from auto_mas_core.adapters.game import GameAdapterPlugin, GameTypeDecl


class <插件类>(GameAdapterPlugin):
    game_type_key = "<游戏类型键>"
    decl = GameTypeDecl(
        game_class=<游戏配置类>,
        device_class=<设备配置类>,
        control_class=<设备控制器类>,
        search=<游戏发现函数>,
        resolve_installation=<旧安装路径解析函数或 None>,
    )


PLUGIN = <插件类>
```

- `<游戏类型键>`：宿主列出类型和手动创建游戏实例时使用的标识，发布后保持稳定。
- `decl =`：当前游戏类型的实现声明。
  - `game_class =`：继承 `GameEntry` 的具体配置类，写法见[游戏配置类](#游戏配置类)。
  - `device_class =`：继承 `GameDeviceEntry` 的具体配置类，应与游戏配置的 `devices` 集合声明一致，写法见[设备配置类](#设备配置类)。
  - `control_class =`：继承 `GameControl` 并实现全部抽象方法的控制器类，写法见[设备控制器类](#设备控制器类)。模拟器使用[模拟器控制器类](#模拟器控制器类)。
  - `search =`：无参数的异步函数，返回由 `game_class` 构建的候选配置序列。候选应填写实例名称、程序路径及本类型需要的信息，没有候选或仅支持手动添加时返回空序列。耗时的同步搜索需移出事件循环。宿主负责过滤已登记实例并在用户确认后导入，流程见[自动发现](/developer/plugins/game-adapters/framework.md#自动发现)。
  - `resolve_installation =`：可选的同步函数，默认值为 `None`。宿主升级旧配置时传入旧路径字符串，函数返回可用于当前游戏配置的程序路径字符串，无法识别时返回 `None`。

## 游戏配置类

游戏配置类继承 `GameEntry`，负责保存游戏实例的所有静态配置信息。开发者需要继承基类的信息分组扩展字段，并将 `devices` 收窄到当前插件的设备配置类。发布后保持配置类名稳定，宿主通过类名恢复已保存的配置类型。

```python
from pydantic import Field

from auto_mas_core.adapters.game import DualKeyCollection, collection


class <游戏配置类>(<游戏配置基类>):
    class Info(<游戏配置基类>.Info):
        <该游戏类型需要扩展的字段声明>

    info: Info = Field(default_factory=Info)
    devices: DualKeyCollection[<设备配置类>] = collection(
        <设备配置类>, collection_type=DualKeyCollection
    )
```

- `<游戏配置基类>`：客户端使用 `GameEntry`，模拟器使用 `EmulatorEntry`，两者均从 `auto_mas_core.adapters.game` 导入。
- `<设备配置类>`：与 `decl.device_class` 一致。宿主在该集合内登记当前游戏实例的设备。
- `<该游戏类型需要扩展的字段声明>`：沿用配置框架的字段声明方式，保留父分组提供的字段。没有扩展字段时，可以直接继承基类的信息分组。配置声明与提交方式见[配置框架](/developer/core/config.md)。

### 游戏基础字段

`GameEntry` 提供以下字段：

- `ui`：继承配置基类的界面提示，并补充只读虚拟字段。该分组不参与持久化。
  - `hints`：字段与操作的界面提示，管理页据此决定显示和可编辑状态。
  - `in_use`：游戏是否已被订阅、正在修改配置或执行操作。
  - `maintenance`：读取控制器 `maintenance_snapshot` 提供的组件维护信息。
- `info`：游戏实例的信息分组。
  - `name`：实例名称，默认值为 `"新游戏"`。
  - `type`：游戏类别，默认值为 `"emulator"`，根据实际情况覆写
    - `"client"`：游戏客户端。
    - `"emulator"`：安卓模拟器。
  - `concurrent_execution`：是否允许并发运行，默认值为 `False`，根据实际情况覆写。
- `action`：游戏实例的操作分组。
  - `refresh`：刷新设备列表的触发器，默认绑定 `on_refresh()`，调用当前设备控制器的 `refresh()`。
- `devices`：设备配置集合，基类声明的成员类型为 `GameDeviceEntry`。插件在子类上声明自己的设备类型。

`info.path` 不是基础字段，需要按需扩展，有程序路径的类型可扩展建议优先采用该字段名，宿主基于该字段识别自动发现的重复实例。

### 模拟器基础字段

`EmulatorEntry` 继承 `GameEntry`，将 `info.type` 声明为 `emulator`，并补充以下字段：

- `info`：继承游戏基础信息。
  - `path`：模拟器管理器或控制台的可执行文件路径，默认值为 `None`。
  - `max_wait_time`：操作最大等待时间，默认值为 `300` 秒，允许范围为 `1` 到 `9999`。
- `action`：继承游戏基础操作。
  - `create_instance`：新建多开触发器，默认绑定 `on_create_instance()`，将 `creation.name` 传给控制器的 `create_instance()`，名称为空时传入 `None`。
- `creation`：新建多开的参数分组。
  - `name`：新实例名称，默认值为空字符串。
- `devices`：基类使用 `EmulatorDeviceEntry`，插件应收窄为自己的模拟器设备配置类。

### 受控模拟器基础字段

受控模拟器在模拟器基础配置上扩展了运行设置管理，包括启动前应用稳定设置、按用户保存的配置基准维护实例设置，以及启动和关闭时的进程清理策略。这些设置由游戏实例统一保存，配置基准则按设备实例分别记录。

`ManagedEmulatorEntry` 是受控模拟器的游戏配置基类，继承 `EmulatorEntry`，并补充以下 `info` 字段：

- `stable_mode`：是否启用启动前的稳定设置，默认值为 `False`。
- `config_guard`：是否根据已保存的用户设置维护设备配置，默认值为 `False`。
- `baselines`：按设备 UID 保存用户设置基准，默认值为空字典。
- `force_kill_before_launch`：是否在启动前清理残留进程，默认值为 `False`。
- `force_kill_on_close`：是否在关闭时清理残留进程，默认值为 `False`。
- `boss_key`：老板键组合，默认值为空列表。

插件的控制器负责读取这些字段，在设备启动、关闭或用户保存设置时执行相应操作。`devices` 集合默认使用 `ManagedEmulatorDevice`，插件应收窄为自己的受控模拟器设备配置类。

### 字段触发重建 | rebuild

部分重要字段变更时，设备控制器可能无法自动处理，必须重建。插件可以订阅游戏配置的字段变更信号，在影响驱动构造的配置变化时，通过调用当前控制器的 `rebuild()`，触发宿主的控制器重建流程，并自动刷新设备列表。设备列表刷新失败不会导致重建失败或配置回退。

由于连续修改多个字段时，字段修改信号是逐一发出的。若设备控制器需要多个字段同时更新后才能正确重建，前端需要将修改一次性收集并提交给后端，后端也应该等待配置字段全部更新完成后，再进行设备控制器重建；若设备控制器依赖单个字段就能完成重建，直接订阅信号并执行即可。

- **依赖单字段重建**

  设备控制器依赖单个字段就能完成重建时，直接订阅信号并执行重建方法。

  ```python
  @<游戏配置类>.connect(phase="runtime", group="<配置分组>", field="<字段名>")
  async def <字段变更接收函数>(sender, event) -> None:
      await sender._control.rebuild()
  ```

- **依赖多字段重建**

  若设备控制器需要多个字段同时更新后才能正确重建，利用[管理副作用](/developer/core/config#管理副作用)的 `on_commit()` 将重建推迟到本批字段更新结束后，并自行处理失败回退与登记去重。

  ```python
  from pydantic import PrivateAttr

  from auto_mas_core import config_manager


  class <游戏配置类>(<游戏配置基类>):
      _rebuild_pending: bool = PrivateAttr(default=False)


  @<游戏配置类>.connect(phase="runtime", group="<配置分组一>", field="<字段名一>")
  @<游戏配置类>.connect(phase="runtime", group="<配置分组二>", field="<字段名二>")
  async def <字段变更接收函数>(sender, event) -> None:
      if sender._rebuild_pending:
          return

      old_config = sender.model_dump(
        mode="python", context={"audience": "persist"}
      )
      sender._rebuild_pending = True

      async def <提交后重建>() -> None:
          try:
              try:
                  await sender._control.rebuild()
              except Exception:
                  async with config_manager.transaction():
                      <使用 old_config 恢复本次修改的字段>
                      await sender.commit()
                  raise
          finally:
              sender._rebuild_pending = False

      config_manager.on_rollback(
        lambda: setattr(sender, '_rebuild_pending', False)
      )
      config_manager.on_commit(<提交后重建>)
  ```

### 控制器创建信号 | game_control_created

设备控制器刚初始化后，可能有一些异步操作需要执行。宿主新增或加载游戏配置时，会在游戏及其设备配置激活、控制器挂载后发送 `game_control_created` 信号。插件通过订阅该函数，完成需要来控制器初始化后执行的异步操作。_例如，调用 `refresh()` 刷新设备列表。_

## 设备配置类

设备配置类描述一个设备实例。通过扩展信息分组声明原生实例标识、连接参数等字段。

```python
from pydantic import Field


class <设备配置类>(<设备配置基类>):
    class Info(<设备配置基类>.Info):
        <该设备类型需要扩展的字段声明>

    info: Info = Field(default_factory=Info)
```

- `<设备配置基类>`：客户端使用 `GameDeviceEntry`，模拟器使用 `EmulatorDeviceEntry`。
- `<该设备类型需要扩展的字段声明>`：声明控制器定位和操作设备所需的信息。宿主通过配置 UID 绑定设备，插件通过自己保存的原生标识匹配枚举结果。

### 设备基础字段

`GameDeviceEntry` 提供以下字段：

- `ui`：继承配置基类的界面提示，并补充只读虚拟字段。该分组不参与持久化。
  - `hints`：当前设备字段与操作的界面提示。
  - `usage`：设备当前占用用途，未被占用时返回 `None`。
  - `recovery_pending`：读取控制器 `recovery_pending()` 的结果；已删除设备始终返回 `False`。
- `info`：设备信息分组。
  - `index`：与设备 UUID 唯一绑定的只读字符串编号，基类默认值为 `""`。插件在初始配置中提供实际编号。
  - `tombstone`：隐藏的删除标记，默认值为 `False`，由设备集合的增删操作维护。
  - `name`：设备名称，默认值为 `"设备"`，由控制器更新。
  - `status`：设备运行状态，默认值为 `DeviceStatus.OFFLINE`，由控制器根据实际情况更新。
    - `DeviceStatus.ONLINE`：在线。
    - `DeviceStatus.OFFLINE`：离线。
    - `DeviceStatus.STARTING`：启动中。
    - `DeviceStatus.CLOSEING`：关闭中。
    - `DeviceStatus.ERROR`：异常。
    - `DeviceStatus.NOT_FOUND`：未找到设备。
    - `DeviceStatus.CREATING`：新建中。
    - `DeviceStatus.CREATE_FAILED`：新建失败。
    - `DeviceStatus.UNKNOWN`：未知状态。
- `action`：设备操作分组，以下字段均为触发器。插件实现对应控制器方法，并通过控制器的 `capabilities` 声明实际提供的操作。
  - `open`：启动设备，默认绑定 `on_open()`，调用控制器的 `open()`。
  - `close`：关闭设备，默认绑定 `on_close()`，调用控制器的 `close()`。
  - `show`：显示窗口，默认绑定 `on_show()`，调用控制器的 `show()`。
  - `hide`：隐藏窗口，默认绑定 `on_hide()`，调用控制器的 `hide()`。
  - `minimize`：最小化窗口，默认绑定 `on_minimize()`，调用控制器的 `minimize()`。
  - `maximize`：最大化窗口，默认绑定 `on_maximize()`，调用控制器的 `maximize()`。

### 模拟器设备字段

`EmulatorDeviceEntry` 继承 `GameDeviceEntry`，并补充以下字段：

- `info`：继承设备基础信息。
  - `index`：模拟器原生多开序号，默认值为 `"0"`。
  - `adb_address`：ADB 连接地址，默认值为空字符串。
- `action`：继承设备基础操作。
  - `open_store`：打开应用商店，默认绑定 `on_open_store()`，调用控制器的 `open_store()`。
  - `delete_instance`：删除多开，默认绑定 `on_delete_instance()`，调用控制器的 `delete_instance()`。
  - `install_app`：安装应用，默认绑定 `on_install_app()`，检查 `installation.path` 已指定后，将其传给控制器的 `install_app()`。
- `installation`：应用安装参数。
  - `path`：宿主机上的 APK 文件路径，默认值为 `None`。

### 受控模拟器设备字段

受控模拟器设备在基础身份、连接地址和操作之外，扩展临时设置恢复所需的信息。恢复材料用于在任务退订或后续重试时还原临时修改的设置。

`ManagedEmulatorDevice` 是受控模拟器的设备配置基类，从 `auto_mas_core.devices` 导入，继承 `EmulatorDeviceEntry`，并补充以下字段：

- `info.slot`：历史槽位，默认值为 `0`，保留供旧配置升级读取，不参与设备身份分配。
- `session.backup`：临时设置修改前的恢复材料，默认值为空字典。

## 设备控制器类

客户端控制器继承 `GameControl`，模拟器控制器继承 `EmulatorControl`。控制器的两个类型参数分别对应 `decl.game_class` 和 `decl.device_class`。

插件通过 SDK 导出的 `Config` 读取主程序设置和宿主信息，访问方式见[调用宿主能力](/developer/plugins/fundamentals/host-capabilities.md)。

```python
from auto_mas_core.adapters.game import GameControl


class <设备控制器类>(GameControl[<游戏配置类>, <设备配置类>]):
    capabilities = (<支持的操作名称>,)
```

- `capabilities`：游戏与设备配置据此计算 `ui.hints`，管理页直接读取配置提示展示操作。基类默认值为 `("open", "close", "show", "hide")`。窗口最小化、最大化等操作按需加入。

### 生命周期

宿主为每个游戏配置实例创建一个控制器，插件在控制器中持有操作设备所需的资源。创建后通过 `self.config` 访问当前游戏配置，配置变更触发的控制器替换见[字段触发重建](#字段触发重建-rebuild)。

#### 创建控制器 | \_\_init\_\_

宿主使用 `control_class(config=<游戏配置对象>)` 创建控制器。已有基类实现，可以扩展能力。扩展时需要保留基类的初始化操作，并补充控制器所需的资源。

```python
def __init__(self, config: <游戏配置类> | None = None) -> None:
    super().__init__(config=config)
    <建立本控制器需要的运行状态>
```

- `config`：宿主提供的游戏配置对象。父类保存对配置的引用并建立订阅记录，覆写时应调用父类构造方法。

#### 清理控制器 | teardown

用户在游戏管理页删除游戏实例后，宿主调用该控制器的 `teardown()`。[字段触发重建](#字段触发重建-rebuild)也使用此方法释放控制器资源。基类仅提供空钩子，控制器持有需要清理的资源时，由插件自行实现。

```python
async def teardown(self) -> None:
    <结束当前控制器创建的观察任务>
    <释放当前控制器持有的资源>
```

### 刷新设备 | refresh

用户刷新设备列表或任务调度申请设备订阅时，宿主调用 `refresh()`。基类仅提供空钩子，需要自行实现，将查询到的设备信息写入当前游戏实例的 `devices` 集合。

```python
async def refresh(self) -> None:
    <查询当前游戏实例下的设备及其运行状态>
    <按 info.index 匹配设备，更新设备配置并提交变更>
```

### 设备订阅

控制器基类提供申请订阅、取消订阅和查询占用的方法，可以直接使用，无需自行实现。插件通过准备和恢复钩子补充具体的设备处理，调用顺序见[订阅流程](/developer/plugins/game-adapters/framework.md#订阅流程)。

宿主订阅设备时，基类在首次订阅后调用准备钩子。同一票据重复订阅会增加引用计数，最后一次退订时才调用恢复钩子。宿主退出游戏订阅时，基类也会释放该票据仍持有的全部设备订阅。

#### 订阅设备 | subscribe_device

宿主在[订阅流程](/developer/plugins/game-adapters/framework.md#订阅流程)的“订阅设备实例”步骤调用此方法。基类登记设备占用，调用准备钩子，并返回设备操作句柄。可以直接使用，无需自行实现。

```python
<设备操作句柄> = await <设备控制器>.subscribe_device(
    ticket=<游戏订阅票据>,
    device_uid=<设备实例 UID>,
    usage="<本次订阅的用途>",
    expect=<任务期望或 None>,
)
```

- `ticket=`：宿主订阅游戏时取得的票据。同一票据可以重复订阅同一设备，每次返回一个句柄并增加引用计数。用户操作的 `TRIGGER_TICKET` 无法用于订阅。
- `expect=`：传给准备钩子的任务要求，默认值为 `None`。同一票据重复订阅时，基类沿用首次订阅的准备结果。
- `<设备操作句柄>`：持有本次订阅的设备 UID 和票据，提供 `open()`、`close()`、`show()`、`hide()`、`minimize()`、`maximize()` 和 `release()` 方法。设备操作会自动转交给控制器，并带上当前设备 UID 和票据。

**订阅失败**：设备已被其他票据占用或正在退订时，基类抛出 `DeviceSubscribeError`，异常的 `usage` 提供占用用途。方法本身直接报告失败，由宿主处理等待。

#### 准备设备环境 | \_on_device_subscribed

宿主首次为当前票据取得设备使用资格时，控制器基类调用此钩子，执行[订阅流程](/developer/plugins/game-adapters/framework.md#订阅流程)中的“准备设备环境”。基类仅提供空钩子，需要申请外部资源或临时修改设备设置时，由插件自行实现。

```python
async def _on_device_subscribed(self, device_uid: UUID, expect: object | None) -> None:
    <为指定设备取得所需资源>
    <按任务要求备份并修改设备设置>
```

- `expect`：任务对设备的要求。模拟器可接收[模拟器任务期望](#模拟器任务期望)中的 `EmulatorExpect`，值为 `None` 时表示任务未指定期望设置。

**准备失败**：钩子抛出异常时，基类尝试调用恢复钩子清理已完成的准备，再报告原异常。插件需要让恢复钩子能够处理准备尚未完成的设备。

#### 退订设备 | unsubscribe_device

宿主在[订阅流程](/developer/plugins/game-adapters/framework.md#订阅流程)的“退订设备实例”步骤释放设备操作句柄，句柄通过此方法归还一次订阅引用。可以直接使用，无需自行实现。

以下两种方法等价，设备操作句柄仅能取消订阅一次，请勿重复调用。

```python
await <设备控制器>.unsubscribe_device(<设备操作句柄>)
await <设备操作句柄>.release()
```

#### 恢复设备环境 | \_on_device_unsubscribed

在[订阅流程](/developer/plugins/game-adapters/framework.md#订阅流程)的“退订设备实例”步骤，最后一次退订触发此钩子。准备设备环境中途失败时，基类也会尝试调用此钩子。基类仅提供空钩子，需要此能力时，由插件按实际取得的资源和已保存的备份自行实现。

```python
async def _on_device_unsubscribed(self, device_uid: UUID) -> None:
    try:
        <按该设备的备份恢复设置，成功后清除备份>
    finally:
        <释放已为该设备取得的资源>
```

- **恢复失败**：插件保留该设备的备份并抛出异常，供下次恢复时重试。基类清除设备占用后向调用方报告异常，后续恢复见[中断后的恢复](/developer/plugins/game-adapters/framework.md#中断后的恢复)。

#### 退订全部设备 | unsubscribe_all

宿主在[订阅流程](/developer/plugins/game-adapters/framework.md#订阅流程)的“退订游戏实例”步骤调用此方法，释放指定游戏订阅票据仍持有的全部设备订阅。某台设备恢复失败时，继续处理其余设备，最后向调用方报告遇到的第一个异常。可以直接使用，无需自行实现。

```python
await <设备控制器>.unsubscribe_all(<游戏订阅票据>)
```

#### 查询占用用途 | device_usage

宿主通过此方法查询[使用资格与引用计数](/developer/plugins/game-adapters/framework.md#使用资格与引用计数)中的占用登记，用于展示设备当前占用用途和等待原因。设备被订阅时返回首次订阅传入的 `usage`，设备空闲时返回 `None`。可以直接使用，无需自行实现。

```python
<占用用途或 None> = <设备控制器>.device_usage(<设备实例 UID>)
```

### 设备操作

以下方法均为 `GameControl` 的抽象方法。基类仅提供空钩子，需要自行实现。

```python
async def <操作方法名>(
    self, device_uid: UUID, *, ticket: LockTicket
) -> None:
    self.check_subscription(device_uid, ticket)
    <执行对应操作并更新设备状态>
```

- `<操作方法名>`：按操作分别实现以下方法。
  - `open`：启动设备。
  - `close`：关闭设备。
  - `show`：显示设备窗口。
  - `hide`：隐藏设备窗口。
  - `minimize`：最小化设备窗口。
  - `maximize`：最大化设备窗口。
- `device_uid`：当前游戏实例下的设备配置 UID，用它查找配置及原生设备标识。
- `ticket`：任务订阅票据或用户操作的 `TRIGGER_TICKET`，由基类校验其操作资格。

### 中断后的恢复

插件通过以下方法实现[中断后的恢复](/developer/plugins/game-adapters/framework.md#中断后的恢复)，在程序重新启动后继续处理上次未完成的设备恢复，并向管理页报告待恢复设备。

#### 启动恢复 | startup

宿主启动时，在游戏配置激活后逐个调用已登记游戏实例的 `startup()`。插件在这里完成[中断后的恢复](/developer/plugins/game-adapters/framework.md#中断后的恢复)中的“检查遗留状态”和“尝试恢复”。基类仅提供空钩子，需要此能力时由插件自行实现。

```python
async def startup(self) -> None:
    <查找本游戏实例中仍有恢复材料的设备>
    <尝试恢复设备，成功后清除对应的恢复材料>
```

#### 待恢复状态 | recovery_pending

游戏管理页通过设备配置的 `ui.recovery_pending` 读取此方法的返回值，对应[中断后的恢复](/developer/plugins/game-adapters/framework.md#中断后的恢复)中的“展示待恢复设备”。已有基类实现，可以扩展能力。基类默认返回 `False`，插件需要报告待恢复状态时，根据设备保留的恢复材料扩展。

```python
def recovery_pending(self, uid: UUID) -> bool:
    return <该设备是否仍需恢复>
```

### 操作串行

插件通过同一把操作锁组织需要依次执行的操作，并向宿主报告忙闲。功能设计见[操作串行](/developer/plugins/game-adapters/framework.md#操作串行)。

#### 操作锁 | operation_scope

插件在需要串行化的操作中使用同一把锁。基类提供的 `operation_scope()` 负责[操作串行](/developer/plugins/game-adapters/framework.md#操作串行)中的“等待执行”和“结束操作”。基类等待取得锁，并在操作完成或抛出异常后释放锁，同时通知宿主更新界面。可以直接使用，无需自行实现。

```python
async with self.operation_scope(<操作锁>):
    <执行需要独占的设备操作>
```

- `<操作锁>`：由控制器持有的 `asyncio.Lock`。需要互斥的操作共用同一个锁实例。

#### 操作忙闲 | busy

插件通过此属性实现[操作串行](/developer/plugins/game-adapters/framework.md#操作串行)中的“报告忙闲”。宿主读取 `busy` 判断当前应限制哪些操作和配置编辑入口。已有基类实现，可以扩展能力。基类默认返回 `False`，需要操作串行时，由插件扩展为返回实际忙闲状态。

```python
@property
def busy(self) -> bool:
    return <操作锁>.locked()
```

- `<操作锁>`：传给 `operation_scope()` 的同一把锁。基类在取得和释放该锁时通知宿主更新界面。

### 组件检查与版本更新

插件可以通过以下方法执行组件维护、提供状态和通知界面更新。功能设计见[组件检查与版本更新](/developer/plugins/game-adapters/framework.md#组件检查与版本更新)。

#### 维护操作 | maintenance

插件可以在[组件检查与版本更新](/developer/plugins/game-adapters/framework.md#组件检查与版本更新)中使用此方法执行组件检查或更新。基类仅提供空钩子，需要此能力时由插件自行实现，并将相应操作入口绑定到它。基类默认抛出 `NotImplementedError`。

```python
async def maintenance(self, action: str) -> dict:
    <执行指定的维护操作>
    return <与调用方约定的操作结果字典>
```

- `action`：插件与调用方约定的操作标识。

#### 维护状态 | maintenance_snapshot

在[组件检查与版本更新](/developer/plugins/game-adapters/framework.md#组件检查与版本更新)中，游戏管理页通过游戏配置的 `ui.maintenance` 读取此属性，展示组件状态、版本或更新进度。已有基类实现，可以扩展能力。基类默认返回空字典，插件需要展示维护信息时，扩展为返回对应界面约定的状态字段。

```python
@property
def maintenance_snapshot(self) -> dict:
    return <与管理页约定的维护信息字典>
```

#### 通知状态更新 | runtime_changed

插件在维护状态等控制器运行信息变化后调用此方法，让宿主重新读取配置中的虚拟字段并更新界面，完成[组件检查与版本更新](/developer/plugins/game-adapters/framework.md#组件检查与版本更新)中的状态通知。可以直接使用，无需自行实现。

```python
<更新控制器保存的运行信息>
<设备控制器>.runtime_changed()
```

### 广告拦截 | set_block_ad

用户更改“屏蔽模拟器广告”开关时，宿主接收[配置字段的变更信号](/developer/core/config.md#配置信号与事件)，将新值传给每个已登记游戏实例的控制器。基类仅提供空钩子，需要广告拦截能力时，由插件自行实现宿主机侧的设置处理。

```python
async def set_block_ad(self, enabled: bool) -> None:
    <根据 enabled 启用或解除宿主机侧的广告拦截>
```

## 模拟器控制器类

模拟器控制器继承 `EmulatorControl`，沿用前文的控制器生命周期、订阅和运行管理方法，并补充模拟器操作、连接信息和实例设置能力。

```python
from auto_mas_core.adapters.game import EmulatorControl


class <模拟器控制器类>(EmulatorControl[<游戏配置类>, <设备配置类>]):
    kind = "<模拟器类型标识>"
    capabilities = (<支持的操作名称>,)
```

- `kind`：标识具体模拟器，基类默认值为 `"general"`。宿主据此校验托管适配是否支持该模拟器。
- `capabilities`：除窗口操作外，还可声明 `create_instance`、`open_store`、`delete_instance`、`install_app`、`settings`、`stable_mode`，宿主据此提供相应入口。

### 设备与应用操作

宿主从游戏管理页或任务中调用这些方法，操作指定设备及其应用。窗口显示、隐藏和最小化等通用方法沿用[设备操作](#设备操作)的要求。

以下方法沿用设备操作的调用方式，基类仅提供空钩子，需要自行实现。

```python
async def <操作方法名>(
    self, device_uid: UUID, <操作参数声明>, *, ticket: LockTicket
) -> None:
    self.check_subscription(device_uid, ticket)
    <执行对应操作并更新设备信息>
```

- `<操作方法名>`：按操作分别实现以下方法。
  - `open`：启动模拟器并等待设备就绪，指定应用包名时继续启动该应用。
  - `launch_app`：在已运行的设备中启动指定应用。
  - `open_store`：打开指定设备的应用商店或游戏中心，默认由 `action.open_store` 触发。
  - `install_app`：向指定设备安装应用包，默认由 `action.install_app` 触发。
- `<操作参数声明>`：根据方法填写额外参数。
  - `open`：填写 `package: str | None = None`，指定要启动的应用包名，为 `None` 时仅启动设备。
  - `launch_app`：填写 `package: str`，指定要启动的应用包名。
  - `open_store`：没有额外参数。
  - `install_app`：填写 `path: Path`，指定宿主机上的安装包路径，配置触发器从 `installation.path` 读取该值。

使用受控模拟器配置时，插件可在 `open()` 中接入[强制清理](/developer/plugins/game-adapters/framework.md#强制清理)的“启动前清理”。

### 关闭全部设备 | close_all

宿主执行需要关闭模拟器的电源动作前调用此方法。已有基类实现，可以扩展能力。基类先刷新设备列表，再逐台调用 `close()`；刷新失败时继续处理已登记设备，单台关闭失败时记录错误并继续处理其他设备。

```python
async def close_all(self) -> None:
    <通过模拟器批量入口关闭当前游戏实例下的设备并处理各设备的关闭结果>
```

使用受控模拟器配置时，各设备的关闭流程可以接入[强制清理](/developer/plugins/game-adapters/framework.md#强制清理)的“关闭时清理”。

### 多开管理

#### 创建多开 | create_instance

用户触发 `action.create_instance` 时，宿主调用此方法，创建原生多开并登记对应设备配置。基类仅提供空钩子，需要自行实现。

```python
async def create_instance(self, name: str | None = None) -> UUID:
    <创建多开并刷新设备配置集合>
    return <新设备实例的 UID>
```

- `name`：新实例名称，默认值为 `None`，此时由插件或模拟器决定名称。

#### 删除多开 | delete_instance

用户触发设备的 `action.delete_instance` 时，宿主调用此方法。插件确认原生多开删除成功后，移除对应设备配置并提交。基类仅提供空钩子，需要自行实现。

```python
async def delete_instance(self, device_uid: UUID, *, ticket: LockTicket) -> None:
    self.check_subscription(device_uid, ticket)
    <删除指定设备对应的原生多开>
    self.config.devices.remove(device_uid)
    await self.config.devices.commit()
```

### 设备信息

宿主和托管任务通过以下方法读取运行状态、进程信息，以及设备所属的模拟器类型和程序路径。

#### 查询设备信息 | device_info

托管任务查询设备状态和连接信息时调用此方法。插件返回指定设备的实际信息，供任务判断设备是否就绪或进程是否退出。基类仅提供空钩子，需要此能力时自行实现。

```python
async def device_info(self, uid: UUID) -> DeviceInfo:
    return DeviceInfo(
        title="<设备名称>",
        status=<设备运行状态>,
        adb_address="<ADB 地址>",
        process_id=<设备进程号或 None>,
        process_started_at=<进程启动时间或 None>,
        app_launch="<启动应用的结果>",
        headless=<是否无窗口运行或 None>,
        creation_error="<新建失败原因>",
    )
```

- `status`：实际查询到的 `DeviceStatus`。
- `process_id` 和 `process_started_at`：进程身份和 Unix 启动时间，帮助调用方识别原进程是否仍在运行。
- `app_launch`：最近一次带包名启动应用的结果，未启动应用时使用空字符串。
- `creation_error`：设备处于 `DeviceStatus.CREATE_FAILED` 时填写新建失败原因，其余情况使用空字符串。

#### 批量查询状态 | overview_statuses

调用方需要按原生编号查询设备状态时，可以使用此方法。已有基类实现，可以扩展能力。基类直接读取设备配置中的 `info.index` 和 `info.status`，插件需要即时查询时可扩展为读取模拟器的实际状态。

```python
async def overview_statuses(self) -> dict[str, DeviceStatus]:
    return <原生设备编号字符串到运行状态的映射>
```

#### 解析设备归属 | resolve_device

托管任务需要设备所属的模拟器类型、管理程序路径和原生多开编号时调用此方法。基类仅提供空钩子，需要此能力时自行实现。

```python
def resolve_device(self, uid: UUID) -> DeviceRef:
    return DeviceRef(
        emulator_type="<模拟器类型>",
        manager_path="<模拟器管理程序路径>",
        native_index="<原生多开序号>",
    )
```

#### 提供安装目录 | installation_root

调用方需要设备所属模拟器的安装目录时调用此方法。已有基类实现，可以扩展能力。基类使用 `resolve_device(uid).manager_path` 的父目录，插件需要其他目录规则时可扩展。

```python
def installation_root(self, uid: UUID) -> Path:
    return <该设备所属模拟器的安装目录>
```

### ADB 与进程环境

托管任务启动脚本或操作 Android 设备时，通过以下方法取得模拟器提供的 ADB 路径、连接信息、调用器和环境变量。

#### 提供 ADB 路径 | get_adb_path

托管任务需要模拟器自带的 ADB 程序时调用此方法。已有基类实现，可以扩展能力。基类默认返回 `None`，模拟器自带 ADB 时，插件可扩展为返回对应路径。

```python
def get_adb_path(self) -> Path | None:
    return <ADB 可执行文件路径或 None>
```

#### 提供连接信息与进程环境

托管任务通过以下方法取得指定设备的 ADB 连接信息、调用器和进程环境。已有基类实现，可以扩展能力，默认均返回 `None`。

```python
async def <方法名>(self, uid: UUID) -> <返回值类型> | None:
    return <指定设备的返回结果或 None>
```

- `<方法名>`：按需要扩展以下方法。
  - `adb_info`：提供模拟器专用的 ADB 服务和设备端口信息。
  - `host_adb`：提供绑定指定设备的异步 ADB 调用器。
  - `process_env`：提供启动与指定设备关联的进程时所需的额外环境变量。
- `<返回值类型>`：根据方法填写对应类型。
  - `adb_info`：插件定义的连接信息类型，需要提供 `adb_exe`、`adb_server_port` 和 `ports.console` 属性，分别表示 ADB 程序路径字符串、ADB 服务端口和设备控制台端口。
  - `host_adb`：插件定义的调用器类型，需要提供异步 `__call__(*args, timeout=20.0)`，返回退出码和输出文本，以及异步 `screencap_png(timeout=30.0)`，返回截图的 PNG 字节。
  - `process_env`：`dict[str, str]`，以环境变量名为键、对应值为值。

### 实例设置

宿主通过以下方法提供实例设置的读取、保存，以及用户设置基准和稳定模式操作。其与任务临时设置的配合见[设置管理](/developer/plugins/game-adapters/framework.md#设置管理)。

#### 读取实例设置 | read_settings

用户查看实例设置时，宿主调用此方法取得当前设置及其读取状态。基类仅提供空钩子，提供 `settings` 能力时需要自行实现。

```python
async def read_settings(self, uid: UUID) -> InstanceSettings:
    return InstanceSettings(fields=<设置名称与 FieldValue 对象的映射>)
```

- FieldValue 对象：每个 `FieldValue` 包含整数值或 `None`，并通过 `state` 描述读取结果
  - `state.saved`：读取到已保存的值。
  - `state.default`：使用默认值。
  - `state.unset`：尚未设置。
  - `state.unreadable`：无法读取。

#### 写入实例设置 | write_settings

插件可通过此方法组织带票据校验的设置写入，供保存设置等流程复用。基类仅提供空钩子，需要此入口时自行实现。

```python
async def write_settings(
    self,
    uid: UUID,
    changes: dict[str, int],
    expected: dict[str, int | None] | None,
    *,
    ticket: LockTicket,
) -> dict[str, int]:
    self.check_subscription(uid, ticket)
    <核对原值并写入变更>
    return <实际写入的设置>
```

- `expected`：调用方读取时的原值，`None` 表示本次未提供原值检查。插件据此检测编辑期间的设置冲突。

**冲突处理**：共用的 `SettingsConflictError` 从 `auto_mas_core.devices` 导入，携带发生冲突的字段名。

#### 保存用户设置 | save_settings

用户保存实例设置时，宿主调用此方法写入变更并返回最新设置视图。需要配置守卫时，插件同时更新用户设置基准，对应[设置管理](/developer/plugins/game-adapters/framework.md#设置管理)中“基准设置”的保存。基类仅提供空钩子，提供 `settings` 能力时需要自行实现。

```python
async def save_settings(
    self,
    uid: UUID,
    changes: dict[str, int],
    expected: dict[str, int | None] | None,
    *,
    ticket: LockTicket,
) -> InstanceSettings:
    <写入设置并更新该设备的用户配置基准>
    return <保存后的 InstanceSettings>
```

- `changes` 和 `expected`：含义与 `write_settings()` 一致。插件可在此复用自身的写入方法完成票据校验和设置更新。

#### 采集配置基准 | capture_baseline

用户请求将设备当前设置保存为基准时，宿主调用此方法，供[设置管理](/developer/plugins/game-adapters/framework.md#设置管理)的“应用基准设置”步骤后续使用。基类仅提供空钩子，需要配置守卫时自行实现。

```python
async def capture_baseline(
    self, uid: UUID, *, ticket: LockTicket
) -> dict[str, int]:
    self.check_subscription(uid, ticket)
    <读取设备当前设置并提交配置基准>
    return <保存的配置基准>
```

- **保存位置**：使用 `ManagedEmulatorEntry` 时可存入 `info.baselines`，按设备 UID 分别记录。

#### 应用稳定模式 | apply_stable_mode

用户请求应用稳定模式时，宿主调用此方法，执行[设置管理](/developer/plugins/game-adapters/framework.md#设置管理)中的“应用稳定设置”。基类仅提供空钩子，提供 `stable_mode` 能力时需要自行实现。

```python
async def apply_stable_mode(self, uid: UUID, *, ticket: LockTicket) -> list[str]:
    self.check_subscription(uid, ticket)
    <应用本模拟器支持的稳定设置>
    return <本次调整项的说明列表>
```

### 画面预览

插件可以提供指定设备的单帧画面，并根据设备或模拟器版本报告是否支持预览。

#### 判断预览支持 | supports_preview

已有基类实现，可以扩展能力。基类根据插件是否实现 `preview_frame()` 判断预览能力，插件可扩展为检查指定设备或模拟器版本。

```python
def supports_preview(self, uid: UUID) -> bool:
    return <指定设备是否支持画面预览>
```

#### 读取预览画面 | preview_frame

调用方读取指定设备的单帧画面时调用此方法。基类仅提供空钩子，需要预览能力时自行实现。

```python
async def preview_frame(self, uid: UUID) -> Image.Image:
    <采集指定设备的一帧画面>
    <释放本次采集使用的资源>
    return <独立的 RGB 图像对象>
```

### MaaFW ADB 扩展

MaaFW 托管适配通过以下方法获取当前设备的 ADB 扩展设置，并判断模拟器版本是否支持。

#### 提供 MaaFW ADB 扩展 | maafw_adb_extra

MaaFW 托管适配准备设备连接参数时调用此方法。基类仅提供空钩子，需要此能力时自行实现。

```python
async def maafw_adb_extra(self, uid: UUID) -> dict[str, object]:
    return <当前设备的 MaaFW ADB 扩展设置>
```

返回字典的字段需要符合 MaaFW 对应的 ADB 扩展设置契约。

#### 判断 ADB 扩展版本支持 | supports_maafw_adb_extra_version

MaaFW 托管适配判断当前模拟器版本是否支持 ADB 扩展时调用此方法。已有基类实现，可以扩展能力，默认返回 `None`。

```python
def supports_maafw_adb_extra_version(self, version: str | None) -> bool | None:
    return <当前版本是否支持该扩展或 None>
```

## 模拟器任务期望

订阅钩子收到的 `EmulatorExpect` 从 `auto_mas_core.adapters.game` 导入。插件保存修改前的设置，再根据任务提出的要求调整设备。

```python
EmulatorExpect(
    width=<任务要求的宽度>,
    height=<任务要求的高度>,
    dpi=<任务要求的 DPI 或 None>,
    keep_alive=<是否后台保活或 None>,
    high_frame_rate=<是否开启高帧率或 None>,
    vertical_sync=<是否开启垂直同步或 None>,
    display_fps=<是否显示帧率或 None>,
    auto_rotate=<是否自动旋转或 None>,
    vram_strategy=<允许的显存策略元组或 None>,
)
```

- `width` 和 `height`：必填，按任务要求成对应用分辨率。
- `dpi`：可选，`None` 表示沿用当前值。
- **布尔项**：默认均为 `None`，表示任务未提出要求。传入布尔值时按要求应用。
- `vram_strategy`：可选，当前值属于允许元组时沿用，否则选择元组中的第一个值。
- **设备恢复**：退订时按保存的原值恢复设置。恢复材料的保存和清理由插件实现。
