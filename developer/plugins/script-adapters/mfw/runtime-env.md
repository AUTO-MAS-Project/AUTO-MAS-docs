# 运行环境

排查 MFW 的 Python 环境时，先确认报错来自哪个进程。宿主负责装载插件，runner 服务为每份计划启动 worker，worker 再按项目声明启动 agent。三者可能使用三个解释器。把项目的 `requirements.txt` 装进宿主环境，通常不能修复 worker 或 agent 的导入错误。

| 位置 | 负责的工作 | 代码入口 |
| --- | --- | --- |
| 宿主进程中的项目更新插件 | 提交视图更新、请求环境预检、确认切换后的环境 | [`maafw_project_update/host/env_confirm.py`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/env_confirm.py) |
| 宿主进程中的 Agent 环境插件 | 提供运行池路由、准备环境、借还租约、回收空闲环境 | [`maafw_agent_env/host/services.py`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-agent-env/src/maafw_agent_env/host/services.py) |
| 宿主进程中的 runner 插件 | 借用环境，核对 worker 接口版本，组装子进程环境并下发计划 | [`maafw_runner/host/plan_run.py`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/host/plan_run.py) |
| 独立 worker | 加载与原生库匹配的 binding，启动项目 agent 并运行任务 | [`maafw_runner/core/runner/worker.py`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/core/runner/worker.py) |
| 项目 agent | 提供自定义识别和动作，按项目声明使用自带 Python、隔离环境、原生程序或外部命令 | [`maafw_interface/agent_runtime/agent_env/planner.py`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/agent_runtime/agent_env/planner.py) |

`maafw_interface.agent_runtime` 提供环境插件与 worker 共用的实现。下文的 `agent_env/` 和 `runtime_pool/` 路径都相对于这个共享目录。原生库的架构、版本和路径解析位于 `maafw_native`。需要定位账号在哪一步调用这些服务时，参见[运行](/developer/plugins/script-adapters/mfw/run.md)。

## 选择 agent 解释器

`build_maafw_agent_command_plans` 解析接口声明中的 `child_exec` 和 `child_args`。有多个 agent 时，各自生成启动计划。

| 运行类别 | 例子 | 选择依据 |
| --- | --- | --- |
| `project_python` | _`{PROJECT_DIR}/python/python.exe`_ | 项目内的 Python 可执行文件实际存在，沿用项目提供的解释器和已安装依赖 |
| `isolated_venv` | _`python`、`python3`、`pythonw` 及相应的 `.exe` 写法_ | 裸 Python 命令，或识别为自带 Python 声明但文件缺失，由 MFW 选择隔离解释器 |
| `project_binary` | _项目中已有的 Go 或 C++ agent_ | 解析为项目内已有的非 Python 可执行文件 |
| `external` | _`node` 等外部命令_ | 交由外部运行环境解析。普通项目程序缺失时，计划会标记路径不存在 |

Windows 启动裸 `python` 时可能先找到父进程的基解释器。即使为子进程设置了 PATH，也可能在导入 `maa` 时失败。隔离模式会明确选择解释器路径。项目没有自带 Python 本身不会导致失败。

_举例来说，下面的项目声明会进入 `isolated_venv` 分支。_ 若开发者在宿主解释器里手动安装了包，仍需核对隔离环境中的依赖清单。

```json
{
  "agent": {
    "child_exec": "python",
    "child_args": ["{PROJECT_DIR}/agent/main.py"]
  }
}
```

[子进程环境处理](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-native/src/maafw_native/subprocess_env.py) 过滤宿主专用变量。Python agent 设置 `PYTHONUTF8` 和 `PYTHONUNBUFFERED`。路径长度允许时，`PYTHONPYCACHEPREFIX` 将字节码放入项目的 `.pycache`。托管的 `Update.ProxyAddress` 留空时沿用全局代理，依赖安装同样受此设置影响，回环地址绕过代理。

## 固定依赖版本

runner 需要一套能与实际加载的 MaaFramework 原生库协作的 Python binding。Python agent 也要使用兼容的 binding，否则两端可能在连接时因协议版本不一致而失败。

1. **先看原生库。** [`maafw_native.requirement.resolve_project_maafw_requirement`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-native/src/maafw_native/requirement.py) 优先采用项目自带原生库的实测版本，其次读取项目依赖声明。如果声明只有范围或没有指定，已有的 runner 解析结果可提供确切版本。
2. **再看 agent 依赖。** [`agent_env/env.py`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/agent_runtime/agent_env/env.py) 解析 `requirements.txt`，补上引导依赖，并按 runner 版本固定清单中已有的 `maafw`。项目完全没有清单时，会尝试补入推导出的 `maafw`。清单存在但没声明该包时，不以缺少清单的方式补装。
3. **检查环境清单。** 固定后的依赖参与环境键和清单校验。嵌套清单不可读、越界或包含不支持的约束及可编辑安装指令时，实际准备会报错。仅查版本的轻量检查可能只看顶层依赖，不能替代完整准备。

自带解释器的 binding 修正只作用于受管的内嵌视图与更新暂存目录。用户自己的来源目录保留原样。遇到 embeddable Python 缺少 pip 时，可使用 `uv pip install --python <exe>`。若同一环境残留多份 `maafw-*.dist-info`，程序会临时移开非最高版本的记录，安装成功且复读版本一致后才清除，失败时恢复。自动修正失败会留下诊断，仍需检查实际导入和握手结果。

## 原生库选择

- [`host_architecture()`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-native/src/maafw_native/architecture.py) 依据解释器构建平台确定架构。目前 MFW 只适配 x64。选包时使用对应平台标识，并用 PE 头核对 Windows DLL。
- [`project_maafw_runtime_path()`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-native/src/maafw_native/project_runtime.py) 优先检查项目自带的运行库。遇到多份本机可用库时按版本选择。扫描插件目录时跳过不匹配的 DLL，显式指定的插件架构不符会直接报错。
- 自带 Python 缺少 `maa/bin` 时，`project_python_agent_binary_path` 用 `MAAFW_BINARY_PATH` 指向 runner 的运行库，并调整 PATH 优先级。健康检查使用与实际启动一致的原生库。
- 原生 agent 如果固定从 `<项目>/maafw` 加载，runner 会检查那份库与本次选择是否存在版本冲突。日志出现 `Protocol version mismatch` 时先对照两个进程实际加载的路径和版本。握手已明确失败时继续延长等待没有帮助。

## 运行池

管理器向 `maafw.agent_env.v1.runtime_route` 取得 `root` 和 `pool_id`。借用时，[`runtime_lease.py`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/agent_runtime/agent_env/runtime_lease.py) 核对运行池实际身份。缺失或不匹配会终止本次运行，避免误用另一个工作目录的池。

| 默认位置 | 存放内容 | 复用边界 |
| --- | --- | --- |
| `config/maafw_runtime_pool/runtimes/` | worker 使用的基础虚拟环境 | `BASE_RUNTIME_PACKAGES` 加引导解释器身份。项目依赖另行准备 |
| `config/maafw_runtime_pool/bindings/maafw-<版本>/` | 纯 Python binding，`maa/bin` 仅保留占位 | 按 MaaFramework 版本分开 |
| `config/maafw_runtime_pool/native/maafw-<版本>/` | 官方 wheel 提供的原生库 | 供未自带可用运行库的项目使用 |
| `config/maafw_agent_venvs/` | Python agent 隔离环境及引用记录 | 根据依赖、版本、宿主身份和本地路径决定是否共享 |
| `config/maafw_env_cache/` | 环境准备成功时留下的结果 | 由项目指纹、解释器身份和文件存在性共同判断 |

这些目录相对于应用工作目录。宿主使用 embeddable Python 时，运行池会寻找同小版本的托管解释器来创建 venv。基础环境不内置 `maafw`。如果某版 binding 需要附加的第三方依赖，准备流程在池锁内补装并记录。

对版本范围或裸 `maafw`，先尝试项目上次选择且仍满足要求的版本，再看本地已有版本，最后查索引。预发布版本需符合版本范围的预发布条件。[`ensure_binding`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/agent_runtime/runtime_pool/binding.py) 优先选官方平台 wheel。项目已有原生库、但索引没有合适的 binding 时，可尝试用对应 MaaFramework tag 的源码构建。纯网络失败按网络错误处理。自行构建时要保留 `maa/bin` 占位和 `maaagentbinary` 依赖。

### 隔离环境复用

[`agent_env/venv_share.py`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/agent_runtime/agent_env/venv_share.py) 使用解析并固定后的依赖清单、MaaFramework 要求和宿主身份计算共享键。相同输入的视图可共用 `maafw_venv_<16 位摘要>`。本地 wheel、目录或 `file:` 引用会把视图路径加入键。两个视图里同名的本地 wheel 可能内容不同。

准备锁只保护环境准备过程。回收时核对存活视图、引用记录和在用租约。运行池的无人引用资源默认有 24 小时宽限，agent 隔离环境另有一小时保护。托管集合未完整加载或关键引用记录无法读取时，相关回收应跳过，避免把仍在使用的环境当成孤儿。

### 借用、交接和取消

1. runner 通过 `maafw.agent_env.v1.borrow_start`、`borrow_poll` 获取环境。结果交付前，Agent 环境插件负责处理取消后迟到的租约。结果交付后由 runner 通过 `borrow_return` 归还。关闭作业句柄和归还环境是两个动作。
2. runner 核对结果的 `worker_api` 是否包含它支持的接口版本。worker 从 [`maafw_interface.agent_runtime.worker_api`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/agent_runtime/worker_api.py) 加载共享实现，不导入宿主或 Agent 环境插件。
3. [`worker_import_paths()`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/host/worker_paths.py) 从 `maafw_runner`、`maafw_interface`、`maafw_native` 取得包所在的父目录。构造 worker 环境时将 binding 目录置于 PYTHONPATH 首位，同时设置 `PYTHONSAFEPATH=1` 和 `PYTHONNOUSERSITE=1`，避免工作目录或用户包遮蔽本次选定版本。
4. 取消借用会请求停止安装。默认等待两秒后仍未收尾，后台任务继续接收并归还迟到租约，普通停用会检查这些未完成的任务。worker 启动失败或附件收集异常也要走清理路径，见共享仓 `tests/test_runner_lifecycle.py`。

## 运行环境确认与缓存

项目更新插件在[更新与切换](/developer/plugins/script-adapters/mfw/update.md)期间通过 Agent 环境服务预检和确认。预检发生在暂存目录，正式运行使用托管的实际项目视图。配置为运行前更新时，即使更新请求返回失败，也要检查仍在使用的版本。正常结束后同步到同组版本时，如需重新确认，管理器在结果汇总后回到可取消的流程执行。

[`maafw_agent_env/host/env_cache.py`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-agent-env/src/maafw_agent_env/host/env_cache.py) 检查 interface、依赖清单和锁文件、自带原生库版本、binding 记录以及宿主解释器身份。命中缓存还要求记录中的解释器和环境目录存在。它不校验每个文件的内容。环境损坏时先看 `runtime_check.describe_unusable_runtime` 的 ABI 检查和详细日志，必要时在编辑页强制重新准备。

## 限制

- 当前只支持 x64。项目自带的架构标识仍须与实际二进制匹配。
- 项目 agent 在首次运行时自行安装依赖，可能超出[连接预算](/developer/plugins/script-adapters/mfw/run.md#运行计划)。
- 手动装进项目自带解释器的包可能随全量更新被替换。需要长期保留的依赖应写入项目声明，详见[导入与载荷视图](/developer/plugins/script-adapters/mfw/import-and-payload.md)。
