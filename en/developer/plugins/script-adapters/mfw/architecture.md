# MFW architecture

When M9A updates a project, which plugin writes files and which one can change the script configuration? Project Update manages files, payloads and views. M9A owns the configuration. They exchange records and operations through services registered by the host.

This page follows the [draft implementations](./index.md). Installation dependencies and runtime calls answer different questions.

## Six shared packages

Each directory in the [shared repository](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/tree/75c694e85ff9c3679d0055c194288d816a09dab2/packages) has its own `pyproject.toml`. The first three packages are importable libraries. The host enables and disables the other three as service plugins.

| Distribution | Module or plugin ID | Responsibility |
| --- | --- | --- |
| [auto-mas-maafw-native](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-native/pyproject.toml) | `maafw_native` | Identify native library versions, platforms, architectures and paths. |
| [auto-mas-maafw-interface](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-interface/pyproject.toml) | `maafw_interface` | Parse project declarations, build plans and supply the Agent runtime code used by the worker. |
| [auto-mas-maafw-adapter-kit](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-adapter-kit/pyproject.toml) | `maafw_adapter_kit` | Share owner operations, configuration signals, queue snapshots, tags, password handling and restore logic. |
| [auto-mas-maafw-agent-env](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-agent-env/pyproject.toml) | `maafw_agent_env` | Manage environments, pools and leases through `maafw.agent_env.v1.*`. |
| [auto-mas-maafw-project-update](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-project-update/pyproject.toml) | `maafw_project_update` | Manage imports, updates, views and reservations through `maafw.project.v1.*` and `maafw.project_update.v1.*`. |
| [auto-mas-maafw-runner](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-runner/pyproject.toml) | `maafw_runner` | Execute plans with the supplied device handle. Manage the worker, timeouts, logs and screenshots through `maafw.runner.v1.*`. |

Interface depends on Native. Kit and the service plugins use both libraries and the host SDK. Project Update and Runner each depend on Agent Environment. Neither requires the other to be installed.

## Three adapters

Each adapter declares all six shared dependencies. M9A and MSS can run independently of the general adapter. Start with `Plugin.decl` in the relevant repository.

| Adapter | Script and account configuration | Manager |
| --- | --- | --- |
| [MFW](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/src/maafw_adapter/plugin.py) | `MaaFWConfig`, `MaaFWUserConfig` | `MaaFWEmbeddedManager` |
| [M9A](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/a5dd82acef591dd8580e57ffa39ecbf3869c859a/src/m9a_adapter/plugin.py) | `M9AConfig`, `M9AUserConfig` | `M9AManager` |
| [MSS](https://github.com/AUTO-MAS-Project/AUTO-MAS-MSS-Adapter/blob/8db723b6f6ce9a25d0861887311e6fa475566f60/src/mss_adapter/plugin.py) | `MSSConfig`, `MSSUserConfig` and the plan type `MSSPlanConfig` | `MSSManager` |

### How to check whether a service is available

1. **Installation.** Inspect the wheel's `Requires-Dist` entries for compatible Python packages and Core. Adapters share one compatible set of dependencies.
2. **Activation.** Check `services.py` and `Plugin.requires` for the required operations. Providers map service names to public methods in `provides_services`. The host [registers these methods after on_enable succeeds](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/core/plugin/manager.py#L919-L938).
3. **Dispatch.** Check ownership with `auto_mas_core.plugin.services.list_services()` and resolve the current callable through `self.services`. The `v1` segment identifies the service contract. Resolve the service again after a reload.

For example, the [general adapter](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/src/maafw_adapter/plugin.py) provides `maafw.project.v1.detect_path`. Its prefix alone does not guarantee availability in an M9A installation.

## Importing a project

1. [ScriptPanel.vue](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/frontend/src/features/script/ScriptPanel.vue) submits a directory through `panel.request` to `/editor/script/{script_id}/project`. The host supplies the plugin prefix.
2. [The panel endpoint](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/src/maafw_adapter/panel_api.py) checks ownership, validates the path and reads the project declaration. The adapter holds the script lock and uses [ProjectOpener](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/services.py) to reserve the view.
3. Project Update prepares the payload and view. The adapter writes the source, version and import report. [Default queue handling](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/default_snapshot.py) fills only empty queues.
4. Cleanup returns the reservation and releases the configuration lock. See [Import and payloads](./import-and-payload.md) and [Project updates](./update.md).

### Finding the configuration owner

An owner is the adapter responsible for a script instance. M9A uses [owner_provides](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/owner_entry.py) to declare `maafw.owner.m9a_adapter.v1.*`. The host publishes the operations when the adapter activates.

Project Update [checks the registered provider and required operations](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/owners.py). It asks `read` which adapter owns a script UID. It can use `lock`, `write` and `unlock` to request changes. Only records, patches and tickets cross the service boundary. The adapter retains the configuration object.

An incomplete directory makes cleanup unsafe. A missing reply does not establish that a script has been deleted. When activation fails or a plugin is disabled, the host withdraws its methods and the adapter disconnects its signals.

## Running accounts

Suppose the host accepts A, B and C. While A runs, someone removes B and adds D. The task still displays the original list. The manager skips B and continues with C. D waits for a new run. Recreating B with the same UID does not give the new configuration the old task.

| Stage | Entry point | Responsibility |
| --- | --- | --- |
| L1 | [TaskManager](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/core/task_manager.py) | Capture account order, names, parameters and configuration identity. |
| L2 | [ScriptExpander](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/task/script_expander.py) | Lock the script, prepare downloads, acquire the parent device and run the adapter. |
| L3 | Each adapter's `expander.py` → `manager.py` → `account_run.py` | Lock each account, recheck eligibility, select its device, build its plan and handle retries. |
| Runner | [RunnerServices.plan_start](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-runner/src/maafw_runner/host/services.py) → [plan_run.py](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-runner/src/maafw_runner/host/plan_run.py) | Lease an environment, launch the worker and collect logs and results. |

For a long operation, `_start` returns a handle and `_poll` reports events and results. If the operation supports `_stop`, request a stop and wait for a terminal state. Calling `_close` releases the handle. See the [service contract](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/docs/service-contract-0.3.md).

## Locks and leases

- An account lock protects the final eligibility check. See `_current_owner` and `_select_account_game` in each manager.
- An inherited device uses the parent's handle. The code that acquired a separate device returns it after [account cleanup](./run.md).
- A [view reservation](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/project_path.py) prevents concurrent writes and switches. A lineage lock serializes version registration and cleanup across processes.
- An [environment lease](./runtime-env.md) keeps the worker's environment available until the worker exits.

A cancellation request may arrive while a thread or child process still holds a file. Wait for the operation to finish before releasing the corresponding resource.
