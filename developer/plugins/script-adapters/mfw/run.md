# 运行

自动代理有两份容易混淆的名单。宿主在受理时确定本轮有哪些账号。专项在轮到某个账号时，再把它的任务快照解析为运行计划。排查“账号没跑”先看前者，排查“账号跑了但少做了一项”先看后者。各包的边界见[总体架构](/developer/plugins/script-adapters/mfw/architecture.md)。

## 从队列到账号

假设队列选了 A、B、C。A 运行时用户删除了 B，又新建了 D。任务页仍按 A、B、C 展示。轮到 B 时会跳过它，接着运行 C。D 要等下一轮受理才有机会进入名单。

| 层级 | 代码入口 | 职责 |
| --- | --- | --- |
| L1 受理 | [`_TaskManager._launch`](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/core/task_manager.py) | 按选择范围建立托管、账号运行节点，保留顺序、名称、参数及原配置引用 |
| L2 托管 | [`ScriptExpander._run_script`](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/task/script_expander.py) | 锁定托管、准备预下载、订阅托管设备，创建专项执行器并等它收尾 |
| L3 专项 | 各适配器的 `expander.py` → `manager.py` → `account_run.py` | 检查项目，逐账号取锁、复核、选择设备，执行账号流程并汇总 |
| 运行服务 | [`RunnerServices.plan_start`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/host/services.py) | 创建计划作业，借用环境，启动独立 worker，收集结果与附件 |

三个专项各自实现 `UserExpander`，都把已受理的运行节点交给脚本级管理器。查找重试、计次和收尾时，从下表进入对应的账号执行类。这条路径没有调用默认的 `build_worker`。

| 专项 | 管理器 | 账号执行类 |
| --- | --- | --- |
| 通用 MFW | [`MaaFWEmbeddedManager`](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/manager.py) | [`MaaFWPluginAutoProxyTask`](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/account_run.py) |
| M9A | [`M9AManager`](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/manager.py) | [`M9AAccountRun`](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/account_run.py) |
| MSS | [`MSSManager`](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-mss/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/manager.py) | [`MSSAccountRun`](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-mss/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/account_run.py) |

管理器通过 [`UserExpander.resolve_user` 和 `can_run_user`](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/task/user_expander.py) 核对账号身份并初筛。等待账号排他锁期间和取锁成功后，`_current_owner` 会重新检查对象身份、启用状态和剩余天数。即使 UUID 相同，配置对象已替换也要跳过。展示名称取自已受理的节点，软删除后不再读旧配置的名称。

账号选择 `@parent` 时直接借用 L2 持有的设备句柄。独立绑定由 `_select_account_game` 用同一任务根的 UID 调用 `acquire_configured_device`，未绑定时允许传入 `None`。设备任务按实际句柄派发。账号的全部尝试及必要收尾完成后，`_release_account_game` 只退订本账号取得的票据，最后解账号锁。普通退订失败会把本账号和汇总标为异常，其余账号仍可执行。托管设备由 L2 在专项结束后归还。

## 任务快照

账号的 `Task.TaskSnapshot` 是保存队列及选项的 JSON 字符串。_以下是解析后的示例，假设项目中存在名为 `Daily` 的任务。_

```json
{
  "taskOrder": ["Daily", "Daily__MAS_DUP__a3b4"],
  "taskChecked": { "Daily": true, "Daily__MAS_DUP__a3b4": false },
  "taskOptions": { "Daily": { "Mode": "Normal" } },
  "globalOptions": { "Region": "CN" },
  "taskLabels": { "Daily__MAS_DUP__a3b4": "备用日常" },
  "taskSchedules": { "Daily": { "weekdays": [1, 3, 5] } },
  "keepUnchecked": true
}
```

- `taskOrder`、`taskChecked` 和 `taskOptions` 分别记录实例顺序、勾选状态和选项。第一份沿用任务名，之后使用 `<任务名>__MAS_DUP__<随机后缀>`。解析时先用完整字符串匹配任务名，避免把任务名自带的分隔符当作副本标记。
- `keepUnchecked` 为真时，取消勾选的实例留在队列供用户再次启用。_示例中的第二份不运行，`taskLabels` 只给它起显示名，不影响项目更新匹配或执行时的任务名。_
- `taskSchedules` 按实例保存本机运行日，ISO 星期 1 至 7 对应周一至周日。_示例中的第一份仅在周一、三、五运行。_ 七天全选、空表或无效值按不限制处理。
- MFAA 的 `repeatable`、`repeat_count` 和同名任务可以展开为重复实例，上限 99。工作进程接收按顺序展开的计划，每个实例单独处理失败。
- 每日、每周、每月仅一次按**任务名**记账。同一轮内同名的周期任务最多安排一次，见 [`filter_period_once_tasks`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/runner/plan_transforms.py)。
- 项目改名或删除任务后，队列里保留失效项，运行时跳过并写入总览。其余任务成功仍可显示完成，代理报告会标出失效任务并将该账号计入未完成。

## 全局选项

`global_option` 和其 case 下的子选项按账号存入 `globalOptions`。判断一个选项是否**只属于全局**时，要查看所有资源和控制器的引用。只看当前选择会误把其他资源引用的任务选项当作纯全局值。

| 选项来源 | 读取和保存 |
| --- | --- |
| 只属于全局 | 读取全局表。保存时由 [`mirror_global_options_to_tasks`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/interface/task_config.py) 同步至任务实例，便于兼容按任务读取的配置 |
| 任务、控制器或资源也引用 | 按任务各存一份，对应任务的值生效 |
| 全局表里缺值或值无效 | 优先从队列里已勾选、带合法值的实例恢复 |
| 专项自行整理实例顺序 | 建计划时同时传入 `global_options`，否则全局选项可能回退到项目默认值 |

## 预设、自定义模板与导入

快照为空时按 `Task.SelectedPreset` 应用项目预设。应用预设会直接替换队列。套用模板、导入同托管其他账号队列时清空预设选择，避免以后误套预设。

- 自定义模板存放在托管级 `Task.Templates`，同一托管的账号共用，不写入项目目录。执行端只读取账号快照。
- 保存模板去掉失效、受管任务及密码值。同名不覆盖。模板中部分任务失效时显示数量，全部失效时仍可删除。
- 从同托管其他账号导入时，保留当前账号的前置任务，跳过失效及受管任务，不带入密码值或全局选项。
- 外壳导入返回实际保存的队列。共享 Kit 的 `snapshot_privacy` 隐藏口令和旧密文，面板根据 `maskedGlobalInputs` 区分隐藏原值与用户主动清空。详见[外壳配置导入与问题包](/developer/plugins/script-adapters/mfw/shell-import-and-issue-report.md)。

## 运行计划

专项根据项目接口、控制器、资源和账号选项构建计划。共享解析库的 [`run_plan.py`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/runner/run_plan.py) 提供 `resolve_run_selection` 和 `build_maafw_run_plan`。

1. 运行、预览与保存时沿用同一套控制器和资源选择规则。托管资源留空时按控制器回落。
2. `deep_merge_pipeline_override` 逐层合并对象，数组和标量由后值覆盖。_比如两个选项分别修改同一节点的识别参数和动作参数，两组字段都要保留。_
3. select 忽略私有扩展 `default`。字符串输入留空时通常回落到项目接口的默认值，专项可通过 `no_default_fallback_inputs` 指定需下发空串的字段。数字或布尔输入无效时跳过相应覆盖并告警。多选数量不满足 `min_count` 或 `max_count` 时抛出 `MaaFWCheckboxCountError`。
4. 保存过的 case 在项目更新后失效时，`describe_stale_option_values` 生成提示，运行计划回退到可用默认值。缺少导入文件或扫描目录时查看加载告警。扫描目录链接越出项目时跳过该选项，越界导入仍会被拒绝。
5. ProjectInterface 的 `agent.timeout` 只影响连接预算。正数 `T` 按 `max(T, 36) + 30` 秒计算，未填、零或负数按 600 秒。连接后仍受任务和本次计划时限约束。非数字的固定 `agent.identifier` 会加实例后缀，数字端口保留原值。

## 启动 worker 并收集结果

专项通过 `maafw.runner.v1.plan_*` 的 `start`、`poll`、`stop`、`close` 操作提交、轮询、停止和关闭作业。[宿主进程内的 `MaaFWPlanRun`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/host/plan_run.py) 通过 Agent 环境服务借用[运行环境](/developer/plugins/script-adapters/mfw/runtime-env.md)。

1. runner 使用选定解释器启动 `python -m maafw_runner.core.runner.worker`，通过**标准输入**发送编码后的 job。入口 [`worker.py`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/core/runner/worker.py) 在收到单个路径参数时也能读取并清除兼容 job 文件。正常启动不需要在磁盘上寻找 job。
2. Windows 优先通过独立命名管道传回事件。管道初始化失败或平台不支持时由标准输出承载协议事件。标准错误流单独收集。worker 连上控制器后会先尝试截图，避免项目在第一项任务中读到空的 `cached_image` 或无效的分辨率。
3. 运行记录用于呈现过程。worker 结束时通过结果事件返回 `MaaFWRunResult`，专项收到结果后按 `completedTasks` 处理周期记账，再判断本次尝试。强制结束或崩溃可能拿不到完整结果，不能仅凭日志行推断任务已记账。
4. 对于项目 pipeline 的 `StopTask`，当前 runner 在框架判成功的路径上会把任务同时放进 `completedTasks` 和 `projectStoppedTasks`。排查“日志显示被项目停止，但重试没有补跑”时，应同时检查两个字段、周期记录和专项的重试规则。整轮的 `MaaTaskerPostStop` 另行处理。

## 取消、清理与队列电源操作

取消时先区分三项独立的资源。设备票据由取得它的层级归还。运行环境租约由 runner 与 Agent 环境服务交接。项目目录的预约由共享 Kit 的 [`release_run_reservation`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/services.py) 协调。进程作用域已请求停止时，还要确认作用域清理、前置进程退出及相关修复作业结束。清理失败或退出未确认时会保留占用，避免两个作业同时写项目目录。

任务列表上有名字只代表已受理。队列结算时要区分三种情况。

| 阶段 | 上报结果 | 对队列的影响 |
| --- | --- | --- |
| 项目正在更新或准备阶段提前退出，还没派发账号 | 未上报 | 宿主按受理时的身份和当前配置复核指定名单。项目暂占不等于账号失效 |
| 初筛后无可运行账号，或开始逐个派发但还没有账号通过复核 | `report_account_admission(False)` | 仅展示候选名单不会触发队列完成动作 |
| 拿到账号锁，身份和资格复核通过 | `report_account_admission(True)` | 在申请账号设备前即记录准入。后续设备或执行失败不会撤销已发生的准入 |

排查关机、重启等完成动作时，查看 `ScriptExpander._has_runnable_accounts` 和 `final_task`。指定范围失效且整轮没有其他可运行账号时，宿主跳过电源操作。取消、L2 异常或环境变更期间也不会发出完成动作。可分别运行各专项的 `tests/test_account_handoff.py`、`tests/test_account_cleanup.py` 与宿主的 `tests/task/test_maafw_queue_power.py`，用模拟的电源调用检查结果。

## 时限

三种计时范围应分开看。前置任务共用一段时间预算。runner 每次接到一份运行计划时重新计算整轮截止时刻。worker 内再按单个任务计时。

| 范围 | 配置与单位 | 到期处理 |
| --- | --- | --- |
| 运行前设置 | `Run.RunTimeLimit`，分钟 | 当前尝试的全部前置任务共用预算，到期停止前置进程，不再启动下一项 |
| 一份运行计划 | `Run.RunTimeLimit`，默认 120 分钟 | runner 将截止时刻随 job 下发。worker 到期后尝试停止当前任务、截图并返回进度。宿主侧额外等待 90 秒，仍未退出时强制停止 |
| 单个任务 | `Run.TaskTimeLimit`，默认 45 分钟。按任务名的 `Run.TaskTimeLimitOverrides` 优先，0 表示不限 | 第一个任务或关键任务超时通常结束本轮。其他任务记失败并截图，确认停止生效后才继续，最多等 60 秒 |

专项通过 Kit 的 `run_settings.task_time_limits` 将分钟换算为秒。独立 worker 只消费 job 中的秒数。单任务超时和打转检测都会调用 `post_stop`，判断停止原因时要先检查本地触发的时限，否则会把一次任务超时当成项目要求中止整轮。

## 原地打转检测

三个专项的新建托管默认开启 `Run.LoopGuard`，已有显式设置继续生效。账号执行器把布尔值传给 worker。阈值及指纹计算见 [`loop_guard.py`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/core/runner/loop_guard.py)。

- 节点序列的周期最长 8 步，每轮都要有物理动作。Custom 与 DoNothing 不算物理动作。遇到纯等待轮次时重新计数。
- 最近 30 轮的识别指纹最多 4 种，单轮中位耗时不超过 20 秒。至少 100 轮且达到 5 分钟先预警，至少 200 轮且达到 10 分钟判定卡住。
- 命中后按单任务超时的规则收尾，保存 `loop` 截图。通知缺少识别或动作详情时，本次运行停用这项检测。纯等待仍靠单任务时限兜底。

节点豁免写在 `attach` 下，和联动信号的 `auto_mas` 同级。

```json
{
  "attach": {
    "auto_mas_loop_guard": false
  }
}
```

## 重试

`Run.RunTimesLimit` 在新建托管中默认为 3，包含首次尝试。专项依据 `judge_attempt` 等判定结果选择是否重试、是否重置客户端。

- 需要重启客户端时，只关闭由本次运行启动的游戏或模拟器，清理连接信息后再启动。每次尝试单独记录日志。账号级任务前后脚本各执行一次。
- 非周期任务通常重新运行。M9A 和 MSS 分别通过 [`M9A_SKIP_ON_RETRY`](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/rules.py) 和 [`MSS_SKIP_ON_RETRY`](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-mss/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/rules.py) 列出可跳过的 entry。先把完成结果中的任务名映射回 entry，再判断下一次计划。启动和登录类任务可能需要重做。
- 环境不可用、架构不符或命中停服维护、需要更新客户端等信号时，重复尝试通常没有意义。资源加载失败另走修复判断，清理旧载荷残留且视图确实切换后可额外尝试一次。

## 关键任务、收尾任务、不可选任务

解析库的 [`MaaFWPlanRules`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/interface/plan_rules.py) 用普通数据在预览和计划构建之间共享规则。专项提供自己的规则表，通用项目可以使用空表。具体编排见[专项规则与扩展](/developer/plugins/script-adapters/mfw/flavor.md)。

| 字段 | 键与效果 |
| --- | --- |
| `abort_round` | 以任务 entry 为键，将失败提示写入 `abortRoundMessage`。失败或单任务超时即结束本轮，再由账号执行类判断重试 |
| `nonfatal` | 以 entry 为键，将说明写入 `nonFatalMessage`。这类收尾任务失败、超时或打转时留证据，不单独触发整轮重试。用户停止、整轮超时、信号和游戏启动失败优先处理 |
| `unselectable` | 以 entry 为键，预览显示 `unselectableReason`。已有实例仍可删除，运行时在专项编排前剔除 |
| `no_default_fallback_inputs` | 以选项名和字段名组成的二元组指定留空时不套用默认值的字符串输入，_例如 M9A 的自定义兑换码_ |

## 停服维护与需要更新信号

项目在节点的 `attach.auto_mas` 中声明 `server_maintenance` 或 `client_update_required`，也可用对象把信号映射到 OCR 文本列表。两者同时匹配时优先判定维护。worker 在合并其他覆盖后强制启用信号节点。

- **停服维护**。当前账号记跳过，不扣次数，不重试。同一托管使用相同资源的后续账号直接跳过。
- **需要更新客户端**。当前账号判失败，不重试。其他账号可能使用不同设备，不连带跳过。

账号日志记录命中情况，收尾时按信号与资源汇总通知。全员因维护跳过时不重复发送代理结果汇总。

## 热键映射

Win32 控制器使用托管级 `Game.Hotkeys` 保存与默认值不同的 PI `hotkey` 设置。运行时托管设置优先，其次是任务快照和项目默认值。键位无效时仅回落对应字段并告警。编辑器检查每项支持的修饰键个数。

## PC 游戏启停

专项的 `account_run.py` 决定何时准备、重试和收尾。共享 runner 的 [`MaaFWDesktopGame`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/host/desktop_game.py) 依据 `Game.LaunchMode` 操作窗口和进程。

| 启动模式 | 如何取得窗口 | 关闭原则 |
| --- | --- | --- |
| `DirectExe` | 用 `Game.LaunchPath` 和启动参数启动或复用已有窗口 | 只关闭本次运行启动的进程 |
| `URL` | 用 `Game.URL` 拉起，并用 `Game.LaunchPath` 识别进程 | 同上，启动等待允许比 `Game.WaitTime` 更长 |
| `AttachOnly` | 接管项目或用户启动的窗口 | 仅在最终收尾时按 `Game.CloseMode` 处理 |

`AttachOnly` 下，`Script` 交给项目关闭，`OnFailure` 只在失败时兜底，`Always` 在最终收尾时兜底。运行前已经存在或不能确认启动时间的进程会保留。Unity 分辨率覆盖用于 `DirectExe` 和 `URL`。项目的 `pretask` 首次尝试时执行，重试时根据客户端是否还在判断是否重新执行。

## 截图、日志与打码

| 证据 | 排查用途 |
| --- | --- |
| `.worker.log` | runner 事件、worker 标准输出和标准错误。标记为详情的消息不在普通任务页展开 |
| `.maafw.log` | 本次运行新增的 MaaFramework 原生日志片段，复制时对已知密码打码 |
| `.project.log` | 项目 agent 自写日志的本次增量，按项目关联账号的已知密码处理 |
| 失败截图 | 各次尝试的截图留在历史附件，失败通知最多带 4 张。中途失败、最终成功时不推送失败截图 |

PI 中声明 `password: true` 的输入在账号快照里以带 `mas-dpapi:` 前缀的密文保存。[日志脱敏模块](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/run_redaction.py) 只替换已知且长度至少为 4 的密码值。更短的值、未声明的敏感项和项目原始 `debug/maafw.log` 可能仍含明文。提交问题包前请人工复查，见[外壳配置导入与问题包](/developer/plugins/script-adapters/mfw/shell-import-and-issue-report.md)。

## 回归入口

- 账号被替换、禁用、删除或剩余天数清零，先跑对应适配器的 `tests/test_account_handoff.py`。退订异常和重复取消看 `tests/test_account_cleanup.py`。
- 设备归属与队列完成动作看宿主的 `tests/task/test_maafw_game_contract.py` 和 `tests/task/test_maafw_queue_power.py`，后者会模拟电源操作。
- 环境借用、取消、日志写入线程和 worker 注销看共享仓的 `tests/test_runner_lifecycle.py`。运行测试前确认加载的包路径，避免把宿主锁定的插件和当前改动混在一起。
