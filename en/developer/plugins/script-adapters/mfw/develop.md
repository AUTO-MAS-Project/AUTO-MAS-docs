# Develop an MFW Adapter

Start by importing the project into the generic MFW adapter and running one account. If `interface.json` already describes the tasks, resources and controllers you need, the generic adapter may be sufficient.

| Requirement | Where it belongs |
|---|---|
| A task parameter, resource or controller that the project interface can express | Define it in the upstream project and use the generic adapter. |
| Account-specific login, managed tasks or a plan table that supplies project options | Build an independent adapter. See [how M9A and MSS differ](./flavor.md). |
| Import, update or execution behavior shared by several adapters | Locate the responsible [shared library or service](./architecture.md) and check how the change affects its callers. |

This guide uses the [M9A adapter draft](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/a5dd82acef591dd8580e57ffa39ecbf3869c859a/src/m9a_adapter/plugin.py) with `auto-mas-core==5.10.0b2.dev2` from the [AUTO-MAS development host](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/plugins/auto_mas_core/pyproject.toml). The examples use M9A’s real IDs and class names. Pick distinct names for a new adapter to avoid taking over existing managed scripts.

## Identify the package and script type

If the host cannot load the plugin, check the distribution and import names first. If it loads but the user cannot create a managed script, check the script type key.

| Identifier | M9A example | Where to look |
|---|---|---|
| Python distribution | `auto-mas-m9a-adapter` | `project.name` and dependencies in [pyproject.toml](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/a5dd82acef591dd8580e57ffa39ecbf3869c859a/pyproject.toml). |
| Plugin ID and import name | `m9a_adapter` | The `auto-mas-id:m9a_adapter` keyword, `src/m9a_adapter/__init__.py`, service ownership and private HTTP routes. |
| Script type key | `M9A` | `Plugin.script_type_key`, the type used to create a managed script and the panel’s `scriptType` binding. |

Mark the distribution with `auto-mas-plugin` and export the `PLUGIN` class from the package root. The adapter repository owns the configuration, task implementation and panels. The host discovers them through the plugin declaration and panel manifest.

Each of the three adapters depends on six shared packages. Import the libraries `maafw_interface`, `maafw_native` and `maafw_adapter_kit` directly. Use public services to call the Agent environment, project update and runner plugins. See [Architecture](./architecture.md) for the dependency graph, activation order and version constraints.

## Declare configuration and execution

Follow the [M9A configuration models](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/a5dd82acef591dd8580e57ffa39ecbf3869c859a/src/m9a_adapter/config.py) and [Plugin.decl](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/a5dd82acef591dd8580e57ffa39ecbf3869c859a/src/m9a_adapter/plugin.py#L81-L109) together. The host reads a `ScriptTypeDecl` on a `ScriptAdapterPlugin` to find the models, execution class and capabilities.

1. Derive the account model from `UserEntry` and the managed script model from `ScriptEntry`. Declare the script’s `users` collection with `collection(M9AUserConfig)`. Normalize older `UserData` payloads into `users` while preserving UIDs, order and account data. Provide a migration for any persisted type or field you rename.
2. Reference the models in `script_type` and `user_type`. Set `expander_class` to `M9AExpander`. All three adapters declare `TaskMode.AUTO_PROXY`. Check `prefetch_check`, `restore_pools` and `desktop_session_check` when supporting prefetch, configuration recovery or separate desktop sessions.
3. For a plan table, declare a `PlanEntry` subclass in `plan_type`. Limit the account reference to the correct plan type and match the panel’s `planType` to the class name. See [MSS](./flavor.md#mss).

In a Python 3.12 environment that can import the matching host, SDK, shared packages and M9A adapter, inspect the declaration exported at the package root. This checks the declaration without enabling the plugin. Service availability is a separate runtime check.

```python
from m9a_adapter import PLUGIN
from m9a_adapter.config import M9AConfig, M9AUserConfig

assert PLUGIN.script_type_key == "M9A"
assert PLUGIN.decl.script_type is M9AConfig
assert PLUGIN.decl.user_type is M9AUserConfig
assert "maafw.owner.m9a_adapter.v1.read" in PLUGIN.provides_services
assert "maafw.project.v1.project_peek" in PLUGIN.requires
```

## Let the project service find the owner

The owner of a managed script is the adapter responsible for reading and updating its configuration. The Kit supplies [ConfigOwner and OwnerServiceMixin](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/owner_entry.py) for this purpose.

- Use `ConfigOwner` to associate the plugin ID with the adapter’s exact script configuration class. Pass project identity checks through `project_mismatch` and planning rules through `plan_rules`.
- Set `owner_entry` on the plugin class and include the mapping returned by `owner_provides(PLUGIN_ID)` in `provides_services`. For example, the project service can query a script through `maafw.owner.m9a_adapter.v1.read`. Leave registration to the host.
- Prepare configuration references in `pre_enable`. Bind the instance’s service resolver and configuration signals in `on_enable`. The host registers the declared operations after that hook succeeds. Disconnect subscriptions and unbind the service slot on activation failure, disable and process shutdown.
- The [project service](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/owners.py#L369-L412) checks the public service directory for provider identity. If the script list is incomplete, a service is missing or different providers own parts of the same operation set, maintenance must preserve scripts it cannot currently see.

## Call an existing service

`pyproject.toml` controls which distributions are installed. `Plugin.requires` names the operations that must be available at activation. M9A combines the common requirements with its own operations in [services.py](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/a5dd82acef591dd8580e57ffa39ecbf3869c859a/src/m9a_adapter/services.py). Its `client()` looks up services through the current resolver.

This example extracts the update check from [M9A’s pre-run logic](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/a5dd82acef591dd8580e57ffa39ecbf3869c859a/src/m9a_adapter/expander.py#L44-L75). Call it only after enabling the adapter, with the managed script’s UUID as a string.

```python
from maafw_adapter_kit.services import PROJECT_PEEK, script_request
from m9a_adapter.services import client


async def is_updating(script_id: str) -> bool:
    reply = await client("project-check").call(PROJECT_PEEK, script_request(script_id))
    if reply.failed:
        raise RuntimeError(reply.message)
    return bool(reply.get("updating"))
```

Preserve the error when a query fails. If the query confirms that the project is updating, the adapter can return `ScriptSkip` to mark this run as skipped. An unavailable service does not establish that the project is idle.

Long operations typically return a handle from `_start`. Poll with `_poll`, passing the event cursor forward until the result is available. Check whether the operation supports `_stop` before requesting cancellation. Calling `_close` releases the handle and leaves a running job to finish. See the [service contract](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/docs/service-contract-0.3.md) and [Project Updates](./update.md).

## Save accounts and manage queues

[Configuration signals](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/config_signals.py) cover script copies, removal and account creation. Preserve the source identity on a copy and run cleanup after the removal commits. Reusing an existing project does not require copying accounts. Reimporting from the same path can still leave an empty queue, so also handle the project-ready notification. Preserve queues the user has edited.

In [M9AUserConfig.update](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/blob/a5dd82acef591dd8580e57ffa39ecbf3869c859a/src/m9a_adapter/config.py#L195-L247), editing only the notes leaves the task snapshot untouched. When the request explicitly includes `Task.TaskSnapshot`, parse the project, normalize tasks and handle password fields outside the short write transaction. Inside the transaction, verify that the account and script still exist and that the previous snapshot, account details, login mode, path, import time, controller and resource still match. If they changed, ask the user to refresh and retry.

Return the queue that was actually saved after a shell import. Use [snapshot_privacy.py](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/snapshot_privacy.py) to omit passwords and old ciphertext. The panel must distinguish a masked value from one the user explicitly cleared. See [Shell Import and Issue Reports](./shell-import-and-issue-report.md).

## Place execution logic at the right level

| Entry point | Responsibility |
|---|---|
| `expander.py` | L3 receives the managed script, device and task context from the host, calls the adapter’s manager and preserves skip, failure and cancellation outcomes. |
| `manager.py` | Check the project and dispatch accounts in the host’s selected order. After locking an account, recheck its identity and eligibility. Use `UserExpander.report_account_admission` to report actual admission. Merely showing a list of candidates does not admit them. |
| `account_run.py` | Read the effective configuration and snapshot, build a plan, call the runner, and handle retries, period records and cleanup. |
| `rules.py` and `arrange.py` | M9A and MSS keep project matching and queue ordering in the adapter. Test new rules on plain input data first. |

An account using its parent device borrows the existing handle. For an independently selected device, the layer that acquired the handle must release it after execution and cleanup finish. Avoid reconstructing a device from a game ID. Test account removal, cancellation and unsubscribe failures separately. See [Execution](./run.md) and [Runtime Environment](./runtime-env.md) for the worker and interpreter boundary.

## Build the panels and verify the adapter

Bind the script, account and optional plan pages in the package’s `ui/manifest.json`. In the [MSS panel manifest](https://github.com/AUTO-MAS-Project/AUTO-MAS-MSS-Adapter/blob/8db723b6f6ce9a25d0861887311e6fa475566f60/src/mss_adapter/ui/manifest.json), the `script` and `user` surfaces use the script type key, while the `plan` surface uses the plan class name. Mount private routes under `/api/plugin/{plugin_id}/`. Write handlers must check panel identity, resource ownership and locks. See [Frontend and Interaction](./frontend.md).

Start in the adapter repository root with the frontend dependencies installed and the host and matching plugins available to the test interpreter. The three drafts were tested with Node.js 24.

```sh
cd frontend
npm run typecheck
node --test tests/taskSettings.test.mjs
npm run build
cd ..
python -m pytest -q tests
```

Include the following cases in your verification.

- Open an existing managed script after an upgrade. Check account order, empty and edited queues, and plan references.
- Remove, replace or disable a waiting account. Verify that later accounts still run and that a queue whose candidates all became ineligible does not request the configured power action. Mock power operations in tests.
- Exercise mount failure and reload. Check for stale owner services, duplicate copy handlers and outstanding project reservations. Verify real login, device and panel interactions separately.
