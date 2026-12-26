# 总体架构

从一个问题看清边界。M9A 要更新项目时，**谁决定写哪些文件，谁有权改托管配置？** 项目更新插件管理文件、载荷和视图，M9A 管理自己的配置。双方通过公开服务交接，宿主负责登记服务、控制调用和管理插件生命周期。

本页以[总览中的四个草稿](/developer/plugins/script-adapters/mfw/index.md)为准。下面从安装、服务调用和一次运行三个角度追踪同一组包。

## 六个共享包

[共享仓](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/tree/da1f683425fb06d2d5d716de2a443ace11e20e18/packages) 的每个子目录都有自己的 `pyproject.toml`。前三项是普通库，插件和 worker 按需导入。后三项是服务插件，需由宿主启用。

| 发行包 | 导入名或插件 ID | 主要职责 |
| --- | --- | --- |
| [auto-mas-maafw-native](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-native/pyproject.toml) | `maafw_native` | 识别原生库版本、平台与架构，定位运行目录 |
| [auto-mas-maafw-interface](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/pyproject.toml) | `maafw_interface` | 解析项目接口、生成运行计划，提供 worker 可独立加载的 Agent 运行代码 |
| [auto-mas-maafw-adapter-kit](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-adapter-kit/pyproject.toml) | `maafw_adapter_kit` | 复用属主操作、配置信号、队列快照、账号标签、口令处理和恢复逻辑 |
| [auto-mas-maafw-agent-env](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-agent-env/pyproject.toml) | `maafw_agent_env` | 通过 `maafw.agent_env.v1.*` 准备环境、管理运行池和租约 |
| [auto-mas-maafw-project-update](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/pyproject.toml) | `maafw_project_update` | 通过 `maafw.project.v1.*` 和 `maafw.project_update.v1.*` 管理导入、更新、视图、预约和维护 |
| [auto-mas-maafw-runner](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/pyproject.toml) | `maafw_runner` | 通过 `maafw.runner.v1.*` 接收计划和设备句柄，管理 worker、超时、日志和截图 |

Interface 依赖 Native。Kit 和三个服务插件都使用这两个库及宿主 SDK。运行器和项目更新还分别依赖 Agent 环境，二者之间没有直接安装依赖。

## 三个专项

每个专项都声明六个共享包。只接入 M9A 或 MSS 时，无需导入通用专项的实现。以下入口均位于各仓 `src/<插件 ID>/plugin.py` 中的 `Plugin.decl`。

| 专项入口 | 托管与账号配置 | 执行入口 |
| --- | --- | --- |
| [通用 MFW](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/plugin.py) | `MaaFWConfig`、`MaaFWUserConfig` | `MaaFWEmbeddedManager` |
| [M9A](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/plugin.py) | `M9AConfig`、`M9AUserConfig` | `M9AManager` |
| [MSS](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-mss/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/plugin.py) | `MSSConfig`、`MSSUserConfig`，另有 `MSSPlanConfig` | `MSSManager` |

### 如何判断服务能不能调用

1. **安装时查依赖**。读发行包的 `Requires-Dist`，确认当前 Python、Core 和其他包满足版本约束。多个专项只安装一份相容的共享包。
2. **启用时查声明**。专项的 `services.py` 和 `Plugin.requires` 列出必需操作。提供方在 `provides_services` 中把公开服务名映射到实例方法。宿主在 [on_enable 成功后登记服务](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/core/plugin/manager.py#L919-L938)。
3. **调用时查当前实例**。通过 SDK 的 `auto_mas_core.plugin.services.list_services()` 核对注册者，实际调用经 `self.services` 解析。服务名中的 `v1` 表示调用契约。插件重载后要重新查询。

_例如，`maafw.project.v1.detect_path` 由[通用专项](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/plugin.py)提供。只装 M9A 时，即使项目更新插件已启用，也不能凭服务名前缀推断这项操作可用。_

## 一次导入

_以通用 MFW 的托管页为例。_

1. [ScriptPanel.vue](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/features/script/ScriptPanel.vue) 通过 `panel.request` 向本专项的 `/editor/script/{script_id}/project` 提交目录。宿主补齐插件前缀。
2. [panel_api.py](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/panel_api.py) 核对调用方和托管归属，校验目录与项目接口。专项持有托管锁，通过 Kit 的 [ProjectOpener](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/services.py) 向项目服务预约视图。
3. 项目更新插件处理文件、载荷和视图。专项根据返回的待写字段更新来源、版本和导入报告。项目就绪后，[默认队列逻辑](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/default_snapshot.py)只补空账号，保留已经手排的任务。
4. 收尾时交还项目预约并释放配置锁。文件如何投影、同一组的其他视图何时跟随，见[导入与载荷视图](/developer/plugins/script-adapters/mfw/import-and-payload.md)和[项目更新](/developer/plugins/script-adapters/mfw/update.md)。

### 项目服务怎样找到托管属主

属主是负责某个托管配置的专项。_以 `m9a_adapter` 为例，Kit 的 [owner_provides](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/owner_entry.py) 声明 `maafw.owner.m9a_adapter.v1.*`。_ 专项在启用时绑定信号，宿主把服务注册到目录。

项目更新插件[核对服务名、注册者和必需操作](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/owners.py)，再用 `read` 按托管 UID 确认归属。需要写回时，项目服务可以通过 `lock`、`write`、`unlock` 请属主执行操作。跨仓传递记录、补丁和票据，配置对象留在专项内部。

目录不完整时，维护程序不能把查不到的托管当作已删除。停用或启用失败时，宿主撤销服务，专项断开信号订阅。退出时宿主先密封服务，插件再做本地清理。

## 一次运行

假设队列受理了账号 A、B、C。A 执行期间，用户删除 B 并新增 D。任务页仍按原名单展示，B 轮到时跳过，C 继续，D 等下一轮。即使复用 B 的 UID，新建对象也不能接管原任务。

| 阶段 | 入口 | 负责的资源 |
| --- | --- | --- |
| L1 受理 | [TaskManager](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/core/task_manager.py) | 固定账号运行节点、顺序、显示名、参数和配置身份 |
| L2 托管 | [ScriptExpander](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/task/script_expander.py) | 托管锁、预下载、托管设备订阅与专项执行器 |
| L3 专项 | 各自的 `expander.py` → `manager.py` → `account_run.py` | 逐账号取锁、复核资格、选择设备、生成运行计划、重试与汇总 |
| 运行服务 | [RunnerServices.plan_start](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/host/services.py) → [plan_run.py](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/host/plan_run.py) | 环境租约、独立 worker、日志、超时和执行结果 |

长操作通常用 `_start` 取得句柄，再用 `_poll` 读取事件与结果。需要取消时先确认操作支持 `_stop`，请求停止后继续等到终态。`_close` 只交回句柄。可用操作及载荷见[服务契约](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/docs/service-contract-0.3.md)。

## 并发与锁

| 对象 | 保护什么 | 排查入口 |
| --- | --- | --- |
| 账号配置锁 | 锁内复查账号身份、启用状态和剩余天数 | 专项 `manager.py` 的 `_current_owner` 和 `_select_account_game` |
| 设备票据 | 继承托管设备时借用父句柄，独立设备由申请方归还 | [账号派发与收尾](/developer/plugins/script-adapters/mfw/run.md) |
| 视图预约 | 防止同一视图在运行中被另一个操作切换或写入 | [project_path.py](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/project_path.py) |
| 谱系锁 | 跨进程串行化版本登记与回收复核 | [项目更新](/developer/plugins/script-adapters/mfw/update.md) |
| 环境租约 | 保证 worker 在运行期间能使用所选环境 | [运行环境](/developer/plugins/script-adapters/mfw/runtime-env.md) |

取消请求发出后，工作线程或子进程可能仍在使用文件。必须等相关操作退出再回收对应资源。诊断时先确认哪个对象仍被持有，再查[设计取舍](/developer/plugins/script-adapters/mfw/tradeoffs.md)。
