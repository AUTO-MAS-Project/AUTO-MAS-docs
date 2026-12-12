# MFW Project Updates

The MFW, M9A and MSS plugin drafts for SDK `5.10.0b2.dev2` share the `maafw_project_update` service plugin. It prepares a project version in staging and switches the relevant [views](./import-and-payload.md) after validation.

## Choose the right entry point

| Entry point | What happens |
| --- | --- |
| Before a run | The adapter calls the update service according to the script's settings. Progress goes into task logs. The caller can request a cooperative stop. |
| Adapter editor | The [panel endpoint][panel] accepts `POST /editor/script/{script_id}/update` under the current adapter's plugin prefix. The panel waits for the service result, refreshes the preview and displays a notification. |
| Project plugin HTTP API | [`POST /api/plugin/maafw_project_update/maafw/update`][http] runs `check` synchronously. Only `apply` through this endpoint creates a background job with replayable events. |

The editor's `check` action uses the discovery service to find a full GitHub package suitable for predownload. It rejects projects following local sources and projects using a different download source. A `no_download` outcome means no package was offered for predownload. The editor's `apply` action calls the update service with `phase="BeforeRun"`. Neither action creates a job in the HTTP replay registry.

## How an update is applied

The [project session][session] and direct HTTP handler both use [`run_view_update()`][views] to coordinate work under a lineage lock.

1. Sync the initiating view with its channel and check the current project identity before using any prefetched package.
2. Discover the release using the script's configured source and channel. MirrorChyan version checks omit the CDK. GitHub projects can fall back to their declared repository.
3. Download the package, build the staging tree and prepare the actual [runtime environment](./runtime-env.md) there. The precheck uses its own isolated environment and leaves the normal environment cache untouched.
4. Register the new payload and switch eligible views. Busy scripts catch up later. Turning off automatic checks still allows a script to receive group updates.

A failed precheck leaves the existing view available. The project service remembers failures by lineage and target version to avoid repeating failed automatic downloads. Direct HTTP `apply` can force a retry. The editor uses the service path and follows its precheck policy.

## Downloads and incremental updates

`Update.Source`, `Update.MirrorChyanCDK` and `Update.Channel` belong to the script. An empty `Update.ProxyAddress` inherits the global proxy. Keep credentials and signed URLs out of logs. GitHub mirrors require a SHA-256 digest for the complete asset.

A locally imported or damaged payload requires a full package. For GitHub ZIP assets, the updater can still save bandwidth by reading the ZIP directory through HTTP Range, comparing CRC32 and size, and fetching only changed entries. It reconstructs a full package locally.

The updater falls back to a full download if the server rejects range requests, validation fails, or the required data exceeds 40% of the asset or 3,000 entries. When direct transfer is slow, [the speed guard][range] probes eligible mirrors while continuing the range download. It switches only if a mirror is expected to deliver the complete file sooner than the remaining direct transfer. Set `AUTO_MAS_MAAFW_FORCE_FULL_PACKAGE=1` for a diagnostic comparison.

## Reconnecting to a manual HTTP update

Start the update with the actual managed script UUID. This request waits for the result. Disconnecting leaves the job running in the plugin's background task group. A repeated request for the same script joins the running job.

```http
POST /api/plugin/maafw_project_update/maafw/update
Content-Type: application/json

{"scriptId":"01234567-89ab-cdef-0123-456789abcdef","action":"apply"}
```

A second request can read the [job snapshot][job] at any time.

```http
POST /api/plugin/maafw_project_update/maafw/update/job
Content-Type: application/json

{"scriptId":"01234567-89ab-cdef-0123-456789abcdef","wait":false}
```

Use `data.jobId` to identify the job and `data.state` to distinguish `idle`, `running` and `finished`. Replay `data.events` in order, replacing the previous snapshot on refresh. Repeated stage samples are coalesced and the latest 300 log entries are retained. Pass `wait: true` to wait for completion. Read `data.result.code` and `data.result.message` to determine the outcome.

The next manual update, plugin disable or backend shutdown clears the previous record. There is no user stop button for the manual HTTP job. Shutdown signals cancellation and waits for file operations to settle before releasing the reservation. The [progress tests][tests] cover disconnection and shutdown.

[panel]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW-Adapter/blob/4c30fb25206a0224dc8680d91a0852d996807b04/src/maafw_adapter/panel_api.py#L308-L347
[session]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/project_session.py#L1147-L1255
[views]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/view_update.py#L476-L531
[range]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-project-update/src/maafw_project_update/core/project_update/range_delta.py#L94-L158
[job]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-project-update/src/maafw_project_update/api/update_job.py#L225-L333
[http]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/packages/auto-mas-maafw-project-update/src/maafw_project_update/api/routes.py#L340-L385
[tests]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/75c694e85ff9c3679d0055c194288d816a09dab2/tests/test_project_progress.py
