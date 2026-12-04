# 独立专项适配

独立专项插件提供一种托管类型的后端配置、任务展开器和专用接口。插件放在独立仓库，主程序通过 SDK 加载。专项编辑页在主程序的 `frontend/src/views/` 编译和发布。基于 MaaFramework 项目接口的定制先参照[风味专项开发](./mfw/develop.md)。

## 建立插件项目

1. **确定插件身份**：按[开发与调试](../fundamentals/develop.md)配置发行包和导入包，调试时将源码放入主程序的 `plugins/<插件 ID>/`。以 MAA 为例，插件 ID 是 `maa_adapter`，PyPI 包名是 `auto-mas-maa-adapter`，托管类型键是 `MAA`。三者分别用于加载、分发和托管类型登记。
2. **导出插件类**：包入口导出 `PLUGIN` 与 SDK 的 `PLUGIN_API_VERSION`。宿主根据插件启用状态登记相应托管类型。
3. **选择参考实现**：MAA 声明计划表、预下载和关卡服务，奇想盒提供自动代理与配置模式。选与当前需求最接近的入口与调用方式。参见 [MAA 插件](https://github.com/AUTO-MAS-Project/AUTO-MAS-MAA-Adapter)和[奇想盒插件](https://github.com/AUTO-MAS-Project/AUTO-MAS-Whimbox-Adapter)。

## 声明托管类型

从 `auto_mas_core` 导入 `ScriptAdapterPlugin`、`ScriptTypeDecl` 和宿主契约。每个插件声明一种托管类型。

```python
class Plugin(ScriptAdapterPlugin):
    script_type_key = <托管类型键>
    decl = ScriptTypeDecl(
        script_type=<托管配置类>,
        user_type=<账号配置类>,
        expander_class=<任务展开器类>,
        plan_type=<计划表配置类>,
        supported_modes=(<运行模式>,),
        expect_builder=<环境期望解析函数>,
        prefetch_check=<预下载检查函数>,
        activity_game=<活动游戏标识>,
        game_kinds=(<设备类别>,),
        supports_mod_avd=<是否支持 ModAVD>,
    )
```

- `script_type_key`：稳定的托管类型键，与前端声明的 `type` 一致。
- `decl`：交给宿主的类型和能力声明。
  - `script_type`：继承 `ScriptEntry`，保留 `info` 与 `users`。用 `collection(<账号配置类>)` 声明 `users`。
  - `user_type`：继承 `UserEntry`，保留 `info`，与 `users` 集合声明的类型一致。
  - `expander_class`：继承 `UserExpander`，向调度提供账号任务。执行器的职责见[任务调度](../../core/scheduling.md)。
  - `plan_type`：可选。声明计划表时，账号配置的 `info` 需要保留 `plan_id`。
  - `supported_modes`：非空元组。省略时支持以下三种模式，专项可只声明实际实现的模式。
    - `TaskMode.AUTO_PROXY`：运行自动代理。
    - `TaskMode.SCRIPT_VIEW`：查看脚本或其界面。
    - `TaskMode.SCRIPT_CONFIG`：打开脚本配置。
  - `expect_builder`：可选。从托管配置解析 `EmulatorExpect`。缺省时仅备份和恢复环境。
  - `prefetch_check`：可选。异步接收托管配置，返回 `DownloadRequest` 列表。返回空列表表示无需下载。
  - `activity_game`：可选。首页活动展示、活动提醒使用的游戏标识。
  - `game_kinds`：可选。限制游戏绑定的设备类别。`"emulator"` 对应模拟器，`"client"` 对应客户端。
  - `supports_mod_avd`：可选。声明此专项是否允许绑定 ModAVD。

## 实现配置、调度与接口

1. **声明配置字段**：复用 SDK 的配置节点和 UI 提示。托管、账号引用计划表等宿主配置集合时，在插件的 `pre_enable()` 中绑定配置类的 `related_config`。宿主随后激活领域配置并恢复引用。参见[配置框架](../../core/config.md)。
2. **接入任务展开**：按声明的模式展开账号和脚本任务。通过上游入口执行专项操作，在正常结束及异常路径恢复临时配置和资源。配置的生效顺序见[专项配置语义](./config-semantics.md)。
3. **挂载专用接口**：需要生成前端类型时，将 FastAPI 路由交给 `api_router`。只需通用网关的插件接口可以使用 `@plugin_route`。参见[接口声明](../fundamentals/service.md#接口声明)。

## 前端页面

1. **声明页面入口**：在主程序 `frontend/src/views/<专项>/entry.ts` 提供 `ScriptFrontendAdapter`。`pluginId` 使用后端插件 ID，`type` 使用 `script_type_key`。在 `editors` 中登记托管和账号编辑页，按需提供 `routes` 与 `plan`。可参照 `frontend/src/views/maa/entry.ts`。
2. **登记专项**：将入口加入 `frontend/src/plugins/scriptAdapters.ts` 的 `adapters`，再从 `SCRIPT_PLUGIN_METADATA` 取该类型的元数据登记进 `frontend/src/utils/scriptMetadata.ts`。后端启用类型后，新建托管才会显示其入口。
3. **生成并验证 API 定义**：启用插件并启动后端，按[前端开发](../../core/api.md)生成接口定义。检查托管新建、编辑、账号编辑以及计划表配置。

## 原生配置与集合信号

这一节随支持配置集合信号、原生配置触发器和 `ConfigEntry.explicit_group_patch()` 的 AUTO-MAS 及配套适配器发布。

托管和账号配置的 `action.edit_native`、`action.view_native` 对应 `SCRIPT_CONFIG`、`SCRIPT_VIEW`。按字段声明 `UiVisibility` 以控制入口。声明式页面由宿主渲染入口，原生 Vue 整页可复用 `ConfigSourceBlock` 或调用 `panel.startNativeSession()`。调度任务维护会话、锁以及保存或只读关闭流程。

`UserEntry.Info.mode` 使用 `UserConfigMode`。`SCRIPT`、`USER`、`DIRECT` 对应原有序列化值 `脚本`、`用户`、`直控`。

整套托管复制会发送运行时 `add` 事件。`event.add_arguments.source_uid` 指向来源托管，`regenerate_uuids` 为真。用 `event.uid` 定位新托管，并通过 `on_commit()` 在复制提交后建立项目副本。仅复用 MaaFW 项目时，由项目导入入口在文件就绪后补齐目标账号的空队列。[配置集合信号](../../core/config.md)

账号读取接口返回已保存的队列。需要联动多个字段或异步准备时，覆写账号配置的 `update()`，用 `explicit_group_patch()` 读取本次提交的字段。准备完成后显式建立事务，在事务内复核当前账号和项目状态，再调用基类的 `update()` 提交。

配套适配器使用原生配置触发器声明操作。先发布配套 wheel，再发布宿主。启动升级在业务配置激活前安装依赖并转换旧档，安装或迁移失败会中止启动并保留配置源。

后续迁移涵盖 MaaEnd 与 OKWW 的原生导入触发器、ZzzOd 的删除守卫与槽清理，以及 MaaFW、M9A、MSS 对可取消长操作和必要收尾的拆分。

## 从内置专项迁出

这部分适用于已发布且有用户配置的内置专项。全新插件从[建立插件项目](#建立插件项目)开始。

1. **确定发行边界**：明确目标主程序版本和实际发布的最低 SDK 版本，用对应发行包验证。插件从 SDK 导入宿主能力。
2. **保留配置身份**：保留用于持久化的类型名、UID、顺序和仍有效的字段。必须调整结构时在加载阶段转换，并让已有引用继续指向同一对象。
3. **登记升级依赖**：在主程序 `app/core/config/plugin_upgrade.py` 的 `_ADAPTER_PLUGINS` 中，将配置索引中的现有托管、计划表类型名映射到插件 ID 和发行包名。支持早期目录格式时同步更新 `required_adapter_plugins()` 的探测范围。宿主根据这些信息在领域配置激活前加载插件。
4. **切换宿主入口**：移除内置类型注册和重复的专项实现，把调用改到插件声明或[服务](../fundamentals/service.md#服务声明)。更新静态前端登记，并重新生成 API 定义。
5. **按顺序验证与发布**：先交付插件 wheel，再交付移除内置实现的主程序版本。使用脱敏旧配置副本，并移出同 ID 的本地源码，检查启动能加载发行包，重启前后托管、账号和计划表的 UID、顺序、设置及引用都正确。

## 开发验证

- **插件仓库**：按插件自己的测试入口验证配置与任务。例如 MAA 测试通过 `AUTO_MAS_HOST_SOURCE` 选定主程序源码，再运行 `python -m pytest tests -q`。
- **主程序集成**：`tests/requirements-plugins.txt` 锁定插件 wheel 的版本和 SHA256，`scripts/prepare_test_plugins.py` 将依赖装入 `.test-plugins`。升级锁定的 wheel 时同步更新版本和哈希。
- **启停影响**：普通禁用会删除该类型的托管、账号和所声明的计划表。重新启用后需从备份恢复。卸载还会删除 `config/plugins/<插件 ID>.yaml`。在插件 README 说明备份与恢复方式。

## 桌面分身

全新专项通过 `ScriptTypeDecl` 接入桌面分身。启用插件后，宿主从插件注册表查找声明，托管详情、队列预览及正式派发共用能力判断。分身入口要求插件支持 `TaskMode.AUTO_PROXY`。

下面以需要管理员权限的专项为例。把 `Run` 字段加入现有托管配置，并把回调传给现有的 `ScriptTypeDecl`：

```python
from auto_mas_core import DesktopSessionCheckReason, DesktopSessionRunFields, ScriptEntry
from pydantic import Field

# 加到托管配置类。如果已有 RunFields，让它继承 DesktopSessionRunFields。
Run: DesktopSessionRunFields = Field(default_factory=DesktopSessionRunFields)

def desktop_session_check(
    config: ScriptEntry, elevated: bool
) -> DesktopSessionCheckReason | None:
    return None if elevated else "admin_required"

# 在 ScriptTypeDecl(...) 中加入 desktop_session_check=desktop_session_check。
```

宿主在预览和正式受理时同步执行回调，取得托管配置锁后在执行前再次复核。回调只读托管配置和宿主权限。支持时返回 `None`，权限不足返回 `admin_required`，配置不兼容返回 `unsupported_config`。省略回调的插件可以在主会话执行。手动单独启动读取 `Run.ExecutionSession`，缺字段默认 `main`。迁移已有专项时保留同名字段和原有配置身份。队列按整条选择执行会话。

L2、L3、L4 的编排和配置锁由主会话中的宿主管理。在分身任务中，通过 `auto_mas_core.utils.ProcessRunner.run_process()` 运行并等待上游命令，或通过 `ProcessManager.open_process()` 启动后持有该管理器，在任务收尾时调用 `await manager.kill()`。宿主使用任务上下文将这些命令送入子会话。直接调用 `subprocess` 或在 Python 进程里操作窗口时，操作发生在宿主会话。需要区分启动器退出和其派生进程仍存活的专项，可用 `retain_desktop_descendants=True` 保留进程归属，并通过 `manager.launched_process.returncode` 读取启动器退出状态。
