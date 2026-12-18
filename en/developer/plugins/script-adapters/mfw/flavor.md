# Adapter Differences and Extensions

Generic MFW, M9A and MSS are independent plugins. They share project, environment and execution services. Each adapter decides how to turn account settings into a run plan. Use this comparison alongside [Develop an MFW Adapter](./develop.md) when deciding where a new rule belongs.

| Question | Generic MFW | M9A | MSS |
|---|---|---|---|
| Which projects are accepted? | Projects using the common ProjectInterface format | Projects matching the M9A identity checks | MaaStellaSora and recognized derivatives |
| What determines task order? | The project preset and the user’s queue | The adapter inserts startup, account switching and shutdown | The adapter applies plan settings and event status |
| Is there an adapter-specific plan table? | No | No | `MSSPlanConfig` |
| What changes on retry? | Period filters run again | `M9A_SKIP_ON_RETRY` also filters completed tasks | `MSS_SKIP_ON_RETRY` also filters completed tasks |

## Distinguish projects, scripts and tasks

Project identity determines whether an adapter will accept an import. The managed script’s type determines which plugin owns the configuration. Importing an M9A project into a generic MFW script does not turn it into an M9A script. Select the corresponding type when creating a managed script to use its specific behavior. See [Import and Payload](./import-and-payload.md) for version and channel grouping.

Three identifiers matter when arranging tasks.

- `entry` identifies the project operation. Use it to recognize an account switch even when the display label changes.
- `name` identifies the task in the project. Period records and per-task time limits use this name.
- An instance ID distinguishes multiple copies of the same task in a queue. The first instance normally uses the task name. Further copies carry a suffix. Keep selection, options and scheduled days tied to the instance.

This example uses only the [interface models and helpers](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/interface/models.py#L750-L783). Keep `second` when setting options for the second copy. Resolve the name when looking up project rules.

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

## Generic MFW

The [account execution path](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/account_run.py#L1000-L1054) inspects the snapshot for tasks and options invalidated by a project update. It then builds the plan from the controller, resource, preset and eligible instances. It applies `EMPTY_PLAN_RULES`. Account switching in M9A and event scheduling in MSS belong to their respective adapters.

The local day of the week determines eligibility when the adapter first builds the plan. Period completion records use UTC+4. A retry applies period filters to the original base plan. Crossing midnight during a retry does not change the original selection of scheduled days. See [Execution](./run.md) for device handling and execution.

## M9A

### Project identity and managed tasks

The [project matcher](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/rules.py#L108-L136) accepts any one of these case-insensitive matches.

- `mirrorchyan_rid` equals `M9A`.
- `github` points to `MAA1999/M9A`.
- `name` equals `m9a`.

[managed.py](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/managed.py#L56-L82) identifies three managed tasks by `entry`. At runtime, [arrange_m9a_queue](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/arrange.py#L44-L139) removes these tasks and their options from the current selection. If other tasks remain, it inserts the managed operations supported by the project.

| Entry | Position | When it is inserted |
|---|---|---|
| `StartUp` | First | The project declares a startup task. |
| `SwitchAccount` | Immediately after startup, or first if startup is absent | The effective resource is the official server (`官服`), `Run.LoginMode` is not `Mas` and the account is nonempty. The adapter writes the account to the first field of the first input option. |
| `Close1999` | Last | The project declares a shutdown task. |

A queue containing only managed tasks will not start the game just to close it. Resolve the effective resource from the selected controller before checking switching support. An empty `Info.Resource` can still resolve to a supported resource.

### Saving an existing queue with account switches

The [save path](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/config_hooks.py#L41-L135) and execution path share the switching criteria. A switch counts when it is selected and its target account is nonempty. Count instances even when their text is identical.

| Effective switches | When saving | When running |
|---|---|---|
| None | Remove residual managed tasks and preserve the account field. | Decide whether to add a switch based on `Info.Id` and the effective resource. |
| One | Move its target into `Info.Id` and remove the instance. If a different nonempty account was already there, preserve it in the notes. | An existing queue awaiting normalization uses the one explicit target first. |
| Two or more, switching supported | Preserve the switch entries across ordinary edits. Saving does not append another note about splitting accounts. | Raise `M9ASplitRequiredError` until the user splits the entries into separate accounts. |
| Two or more, switching unsupported | Remove the managed tasks without picking a target on the user’s behalf. | Do not dispatch a switch. |

### Login, client updates and failures

`Run.LoginMode` defaults to `Project`. With `Mas`, the [Bilibili login path](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/login.py#L835-L900) requires ADB, the Bilibili resource, the corresponding client `com.shenlan.m.reverse1999.bilibili` and the full nickname in `Info.Id`. The adapter matches and rechecks the nickname in login history. It does not verify the game UID. Automatic handling of the privacy prompt and the “正常进入” prompt requires the global `IfAgreeBilibili` setting. Ambiguous matches must not trigger a tap.

For nickname matching, the adapter keeps only Han characters, ASCII letters and digits on both sides, then compares the full strings case-sensitively. After selecting an account, the adapter returns `M9AStartupTask`. The account executor checks that the first entry is the public `StartUp` operation and passes the remaining login deadline to the runner. Login counts as successful only after that task finishes. In an ordinary plan, switching failure ends the attempt and a failure to close the game is nonfatal. The special first-task check applies during the login handoff.

`Run.GameUpdateMode` controls [official game client updates](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/game_update.py#L147-L302) separately from [MFW project updates](./update.md). The default is `Off`. `Check` asks for a manual update when necessary. Only `AutoInstall` downloads and installs the package. The check applies to the official resource and `com.shenlan.m.reverse1999`. Download and installation each have a 60-minute limit. If the installed `versionCode` exceeds the official package’s value, the adapter skips that update, suggests checking the original installation channel and continues the run.

Keep the following [M9A rules](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/rules.py#L45-L114) when reusing generic functionality.

- Five minigames require manual navigation and are unavailable for unattended selection. Their entries are `8bit`, `CritterCrash`, `MusesBoxStartParty`, `PreStormProtocolStart` and `CompleteInduction`.
- An empty “兑换码” field under “自定义兑换码” must not fall back to the literal placeholder “占位”. Other inputs retain the interface defaults.
- “自动深眠” and “自动醒梦” each default to 60 minutes. A saved override table takes precedence, including an explicitly cleared `{}`.

## MSS

### Project identity and plan tables

The [project matcher](https://github.com/AUTO-MAS-Project/AUTO-MAS-MSS-Adapter/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/rules.py#L49-L121) accepts `SSAH` as the `mirrorchyan_rid`. It also accepts a project or GitHub repository name equal to `MaaStellaSora` or beginning with `MaaStellaSora-`. This includes `MaaStellaSora-Personal`. It excludes `MaaStellaSoraX` and a GitHub organization URL without a repository. Sharing the adapter leaves the projects’ update sources separate.

`Info.PlanMode` defaults to `Fixed`, which uses the queue’s settings for the bounty trial (`悬赏试炼`). Selecting a plan stores the UID of an `MSSPlanConfig`. [plan_slot](https://github.com/AUTO-MAS-Project/AUTO-MAS-MSS-Adapter/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/config_view.py#L381-L405) retrieves the current slot’s `Key`. An unavailable plan, an empty stage or a stage that the project has removed leaves the queue settings intact. The current slot is calculated in UTC+4.

| `Info.Mode` | Slot selection |
|---|---|
| `ALL` | Use `ALL.Key`. |
| `Weekly` | Use today’s weekday group, such as `Monday.Key`. |
| `Rotate` | Choose `DayN.Key` using `date.toordinal() % RotateDays + 1`. The cycle length is 1 to 31 days. |

### Apply the plan before checking events

The [account executor](https://github.com/AUTO-MAS-Project/AUTO-MAS-MSS-Adapter/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/account_run.py#L914-L1005) runs `mss_arrange_head` on a worker thread. If event data is needed, it queries the calendar once on the event loop, then passes the result to `mss_arrange_tail` on a worker thread. Both stages use the adapter’s [queue functions](https://github.com/AUTO-MAS-Project/AUTO-MAS-MSS-Adapter/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/arrange.py#L75-L302).

1. **Bounty trial** uses `战斗_入口`. A valid plan can supply a missing trial even when the original queue has no selected tasks. If several copies exist, only the first receives the plan settings. The adapter applies the stage, skip-difficulty switch, difficulty, consume-all-energy switch and fight count where the project supports those options. It does not restore an instance excluded by selection or schedule.
2. **Event quick battle** uses `活动快速战斗_入口`. `Info.IfActivityFirst` defaults to enabled and controls automatic insertion. An existing event task still triggers a calendar check. An empty selection with no plan returns immediately without a query.
3. **Tower** uses `星塔_入口_agent`. All tower instances move to the end in their original relative order.

| Calendar result | Event task already present | Event task missing |
|---|---|---|
| `True` | If a trial is present, move the event tasks before its first instance. | If event priority is enabled and the task is eligible, insert it before the trial, or before the tower if there is no trial. |
| `False` | Remove the event tasks for this run unless that would empty the queue. | Leave the task out. |
| `None` | Keep the user’s selection. | Leave the task out because event status is unknown. |

`None` means that the calendar could not establish event status. If the query raises an exception instead, plan construction reports a failure. The following example passes an explicit calendar result to test ordering offline with the interface library and MSS adapter installed.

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

## Verify retries and new rules

M9A and MSS filter tasks completed during the current run by explicit `entry` lists. New tasks remain eligible for retry by default. M9A’s managed tasks and the MSS login task may still be necessary on a retry. Include multiple instances of one task when testing execution order, completion counts and period records.

A project may stop an operation before its work is complete. On some `StopTask` paths, the [current runner](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/core/runner/runner.py#L3906-L3928) puts the same task in `completedTasks` and `projectStoppedTasks`. If a project guard prevents later tasks from running, inspect both fields and the retry plan. See [issue #2564](https://github.com/AUTO-MAS-Project/AUTO-MAS/issues/2564).

For a new rule, test matches, nonmatches and duplicate instances against a minimal project model. Then verify persistence, cancellation and retries with a real account. For process or dependency changes, check the worker boundary in [Runtime Environment](./runtime-env.md). Keep managed tasks, reasons for unavailable options and plan references visible in the [adapter panels](./frontend.md).
