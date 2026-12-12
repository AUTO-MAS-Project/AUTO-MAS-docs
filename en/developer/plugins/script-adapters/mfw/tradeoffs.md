# MFW design trade-offs

Before changing a workflow, identify which component owns the data and which component must release each resource.

## Sources, payloads and views

Users can move the source directory. Multiple instances should share large immutable files while keeping their own writable state. Project Update projects source files into a payload and gives each instance a working view.

Hard links share the underlying file. If an edit affects several views at once, check the file classification and write-through audit before investigating account saves. See [Import and payloads](./import-and-payload.md).

## Version synchronization

Disabling active update checks still lets an instance follow a group version selected by a peer in the same lineage and channel. Idle views can switch immediately. Busy views synchronize later.

Download, extraction and environment checks run in staging. If a range-based download cannot be verified or a full download would finish sooner, the updater can switch to a full archive. Distinguish download completion, version registration, view switching and environment confirmation. See [Project updates](./update.md).

## Tasks and devices

The host captures the accepted account list. The adapter checks identity and eligibility again under the account lock. A new object with a reused UID cannot take over a waiting task. If every selected account becomes ineligible, the displayed list alone cannot trigger a queue completion power action. Failure to acquire a device after admission leaves that admission in effect.

An account that inherits the script device borrows its handle. An adapter that takes a separate subscription returns it after account cleanup. A failed unsubscribe belongs to that account's result even if the next account succeeds. Device subscriptions, environment leases and view reservations have separate owners. See [Execution](./run.md) and [Runtime environment](./runtime-env.md).

## Panels and adapters

Each adapter builds and ships its own panels. A change to the general account page does not automatically update M9A or MSS. Use Kit for shared account logic and the adapter itself for login, plans and managed tasks. Resolve other plugins' services by name.

A project version, resource or controller change can hide tasks that still have saved period settings or time limits. Preserve those values when saving visible edits. For password fields, consult the mask before interpreting a blank value as a request to clear it. See [Frontend](./frontend.md) and [Shell import](./shell-import-and-issue-report.md).

## What to verify

| Question | Evidence |
| --- | --- |
| Did the correct tasks enter the plan? | Pin a project declaration and account snapshot, then compare the plan and instance order. |
| Can one adapter run independently? | Resolve it with the six shared dependencies. Verify ownership, pages and services through activation, disable and restart. |
| Can several adapters upgrade together? | Resolve all installed adapters and shared packages in one transaction. Check the installed versions, dependencies and account references. |
| Is the view safe to reuse after cancellation? | Confirm worker and thread exit, log finalization, device unsubscribe and the return of leases and reservations. |

Record the host commit, plugin sources, platform and actual test steps. An installation check alone cannot establish whether a plugin activates or a project runs to completion.
