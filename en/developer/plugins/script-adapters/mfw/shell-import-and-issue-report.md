# Shell import and issue reports

A shell is a program such as MFAAvalonia or MXU that runs a project. An adapter reads the shell's files and converts selected settings into MAS account snapshots. The host exports issue reports separately, using the adapter's collection rules.

## Importing shell settings

Choosing a project source prepares a [view](./import-and-payload.md). Importing multiple shell instances creates accounts. Applying a single instance to an existing account updates its queue while keeping the script and account UIDs.

In the general adapter, [shell_instances.py](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/shell_instances.py) reads and converts the files. [shell_api.py](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/shell_api.py) resolves the target and commits the import.

| Shell | Files | Conversion |
| --- | --- | --- |
| MFAAvalonia | `config/instances/*.json`, `appsettings.json` | Resolve case indexes and nested selections. |
| MXU | `config/mxu-<project>.json` | Distinguish instance tasks, pre-tasks and shared `globalOptionValues`. |
| MFW-PyQt6 | `config/multi_config.json`, `config/configs/*.json` | Skip options whose shape cannot be verified. |

The source files remain unchanged. The importer checks options against the project declaration. Shell controller and resource choices must not overwrite the account's device binding.

### From the panel to the saved snapshot

The [panel routes](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/panel_api.py) use `/editor/script/{script_id}` for a script and `/editor/user/{script_id}/{user_id}` for an account. Relative to those paths, `POST /shell` lists instances, `POST /shell/import` creates accounts and `POST /shell/apply` applies an instance to the current account.

The response uses the committed queue. The page can refresh that queue without discarding unrelated edits.

1. [snapshot_privacy.py](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/snapshot_privacy.py) blanks passwords and residual ciphertext. The `maskedGlobalInputs` map records only fields whose stored values were nonempty and hidden.
2. [ShellQueueImportSection.vue](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/features/queue/ShellQueueImportSection.vue) passes both the snapshot and the mask to the account page.
3. [restoreMaaFWShellGlobalInputs](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/features/queue/maafwGlobalOptions.ts) restores a previous value from the same account only if the field is marked and still blank. An intentional empty value stays empty. New nonempty values survive.

Copying a queue from another account or a template must not transfer passwords. See [Frontend and interaction](./frontend.md) for locking and save behavior.

## Issue reports

The adapter declares its configuration type, archive prefix and collection scope in [issue-report.json](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/issue-report.json). The host uses [maafwIssueReportService.ts](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/frontend/electron/services/maafwIssueReportService.ts) and the [project runtime probe](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/frontend/electron/services/maafwProjectRuntimeProbe.ts).

- The collector takes the latest five runs and three recent failures, counting overlapping runs once. It checks view paths in worker log headers to distinguish accounts that share a display name.
- Projects with password inputs require a redaction marker in the worker log. The project's top-level `debug/maafw.log` can contain raw inputs.
- Queue snapshots may be serialized JSON. Parse them before masking `globalOptions` and `taskOptions`.
- Long logs can be truncated. Check the archive manifest to see which files were included.

Inspect task names, screenshots and third-party Agent logs for private data before sharing an archive.
