# MFW Import and Payload Views

Each managed script runs from its own **view**. Several scripts can share the immutable **payload** behind their views. The **source directory** is the folder the user picked when importing the project. These roles apply to the MFW, M9A and MSS plugin drafts targeting AUTO-MAS SDK `5.10.0b2.dev2`.

## Importing a project

The editor calls `panel.request` with `POST /editor/script/{script_id}/project`, relative to the adapter's own API prefix. Ordinary configuration edits go through `panel.saveConfig`.

1. The [adapter endpoint][panel] checks the panel target, validates the path and loads the project declaration through `maafw_interface`. M9A and MSS also check that the project belongs to their respective adapters. Reimporting preserves the managed script's type and UUID.
2. The adapter takes the script's exclusive configuration lock. The adapter kit's `ProjectOpener` uses `maafw.project.v1.open_*` to reserve the view and wait for project preparation. The reservation prevents competing operations from swapping the same directory.
3. The [project update plugin][files] selects files, registers a payload and materializes the view. The adapter commits the returned configuration changes and fills only empty account queues with defaults.
4. The adapter releases the reservation and then the configuration lock. The editor reloads the preview and displays the result. A locked script can show an existing preview without rebuilding its view.

## Where the files live

| Location | Role |
| --- | --- |
| `Info.Path` | Source directory. The read-only path field displays this value. The import action lets the user choose a different source. |
| `data/mfw/.payloads/<lineage>/<version>-<hash8>/` | Shared project files and an accompanying manifest. A registered payload is immutable. |
| `data/mfw/<12hex>/` | Complete working tree for one script. The folder name uses the first 12 hexadecimal digits of its UUID. Logs, writable state and bytecode caches remain local to the view. |
| `.auto_mas_view.json` in the view root | Authoritative record of the currently mounted payload, lineage and version. Check this marker when an update appears to be missing. |
| `data/mfw/.switch/` | Journal used to finish an interrupted directory swap. |

Use `maafw_native.layout.view_dir()` to locate the view. The project service handles reconstruction through `ensure_embedded_copy()`. A healthy view can run after the original source disappears. If both are missing, the service tries to recover from a related payload or a copy with the same source.

## Selecting and sharing files

Projection follows interface declarations for resources, imports, Agent entry points, dependencies, language files and icons. It also retains small undeclared top-level items. The normal threshold is 64 MiB per item after subtracting declared files. Offline dependency directories and explicitly referenced Agent directories have their own rules.

[File sharing rules][rules] allow large, stable files of at least 64 KiB to use hard links into the content store at `data/maafw_blobs/`. A failed link falls back to copying. Configuration, debug output, temporary files and known writable paths stay private.

**Never overwrite a linked file in place.** Replace the directory entry using `blob_store.place_fresh()`. The view audit checks suspicious writes, records affected paths as private and marks a damaged payload for a full update.

## Switching and reusing views

A [lineage][groups] identifies a project by its MirrorChyan resource ID, normalized GitHub repository or project name, in that order. A lineage and an update channel form a group. A new group version can reach idle scripts immediately. Busy scripts can catch up during normal cleanup or before their next run. See [Project updates](./update.md).

`switch_view()` prepares a staging tree, carries over private state, writes its marker and swaps directories. `recover_switches()` uses the journal and on-disk state after an interruption. The stable view path lets [runtime environments](./runtime-env.md) and caches continue to refer to the same script.

[Cloning][clone] normally builds a new view from the source script's payload, leaving its runtime state behind. Startup maintenance needs a [complete owner snapshot][owners] before it can determine which payloads are unused.

[Regular host backups](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/core/config/backup.py#L37-L51) exclude views, payloads, the content store, download caches, the runtime pool and Agent virtual environments. Keep an independent copy of local changes you need to preserve.

## Following local changes

With `Embedded.FollowSource` enabled, the script uses a private `dev:<view>` channel. Before execution, the service compares paths, sizes and modification times, plus content hashes for files up to 1 MiB. A temporarily unreadable source produces a warning if a healthy view is still available.

For supported source layouts, the importer flattens `assets/` into the view root and maps the first Python Agent entry point with `flattened_entry_path()`. For example, `./../agent/main.py` can resolve to the view's `agent/main.py`. The editor also validates the selected directory separately, so check which directory contains `interface.json` or `interface.jsonc`.

[panel]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/panel_api.py#L209-L346
[files]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/embedded_project.py#L19-L48
[rules]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/core/project_update/projection.py#L211-L252
[groups]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/core/project_update/payloads.py#L196-L216
[clone]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/embedded_project.py#L2023-L2057
[owners]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/owners.py#L510-L542
