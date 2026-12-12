# Frontend and interaction

Clearing a checkbox on an MFW account page changes the account's `Task.TaskSnapshot`. The entry keeps its position and options, so the user can enable it again later. This page traces that edit through the general adapter.

## Where a page comes from

MFW, M9A and MSS each ship their own Vue source and compiled assets. MFW and M9A provide script and account pages. [MSS also declares a plan page](https://github.com/AUTO-MAS-Project/AUTO-MAS-MSS-Adapter/blob/8db723b6f6ce9a25d0861887311e6fa475566f60/src/mss_adapter/ui/manifest.json).

| Question | Entry point |
| --- | --- |
| Which page handles this script type? | The `bindings` array in [ui/manifest.json](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/src/maafw_adapter/ui/manifest.json) maps the script type and surface to a page. |
| Which files load? | `pages.<page>.web` declares the entry, styles and `panelApi: 2`. The build puts the files in the adapter's `ui/` directory. |
| Where does panel state come from? | [UserPage.vue](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/frontend/src/pages/UserPage.vue) calls `usePanel(props.panel)` and combines host blocks with adapter components. |
| Where do operations go? | [requestEditor.ts](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/frontend/src/shared/requestEditor.ts) constructs a relative path. [panel_api.py](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/src/maafw_adapter/panel_api.py) checks the request and invokes the relevant service. |

## Script page

[ScriptPanel.vue](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/frontend/src/features/script/ScriptPanel.vue) loads a project preview, including its controllers and resources. Use `panel.saveConfig` for field changes and wait for confirmation from the host's save queue. Use `panel.request` for project operations, then reload the context to display the result.

The general adapter adds these suffixes to `/editor/script/{script_id}`. The host supplies the plugin prefix.

| Request | Purpose |
| --- | --- |
| `GET` without a suffix | Refresh project context |
| `POST /project` | Validate a source and prepare the project |
| `POST /sync` | Synchronize a view that follows its source |
| `POST /environment` | Prepare the environment |
| `POST /update` | Check for or apply an update |
| `POST /game-package` | Look up candidate game package names |

The editor displays a busy state and the result of its service job. The separate manual HTTP update flow has its own replay endpoint. See [Project updates](./update.md).

### Period settings and time limits

[ScriptRun.vue](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/frontend/src/features/script/ScriptRun.vue) builds searchable daily, weekly and monthly choices from the project preview. It drops pre-tasks and deduplicates by task name, keeping the first label. Distinct names with the same label remain distinct.

If a saved list contains A and B but the preview only includes A, deselecting A still preserves B once. Time-limit edits also preserve hidden entries. A value of `0` means unlimited. Resetting removes the individual override. The handler checks for a lock, a busy panel or an empty list again when the user confirms. See the [regression tests](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/frontend/tests/taskSettings.test.mjs).

## Account page

[UserPanel.vue](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/frontend/src/features/queue/UserPanel.vue) combines the saved snapshot and the project preview. Entries use instance IDs for order, enabled state, options and weekdays. Two instances of the same task may have different settings.

1. [MaaFWQueueTaskRow.vue](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/frontend/src/features/queue/MaaFWQueueTaskRow.vue) emits the toggle. Clicking the checkbox does not select the row.
2. The page edits the instance and submits `Task.TaskSnapshot` together with `Task.SelectedPreset`. It sets `keepUnchecked: true` so skipped entries survive serialization.
3. [MaaFWUserConfig.update](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/src/maafw_adapter/config.py) processes managed tasks, global options and passwords when the snapshot is submitted. Editing a note alone leaves the queue intact.
4. Account creation, project readiness and loading existing configurations can trigger default queue preparation. Only empty queues receive defaults.

The [add-task menu](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/frontend/src/features/queue/maafwAddTaskMenu.ts) respects group order and searches labels, task names and entry names. Pre-tasks use `MXU_PRETASK` and stay ahead of ordinary tasks during insertion and reordering.

MFW requests project images through its account endpoint. M9A and MSS use `/api/plugin/maafw_project_update/maafw/asset`. For imported snapshots, see [Shell import and issue reports](./shell-import-and-issue-report.md).

## Diagnosing panel errors

| Response | Check |
| --- | --- |
| `403` | Does the provider and page match the target? |
| `404` | Is the script, account or plugin still available and owned by this adapter? |
| `409` | Has the activation ID expired, or is the script busy? Reopen the panel or wait as indicated. |

The endpoint must recheck ownership and locks before writing. Scope styles and popups to the active panel. Each adapter maintains its own `zh-CN`, `en-US` and `ja-JP` translations. Task and group labels come from the project.
