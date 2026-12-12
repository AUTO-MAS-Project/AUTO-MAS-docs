# MFW runtime environments

The host loads plugins. The runner starts a worker for a plan. The worker starts the project's agents. These processes can use three different Python interpreters. For an import failure, identify which process reported it before changing dependencies. See [MFW runs](./run.md) for the execution sequence.

## Responsibilities

| Component | What to inspect |
| --- | --- |
| [Project update service](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/env_confirm.py) | Staging checks and confirmation after switching a managed project view |
| [Agent environment service](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-agent-env/src/maafw_agent_env/host/services.py) | Runtime pool identity, preparation jobs, leases and reclamation |
| [Runner service](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-runner/src/maafw_runner/host/plan_run.py) | Environment borrowing, worker API compatibility, process launch and cleanup |
| [Shared worker API](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-interface/src/maafw_interface/agent_runtime/worker_api.py) | Agent preparation code usable by the worker without loading the host or service plugins |
| [Native runtime selection](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-native/src/maafw_native/project_runtime.py) | Project libraries, architecture checks and version selection |

## Choosing an agent interpreter

[`build_maafw_agent_command_plans`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-interface/src/maafw_interface/agent_runtime/agent_env/planner.py) resolves each agent's `child_exec` and `child_args`. For example, the following declaration selects an isolated environment.

```json
{
  "agent": {
    "child_exec": "python",
    "child_args": ["{PROJECT_DIR}/agent/main.py"]
  }
}
```

- `project_python` uses an existing Python executable inside the project.
- `isolated_venv` handles bare Python commands and recognizable bundled Python declarations whose interpreter is missing. Resolving the interpreter explicitly avoids accidentally launching the worker's base interpreter on Windows.
- `project_binary` runs an existing project executable such as a Go agent.
- `external` covers other commands such as `node`. A missing ordinary project executable remains marked as missing.

The agent installer reads `requirements.txt`, adds bootstrap dependencies and pins a declared `maafw` dependency to the selected runtime when applicable. When there is no requirements file, it can infer and add the binding. An existing list that omits `maafw` is handled separately. Unsupported directives and invalid nested files can fail preparation even if a preliminary version check succeeded.

## Matching the binding and native library

Check the actual project library version first. [`resolve_project_maafw_requirement`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-native/src/maafw_native/requirement.py) gives it precedence over a stale requirement. When only a range is available, the resolver prefers a previously selected compatible version, then a suitable local version, then the package index. Both the worker and the Python agent must use compatible bindings.

The supported architecture is x64. Inspect the PE architecture of DLLs as well as directory names. When a bundled Python lacks `maa/bin`, the agent can receive `MAAFW_BINARY_PATH` pointing to the runner's library. A native agent may load its own copy from `<project>/maafw`. For a protocol mismatch, compare the actual library paths and versions on both sides. A longer timeout cannot fix a rejected handshake.

The connection budget for a positive `agent.timeout` of `T` seconds is `max(T, 36) + 30` seconds. Missing or nonpositive values use 600 seconds. Once connected, task and plan deadlines still apply.

## Runtime pool and reuse

Paths below are relative to the application working directory.

| Path | Purpose |
| --- | --- |
| `config/maafw_runtime_pool/runtimes/` | Base worker environments keyed by the bootstrap interpreter and base dependency set |
| `config/maafw_runtime_pool/bindings/maafw-<version>/` | Versioned Python bindings |
| `config/maafw_runtime_pool/native/maafw-<version>/` | Official native libraries for projects that do not bundle a usable copy |
| `config/maafw_agent_venvs/` | Isolated Python agent environments and view references |
| `config/maafw_env_cache/` | Successful preparation results |

The worker base excludes the project's requirements and the version-specific `maafw` package. [Agent environment keys](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-interface/src/maafw_interface/agent_runtime/agent_env/venv_share.py) include the normalized dependency list, framework requirement and host identity. Local wheel, directory or `file:` references add the view path to the key. Two local files with the same name can contain different code.

The [preparation cache](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-agent-env/src/maafw_agent_env/host/env_cache.py) checks the project fingerprint, interpreter identity and the existence of recorded paths. It does not validate every file. For a damaged environment, inspect the runtime ABI check and retry preparation with the cache bypassed. See [project updates](./update.md) for staging and switching.

## Lease and worker handoff

The manager gets the pool root and identity through `maafw.agent_env.v1.runtime_route`. The Agent environment service owns the lease until the runner takes the successful result from `borrow_poll`. After that, the runner must call `borrow_return`. Closing the operation handle alone does not return the lease.

Before launching, the runner checks the returned `worker_api` versions. [`worker_import_paths()`](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-runner/src/maafw_runner/host/worker_paths.py) locates `maafw_runner`, `maafw_interface` and `maafw_native`. The binding comes first on PYTHONPATH. `PYTHONSAFEPATH=1` and `PYTHONNOUSERSITE=1` keep unrelated working-directory and user packages from taking precedence.

Cancellation requests a stop and normally waits up to two seconds for environment preparation. If the lease arrives late, retained cleanup still returns it and blocks normal plugin disable until it finishes. Inspect `tests/test_runner_lifecycle.py` for repeated cancellation, failed startup, log shutdown and lease-return cases.
