# 插件基础

本章节介绍插件的工作机制、开发方法和发布流程。宿主与插件如何声明兼容版本，见[开发与调试](/developer/getting-start/develop.md)。

## 选择插件类型

从[最小源码插件](/developer/plugins/fundamentals/develop.md)开始，按需要继承以下基类。所有类型均在包入口导出 `PLUGIN` 类。

| 用途 | 基类 | 开发文档 |
| --- | --- | --- |
| 提供服务、接口或插件设置 | `BasePlugin` | [声明插件能力](/developer/plugins/fundamentals/service.md) |
| 在工具箱中提供独立工具 | `ToolPlugin` | [工具插件](/developer/plugins/tool-plugins/index.md) |
| 管理游戏客户端或模拟器 | `GameAdapterPlugin` | [游戏适配插件](/developer/plugins/game-adapters.md) |
| 管理外部脚本、账号及任务 | `ScriptAdapterPlugin` | [托管适配插件](/developer/plugins/script-adapters/index.md) |

插件通过 `auto_mas_core` 公开导入的类型和方法[调用宿主能力](/developer/plugins/fundamentals/host-capabilities.md)。需要自定义配置页面时，见[开发插件界面](/developer/plugins/fundamentals/frontend.md)。发布前请对实际的 wheel 执行[合规检查](/developer/plugins/fundamentals/compliance.md)。

## 术语解释

### 插件身份

_以一个示例项目为例，`auto-mas-hello-demo` 是安装和求解使用的发行包名，`hello_demo` 是 Python 导入包名，`auto-mas-id:hello_demo` 中的 `hello_demo` 是宿主识别该插件的 ID。_ 适配插件还要声明类型键，用于识别相应的配置类型。更新已有项目时保持这些标识稳定。

### 宿主

运行和管理插件的 AUTO-MAS 后端。宿主维护本机插件注册表和插件市场目录，负责发现、加载插件并编排插件生命周期，也通过 SDK 向插件开放主程序能力。

### 插件注册项 | PluginRecord

宿主为每个已登记的插件保存一条记录，包含身份、来源、版本、运行状态和错误信息。宿主加载后持有插件类，启用后才创建插件实例。

### 插件市场条目 | PluginMeta

宿主展示插件发行信息和发起市场插件安装或更新的入口。每条市场条目记录一个可安装的发行版，包含插件 ID、发行包名、版本、名称和简介。用户从市场选择要安装或升级的插件，实际装入的版本和操作结果见[插件批量变更](/developer/core/plugin-environment.md#插件批量变更)。

### 插件基类 | BasePlugin

SDK 提供给所有插件类继承的公共基类。`BasePlugin` 定义插件的配置、服务依赖等声明入口，以及由插件按需覆盖的生命周期钩子。游戏适配和托管适配分别通过 `GameAdapterPlugin` 和 `ScriptAdapterPlugin` 继承这套接口。

### 插件类

开发者提供给宿主的具体实现类，直接或间接继承 `BasePlugin`。插件类通过类属性声明配置、依赖和对外能力，通过方法提供业务实现。宿主加载时从顶层包的 `__init__.py` 读取导出的 `PLUGIN`，将该类保存在插件注册项中，供启用时创建实例。

### 插件实例

宿主启用插件时，根据已加载的插件类创建的运行对象。宿主向实例传入注册项和插件配置，并为它绑定服务查询入口、后台任务组和界面消息转接入口。宿主通过实例调用生命周期钩子和插件声明的服务方法。插件停用后，宿主释放实例，再次启用时创建新实例。

### 插件配置 | PluginConfig

插件保存自身设置的配置对象，类型由开发者继承 `PluginConfig` 定义，并通过插件类的 `config_class` 声明。宿主启用插件时构建并激活配置，将配置绑定到 `config/plugins/<插件 ID>.yaml`。插件实例通过 `self.config` 访问配置，未声明配置类时该属性为 `None`。

## 插件类字段与方法

插件通过类属性声明配置、服务和 HTTP 路由，通过生命周期钩子实现各阶段的业务操作。

### 类声明

```python
from auto_mas_core import BasePlugin


class <插件类>(BasePlugin):
    config_class = <插件配置类>
    requires = ("<必需服务名>",)
    wants = ("<可选服务名>",)
    provides_services = {"<提供的服务名>": "<服务方法名>"}
    api_router = <FastAPI 路由对象>


PLUGIN = <插件类>
```

- `<插件配置类>`：继承 `PluginConfig` 的类，默认值为 `None`。宿主启用插件时用它构建插件配置。
- `<必需服务名>`：插件必须使用的服务。宿主在启用插件前会自动级联启用对应服务提供方。
- `<可选服务名>`：插件按需使用的服务。此类服务缺失时，插件应当仍能正常工作。
- `<提供的服务名>: <服务方法名>`：插件提供的服务声明，服务方法应该是插件类的成员方法。
- `<FastAPI 路由对象>`：`APIRouter` 实例，提供插件所有 HTTP 接口。

### 生命周期钩子

`BasePlugin` 的生命周期钩子是异步空方法。插件类可以按需覆盖，宿主调用插件实例上的实现。各阶段的完整调用顺序见[插件生命周期](/developer/plugins/fundamentals/runtime.md)。

```python
class <插件类>(BasePlugin):
    async def pre_enable(self) -> None:
        ...

    async def on_enable(self) -> None:
        ...

    async def teardown_blockers(self) -> list[str]:
        return []

    async def pre_disable(self) -> None:
        ...

    async def on_disable(self) -> None:
        ...

    async def pre_reload(self) -> None:
        ...

    async def on_reload(self) -> None:
        ...

    async def pre_unload(self) -> None:
        ...

    async def on_unload(self) -> None:
        ...

    async def on_fail_cleanup(self, during, lifecycle_context, exc) -> None:
        ...

    async def on_teardown(self) -> None:
        ...
```

- **启用**：插件检查运行条件并建立业务资源。
  - `pre_enable()`：宿主创建实例后调用，插件可检查外部程序或运行环境。
  - `on_enable()`：宿主启用必需服务的提供方并激活插件配置后调用，插件可创建客户端或订阅信号。
- **停用**：插件检查能否结束当前工作，再释放启用时取得的资源。
  - `teardown_blockers()`：返回当前不能停用、重载或卸载的原因，详见[操作前检查](/developer/plugins/fundamentals/runtime.md#操作前检查)。
  - `pre_disable()`：宿主处理停用前调用，插件可检查配置会话等业务操作是否已结束。
  - `on_disable()`：宿主在撤销服务和路由登记前调用，插件可关闭客户端、进程或订阅。
- **重载**：插件可以在旧实例上检查重载条件并保存跨重载所需的状态。
  - `pre_reload()`：宿主在旧实例上调用，插件可检查当前业务是否允许重载。
  - `on_reload()`：宿主在停用旧实例前调用，插件可保存新实例需要恢复的业务状态。
- **卸载**：宿主对仍有实例的插件调用卸载钩子。
  - `pre_unload()`：宿主在卸载前调用，插件可检查自己管理的文件是否允许清理。
  - `on_unload()`：宿主在插件停用后、移除发行包前调用，插件可清理卸载时才需移除的资源。
- **失败与退出**：插件在对应阶段释放业务资源。
  - `on_fail_cleanup(during, lifecycle_context, exc)`：宿主进入插件失败清理流程时调用，插件可使用出错阶段 `during`、操作上下文 `lifecycle_context` 和原异常 `exc` 清理已部分初始化的资源。
  - `on_teardown()`：宿主退出时对已启用的插件调用，插件可关闭外部进程、连接或订阅。
