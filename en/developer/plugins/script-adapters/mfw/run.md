# MFW runs

An automatic run has two selections. The host chooses the accounts when it accepts the queue. Each adapter later turns the selected account's task snapshot into a worker plan. If an account never ran, start with the first selection. If only one task is missing, inspect the second. See the [architecture overview](./architecture.md) for package boundaries.

## From queue to account

Suppose a queue selects A, B and C. While A runs, someone deletes B and adds D. The task view keeps the original order. The manager skips B and continues with C. D can be selected on the next run.

| Stage | Entry point | Responsibility |
| --- | --- | --- |
| L1, acceptance | [`_TaskManager._launch`](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/core/task_manager.py) | Capture the selected accounts, their order, names, parameters and original configuration references |
| L2, managed script | [`ScriptExpander._run_script`](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/task/script_expander.py) | Lock the script configuration, prepare downloads, acquire the script device and wait for adapter cleanup |
| L3, adapter | `expander.py` → `manager.py` → `account_run.py` | Check the project, lock and recheck each account, run its attempts and aggregate results |
| Runner service | [`RunnerServices.plan_start`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/host/services.py) | Create a plan job, borrow an environment, start the worker and collect its result and attachments |

All three adapters implement `UserExpander` and delegate the account loop to their own managers. For retries and accounting, follow the corresponding account class. These paths do not call the default `build_worker`.

| Adapter | Manager | Account class |
| --- | --- | --- |
| Generic MFW | [`MaaFWEmbeddedManager`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/manager.py) | [`MaaFWPluginAutoProxyTask`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/account_run.py) |
| M9A | [`M9AManager`](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/manager.py) | [`M9AAccountRun`](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/account_run.py) |
| MSS | [`MSSManager`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MSS-Adapter/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/manager.py) | [`MSSAccountRun`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MSS-Adapter/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/account_run.py) |

The manager calls [`resolve_user` and `can_run_user`](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/task/user_expander.py) for the initial selection. While waiting for the exclusive lock and again after acquiring it, `_current_owner` checks identity, enabled state and remaining days. Replacing the configuration object invalidates the selection even when its UUID stays the same.

An account bound to `@parent` borrows the L2 device handle. For an independent binding, `_select_account_game` uses the task root UID to request a subscription. An unbound account can receive `None`. After the last attempt and required cleanup, `_release_account_game` releases only the account's own subscription and unlocks its configuration. An unsubscribe failure marks that account and the aggregate result as failed while allowing later accounts to run.

## Task snapshot and plan

`Task.TaskSnapshot` stores a JSON string. The following example shows two instances of a task after decoding.

```json
{
  "taskOrder": ["Daily", "Daily__MAS_DUP__a3b4"],
  "taskChecked": { "Daily": true, "Daily__MAS_DUP__a3b4": false },
  "taskOptions": { "Daily": { "Mode": "Normal" } },
  "globalOptions": { "Region": "CN" },
  "taskLabels": { "Daily__MAS_DUP__a3b4": "Backup" },
  "taskSchedules": { "Daily": { "weekdays": [1, 3, 5] } },
  "keepUnchecked": true
}
```

The first instance runs on Monday, Wednesday and Friday. The unchecked copy stays visible. Labels affect display only. Instance IDs distinguish copies, while daily, weekly and monthly limits apply to the underlying task name. Importing another account's queue leaves global settings and credentials behind. See [shell imports and issue reports](./shell-import-and-issue-report.md).

[`build_maafw_run_plan`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/runner/run_plan.py) combines the selected controller, resources, tasks and options. When supplying explicit task IDs, pass `global_options` as well. Pipeline overrides merge nested objects recursively and replace arrays and scalars. [`MaaFWPlanRules`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-interface/src/maafw_interface/interface/plan_rules.py) carries adapter-specific exclusions, fatal and nonfatal entries, and strings that must stay empty. The preview and execution paths should use the same rules.

## Worker and retries

The adapter uses the `maafw.runner.v1.plan_*` operations to start, poll, stop and close a job. [`MaaFWPlanRun`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-runner/src/maafw_runner/host/plan_run.py) borrows a [runtime environment](./runtime-env.md) and starts `python -m maafw_runner.core.runner.worker`. The encoded job travels over standard input. On Windows, events normally use a named pipe. Standard output provides a fallback. The account receives a structured `MaaFWRunResult` when the worker returns a result.

- `Run.RunTimeLimit` defaults to 120 minutes per plan attempt. Preparatory tasks share a separate budget of the same length. The worker receives a deadline. The host allows another 90 seconds for it to stop and return a result.
- `Run.TaskTimeLimit` defaults to 45 minutes per task. Per-name overrides take precedence and zero removes this limit. `Run.LoopGuard` defaults to enabled. Repeated actions and stable recognition fingerprints can trigger a loop stop. Use the time limit for stalls with no actions.
- `Run.RunTimesLimit` defaults to three attempts including the first. For retry omissions, compare `completedTasks`, the period records and the entry sets in [M9A](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/rules.py) or [MSS](https://github.com/AUTO-MAS-Project/AUTO-MAS-MSS-Adapter/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/rules.py). A pipeline `StopTask` reported as successful by the framework may put the same name in both `completedTasks` and `projectStoppedTasks`. Check both before interpreting a completion.
- A maintenance signal skips the affected account and subsequent accounts on the same resource. A required client update fails the affected account without retrying it.

## Cancellation and queue completion

A device subscription, a runtime lease and a project reservation have different owners. The runner returns the lease after worker cleanup. Kit's [`release_run_reservation`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/services.py) coordinates process exit and pending repairs. If cleanup or exit cannot be confirmed, the project may stay reserved to prevent concurrent writes.

The host distinguishes three outcomes when deciding whether any account was eligible.

| Stage | Report | Effect |
| --- | --- | --- |
| A project is busy or preparation ends before account dispatch | No report | The host rechecks the selected accounts against their original identities and current configuration. A busy project alone does not invalidate an account. |
| The initial filter found no runnable accounts, or dispatch has started but no account has passed the locked check | `report_account_admission(False)` | The displayed list alone cannot trigger a queue completion action. |
| The locked account passes the identity and eligibility checks | `report_account_admission(True)` | Admission is recorded before device acquisition. Later device or execution failures do not undo it. |

For shutdown or restart questions, inspect `ScriptExpander._has_runnable_accounts` and `final_task`. If an explicit selection is unavailable and no other account in the queue is runnable, the host skips the power action. Cancellation, L2 errors and active environment changes also suppress it. Regression tests live in each adapter's `tests/test_account_handoff.py` and `tests/test_account_cleanup.py`, and the host's `tests/task/test_maafw_queue_power.py`.
