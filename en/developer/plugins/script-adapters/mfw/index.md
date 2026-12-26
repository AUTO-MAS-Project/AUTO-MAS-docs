# MFW plugin architecture

MFW reads a MaaFramework project's `interface.json` or `interface.jsonc` to prepare an environment and run account queues. The general MFW adapter runs projects directly. M9A and MSS each provide their own account flow and task rules. All three use the same project, environment and execution services.

::: info Scope
This guide describes the draft implementations in [the shared repository](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/pull/10), [MFW](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/pull/30), [M9A](https://github.com/AUTO-MAS-Project/AUTO-MAS-M9A-Adapter/pull/25) and [MSS](https://github.com/AUTO-MAS-Project/AUTO-MAS-MSS-Adapter/pull/24), with [host commit 188ed773a](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/plugins/auto_mas_core/pyproject.toml).
:::

## Why nine packages?

M9A alone needs **seven packages** in this family. Adding MSS brings the count to eight because both adapters share the same six dependencies. Testing all three adapters together covers **nine packages**. The host supplies `auto-mas-core` separately. The count excludes other Python dependencies.

<script setup>
import MfwPackages from '../../../../../.vitepress/components/MfwPackages.vue'
</script>

<MfwPackages en />

The diagram shows installation dependencies. The [architecture guide](./architecture.md) explains how the host registers services and routes calls at runtime.

## Where to start

| Question | Read |
| --- | --- |
| Why is a service unavailable even though its package is installed? | [Architecture](./architecture.md) and [Adapter differences](./flavor.md) |
| Where do I implement a project-specific account flow? | [Developing an MFW adapter](./develop.md) |
| Which files does a script instance actually run? | [Import and payloads](./import-and-payload.md) and [Project updates](./update.md) |
| Why can two instances share files but need separate environments? | [Runtime environment](./runtime-env.md) |
| What if a queued account disappears? | [Execution](./run.md) and [Design trade-offs](./tradeoffs.md) |
| How do panel saves and shell imports handle passwords? | [Frontend](./frontend.md) and [Shell import and issue reports](./shell-import-and-issue-report.md) |

## Terms

- A **project** declares available tasks. A **script instance** selects a source, controller and update settings. An **account** stores its own queue snapshot, order, options and enabled flags.
- A **source** is the directory the user selects. A **payload** contains reusable project files. Each script instance runs in its own **view**, which holds private state.
- A project's **lineage** and update channel define the group that follows the same version. Sharing a payload does not merge accounts or views.
- A **runtime pool** supplies the environment. The runner launches a separate **worker** to drive MaaFramework. A project may also start an **Agent** for custom recognition and actions.
- A **task instance** is one entry in an account queue. Several entries can share a task name while keeping different positions and options. Period settings use the task name.
