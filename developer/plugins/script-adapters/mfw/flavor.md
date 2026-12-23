# 专项差异与扩展

通用 MFW、M9A、MSS 是三个独立插件。它们共享项目、环境与执行服务，各自决定如何把用户配置转换成运行计划。这里比较[当前草稿的接入方式](/developer/plugins/script-adapters/mfw/develop.md)，帮助你判断一条新规则应放在哪里。

| 问题 | 通用 MFW | M9A | MSS |
|---|---|---|---|
| 接受哪些项目 | 按通用 ProjectInterface 读取 | 校验 M9A 身份 | 校验 MaaStellaSora 及其衍生项目 |
| 谁编排账号任务 | 项目预设和用户队列 | 专项补入启动、切号、关闭任务 | 专项按计划表和活动状态调整队列 |
| 是否有专项计划表 | 无 | 无 | `MSSPlanConfig` |
| 重试时还考虑什么 | 再次应用周期过滤 | 另按 `M9A_SKIP_ON_RETRY` 过滤已完成任务 | 另按 `MSS_SKIP_ON_RETRY` 过滤已完成任务 |

## 区分项目、托管和任务

项目标识决定某个专项能否接受导入。托管类型决定由哪个插件管理配置。_例如，用通用 MFW 创建的托管即使导入了 M9A 项目，也不会因此自动换成 M9A 专项。_ 要使用专项行为，创建托管时就应选对应类型。项目版本和渠道的归组另见[导入与载荷视图](/developer/plugins/script-adapters/mfw/import-and-payload.md)。

任务编排中还有三种不同的标识。

- `entry` 是项目的执行入口。判断“这是切换账号吗”应查入口，显示名翻译后仍可识别。
- `name` 是项目任务名。周期记录和按任务设置的时限使用任务名。
- 实例 ID 区分队列里同一任务的多份配置。首份通常沿用任务名，重复实例另有后缀。勾选状态、选项和运行日要跟着实例。

_以下例子只使用[接口库的模型和辅助函数](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/interface/models.py#L750-L783)。_ 在第二个实例上设置选项时要保留 `second`，查项目规则时再解析回任务名。

```python
from maafw_interface.interface.models import (
    MaaFWInterface,
    build_duplicate_task_id,
    resolve_task_instance_name,
    task_name_for_entry,
)

project = MaaFWInterface.model_validate({
    "interface_version": 2,
    "name": "Example",
    "task": [{"name": "Daily", "entry": "CollectReward"}],
})
name = task_name_for_entry(project, "CollectReward")
assert name == "Daily"
second = build_duplicate_task_id(name, "2")
assert second != name
assert resolve_task_instance_name(second, {name}) == name
```

## 通用 MFW

[通用账号执行流程](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/account_run.py#L1000-L1054)先检查快照，识别项目更新后失效的任务和选项，再按控制器、资源、预设及本轮可用实例构建计划。它使用 `EMPTY_PLAN_RULES`，没有 M9A 的切号规则，也不检查 MSS 的活动排期。

运行日与周期完成是两道判断。实例今天是否运行，按本机星期在首次建计划时确定。周期完成记录按 UTC+4 处理。重试从本轮的基础计划重新做周期过滤，跨午夜也不会把另一天的运行日选择混入本轮。设备与实际执行见[运行](/developer/plugins/script-adapters/mfw/run.md)。

## M9A

### 项目识别与受管任务

[项目判据](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/rules.py#L108-L136)接受下列任意一项匹配，比较时忽略大小写。

- `mirrorchyan_rid` 为 `M9A`。
- `github` 指向 `MAA1999/M9A`。
- `name` 为 `m9a`。

[managed.py](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/managed.py#L56-L82) 用 `entry` 标识三种受管任务。运行时，[arrange_m9a_queue](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/arrange.py#L44-L139) 先从本轮选中项和选项中剔除这些任务。若仍有普通任务，再按项目提供的入口重建首尾。

| 入口 | 插入位置 | 处理条件 |
|---|---|---|
| `StartUp` | 队首 | 项目声明了启动任务。 |
| `SwitchAccount` | 紧跟启动任务，缺启动任务时放在队首 | 生效资源为官服、`Run.LoginMode` 不是 `Mas`，且账号非空。账号写入切号任务第一个输入型选项的首个字段。 |
| `Close1999` | 队尾 | 项目声明了关闭任务。 |

只勾选了受管任务时，剔除后没有普通任务，不会专门启动再关闭游戏。判断资源用控制器选择后的生效值，不能直接把留空的 `Info.Resource` 当成不支持切号。

### 保存时遇到旧切号任务

[保存入口](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/config_hooks.py#L41-L135)和运行时共用切号判据。有效切号实例须同时满足已勾选和目标账号非空。一个实例代表一个目标，即使内容相同也要按实例计数。

| 有效切号数 | 保存行为 | 运行行为 |
|---|---|---|
| 0 | 移除残留的受管任务，保留已有账号字段。 | 根据 `Info.Id` 和资源判断是否补切号。 |
| 1 | 把目标收进 `Info.Id`，移出队列。原账号不同且非空时写入备注。 | 若队列尚未整理，优先使用其中的唯一目标。 |
| 至少 2，支持切号 | 保留切号项，保存时不追加拆分备注，普通编辑不能静默删掉这些实例。 | 报 `M9ASplitRequiredError`，先拆成多个账号。 |
| 至少 2，不支持切号 | 移除受管任务，不替用户选一个目标。 | 不下发切号任务。 |

### 登录、更新和失败判定

`Run.LoginMode` 默认为 `Project`。选择 `Mas` 时，[B 服登录流程](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/login.py#L835-L900)需要 ADB、B 服资源、对应客户端 `com.shenlan.m.reverse1999.bilibili` 和 `Info.Id` 中的完整昵称。它在登录记录中匹配并复核昵称，不校验游戏 UID。遇到隐私提示或“正常进入”提示时，自动操作受全局 `IfAgreeBilibili` 开关限制。同名或识别结果有歧义时不能直接点击。

匹配昵称时，双方都只保留汉字、ASCII 英文字母和数字，再做区分大小写的完整匹配。选定账号后返回 `M9AStartupTask`。账号执行器检查计划首项是否为公开的 `StartUp`，把剩余登录时限交给运行器。首项完成才记为登录成功。普通计划中切号失败会结束本轮，关闭游戏失败按非致命收尾处理。这两个判据和登录交接期间的首项失败处理各自独立。

`Run.GameUpdateMode` 控制[官服游戏客户端更新](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/game_update.py#L147-L302)，与 [MFW 项目更新](/developer/plugins/script-adapters/mfw/update.md) 分开。`Off` 是默认值，`Check` 在需要更新时提示手动处理，`AutoInstall` 才下载安装。仅检查官服资源和 `com.shenlan.m.reverse1999`，下载、安装各限 60 分钟。若本机 `versionCode` 高于官网包，跳过无法覆盖的更新，提示检查原渠道并继续托管。

还有三处容易在复用通用逻辑时遗漏的[专项规则](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/rules.py#L45-L114)。

- 五个需要手动定位的小游戏不供无人值守选择，分别是 `8bit`、`CritterCrash`、`MusesBoxStartParty`、`PreStormProtocolStart` 和 `CompleteInduction`。
- “自定义兑换码”的“兑换码”输入为空时不使用字面量“占位”。其他正常输入仍按接口定义回落。
- “自动深眠”和“自动醒梦”默认各 60 分钟。用户已保存的覆盖表优先，包括主动清空后的 `{}`。

## MSS

### 项目与计划表

[项目判据](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-mss/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/rules.py#L49-L121)接受 `mirrorchyan_rid` 为 `SSAH`，或项目名、GitHub 仓库名为 `MaaStellaSora` 或以 `MaaStellaSora-` 开头。`MaaStellaSora-Personal` 符合，`MaaStellaSoraX` 和只有组织名的地址不符合。识别为同一专项不改变各自的更新来源。

`Info.PlanMode` 默认取 `Fixed`，悬赏试炼沿用队列里的选项。选择计划表后，字段保存 `MSSPlanConfig` 的 UID。[plan_slot](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-mss/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/config_view.py#L381-L405) 取当天槽位的 `Key`。引用失效、没有关卡或项目已移除该关卡时，保留队列设置。槽位按 UTC+4 计算。

| `Info.Mode` | 取值规则 |
|---|---|
| `ALL` | 使用 `ALL.Key`。 |
| `Weekly` | 使用当天的星期分组，_例如 `Monday.Key`。_ |
| `Rotate` | 按 `date.toordinal() % RotateDays + 1` 取 `DayN.Key`，轮换天数为 1 至 31。 |

### 先套计划，再判断活动

[账号执行器](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-mss/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/account_run.py#L914-L1005)在工作线程运行 `mss_arrange_head`，需要活动排期时回到事件循环查询一次，再把结果交给工作线程中的 `mss_arrange_tail`。两段均使用[专项编排函数](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-mss/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/arrange.py#L75-L302)。

1. **悬赏试炼**使用 `战斗_入口`。有效计划可补入队列中缺少的悬赏试炼，即使原本没有选中任务。手动排了多份时只改第一份。关卡、是否跳过难度、难度、是否耗尽干劲和次数按项目支持的选项写入。未勾选或不在运行日的实例不因计划表而自动补回。
2. **活动快速战斗**使用 `活动快速战斗_入口`。`Info.IfActivityFirst` 默认开启，控制的是是否自动补入。用户已经加入的活动任务仍会检查排期。没有可执行任务也没有计划时直接返回，不额外查询。
3. **爬塔**使用 `星塔_入口_agent`。最后把全部爬塔实例移到队尾，保持它们之间的顺序。

| 排期结果 | 队列已有活动任务 | 队列缺少活动任务 |
|---|---|---|
| `True` | 有悬赏试炼时，移到首个悬赏试炼之前。 | 开启活动优先且未排除时补入，排在悬赏试炼前。没有悬赏试炼时排在爬塔前。 |
| `False` | 本轮去掉活动任务。若移除后队列为空，保留原任务。 | 不补入。 |
| `None` | 保留用户安排。 | 不猜测活动状态，不补入。 |

`None` 表示没有可靠排期。查询本身抛出异常时会报告计划构建失败。下例在安装了接口库及 MSS 专项的环境中直接传入排期结果，可以离线验证顺序。

```python
from maafw_interface.interface.models import MaaFWInterface
from mss_adapter.arrange import mss_arrange_head, mss_arrange_tail
from mss_adapter.rules import ACTIVITY_ENTRY, CLIMB_ENTRY, TRIBULATION_ENTRY

project = MaaFWInterface.model_validate({
    "interface_version": 2,
    "name": "MaaStellaSora",
    "task": [
        {"name": "Tower", "entry": CLIMB_ENTRY},
        {"name": "Daily", "entry": TRIBULATION_ENTRY},
        {"name": "Event", "entry": ACTIVITY_ENTRY},
    ],
})
messages = []
state = mss_arrange_head(
    project, ["Tower", "Daily"], {},
    excluded_ids=frozenset(), plan_key=None, if_activity_first=True, log=messages.append,
)
assert state.probe_needed
ids, _ = mss_arrange_tail(state, True, interface_model=project, log=messages.append)
assert ids == ["Event", "Daily", "Tower"]
```

## 复核重试与新增规则

M9A 和 MSS 都按明确列出的 `entry` 过滤本次运行中已经完成的任务，新增任务默认保留重试机会。M9A 的受管任务、MSS 的登录任务需要在重试中重新考虑。测试应包含同名多实例，并分别断言计划顺序、完成份数和周期写回。

注意区分“项目主动停止任务”和“任务确实完成”。[当前运行器](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/core/runner/runner.py#L3906-L3928) 在部分 `StopTask` 路径中会同时填入 `completedTasks` 和 `projectStoppedTasks`。若项目保护逻辑拦停了尚未执行的后续任务，应同时检查两个字段和重试计划。相关边界见 [#2564](https://github.com/AUTO-MAS-Project/AUTO-MAS/issues/2564)。

新增规则时，先用最小项目模型覆盖命中、未命中和重复实例，再用真实账号验证保存回读、取消和重试。改动涉及进程与依赖时，继续核对[运行环境](/developer/plugins/script-adapters/mfw/runtime-env.md)中的 worker 边界。面板需要同步展示受管任务、不可选原因和计划引用，见[前端与交互](/developer/plugins/script-adapters/mfw/frontend.md)。
