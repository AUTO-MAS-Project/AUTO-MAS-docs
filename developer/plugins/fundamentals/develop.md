# 开发与调试

本页从一个最小源码插件开始。它在启停时记录日志，可用于核对宿主是否发现、加载并运行了当前代码。先完成[开发环境配置](/developer/getting-start/environment.md)。

## 建立源码项目

新建插件仓库时，按[插件仓库命名规范](/developer/getting-start/development-specifications.md#插件仓库)选择类别和名称。本地项目目录可以使用插件 ID。

宿主扫描工作目录与源码根目录下的 `plugins/`。从主仓根目录启动后端时，可以把自己的插件项目放在这里。_以插件 ID 为 `hello_demo` 的项目为例：_

```text
plugins/
└─ hello_demo/
   ├─ pyproject.toml
   ├─ README.md
   └─ src/
      └─ hello_demo/
         ├─ __init__.py
         └─ plugin.py
```

- `plugins/<插件 ID>/`：项目根目录。插件源码由自己的仓库维护。
- `src/<导入包名>/`：唯一的普通顶层 Python 包，必须包含 `__init__.py`。插件模块随包保存。

## 声明包元数据

在项目根目录创建 `pyproject.toml`。以下字段声明插件的发行信息和依赖，其余构建设置见后面的完整示例。

```toml
[project]
name = "<发行包名>"
version = "<发行版本>"
readme = "<README 路径>"
requires-python = "<Python 版本范围>"
keywords = ["auto-mas-plugin", "auto-mas-id:<插件 ID>"]
dependencies = ["auto-mas-core<Core 包版本要求>"]
```

- `name`：发行包名，用于安装和版本解析。
- `version`：PEP 440 版本。
- `keywords`：保留 `auto-mas-plugin`，并提供一个 `auto-mas-id:<插件 ID>`。插件 ID 使用稳定的合法文件名，`auto_mas_core` 由宿主保留。
- `readme`：指向存在的文件。发布前在[自述文件](/developer/plugins/fundamentals/publish.md#自述文件)中补齐市场展示信息。
- `requires-python`：匹配目标宿主的 Python 版本。
- `dependencies` 声明 `auto-mas-core` 和其他实际依赖。SDK 版本要求以实测过的版本为准。 [插件包版本演进规则](/developer/getting-start/develop.md#插件包版本)

_下面的示例使用 Python 3.12。_ 请在项目根目录创建 `README.md`，按[自述文件](/developer/plugins/fundamentals/publish.md#自述文件)填写市场信息。先在主仓查看 `plugins/auto_mas_core/pyproject.toml` 中的 `[project].version`。复现某个 SDK 上的问题时，也可以从主仓检出相应的 [SDK 标签](/developer/getting-start/build-and-publish.md#sdk-开发修订)进行联调。

_以下以 `5.10.0b2.dev6` 为例，请替换为本次验证所用的 SDK 版本。_

```toml
[build-system]
requires = ["setuptools>=77", "wheel"]
build-backend = "setuptools.build_meta"

[project]
name = "auto-mas-hello-demo"
version = "0.1.0"
description = "AUTO-MAS 最小插件示例"
readme = "README.md"
requires-python = ">=3.12,<3.13"
keywords = ["auto-mas-plugin", "auto-mas-id:hello_demo"]
dependencies = ["auto-mas-core==5.10.0b2.dev6"]

[tool.setuptools.packages.find]
where = ["src"]
```

## 导出插件入口

1. **实现插件类**：在 `src/hello_demo/plugin.py` 继承 `BasePlugin`，将业务资源的创建和释放放到钩子中。

   ```python
   from auto_mas_core import BasePlugin
   from auto_mas_core.utils import get_logger

   logger = get_logger("HelloDemo")


   class Plugin(BasePlugin):
       async def on_enable(self) -> None:
           logger.info("hello_demo 已启用")

       async def on_disable(self) -> None:
           logger.info("hello_demo 已停用")
   ```

2. **导出插件类**：在 `src/hello_demo/__init__.py` 将类导出为 `PLUGIN`。

   ```python
   from .plugin import Plugin as PLUGIN

   __all__ = ["PLUGIN"]
   ```

宿主加载时会检查 `PLUGIN` 是否为 `BasePlugin` 的子类。插件在 `dependencies` 声明用于求解的 Core 包版本要求。 [插件生命周期](/developer/plugins/fundamentals/runtime.md)

## 启用并验证源码插件

1. **启动宿主**：启动或重启后端，从 `plugins/` 登记源码项目。
2. **启用插件**：在插件中心找到插件，确认来源为本地源码，再打开启用开关。
3. **核对日志**：在 `debug/app.log` 查看 `HelloDemo` 的启用日志，停用时检查对应的收尾日志。

宿主运行时新发现的插件可能仍处于未加载状态。新建项目后重启后端，然后再启用。

## 重载代码和更新依赖

1. **修改代码**：保存 Python 文件或项目元数据后，宿主将可重载的源码标记为 `needs_reload`。
2. **应用改动**：在插件中心选择重载。启用中的插件先按生命周期释放旧实例，再导入源码并启用新实例。重载失败后修正代码，再重试重载。
3. **更新依赖**：修改 `pyproject.toml` 的 `dependencies`，然后重启后端。宿主将应用锁定的依赖和插件声明的依赖一起求解。遇到求解失败时，核对插件声明和目标宿主版本。

## 开发已有插件

将插件自己的仓库克隆到 `plugins/<插件 ID>/`，沿用原项目的插件 ID、发行名和导入名。在插件仓库提交和发布代码。需要发布为独立插件时，为新项目分别指定新的身份。

同一插件的源码和发行包同时存在时，宿主优先使用源码。多个源码项目或不同发行包声明同一个插件 ID 时，宿主会报告冲突。验证 wheel 前先停止后端，把同 ID 源码移出扫描范围。重新启动后端，在插件中心安装并启用已收录的发行包，再核对安装来源和主要功能。目录刷新见[插件市场收录](/developer/plugins/fundamentals/publish.md#插件市场收录)。
