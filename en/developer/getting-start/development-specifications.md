# Development Standards

For repository responsibilities and rules for agents, see [Repository and Agent Rules](./agent-and-repository-rules.md).

## Git Branches

### 1. Main Branch

- **Branch name**: `main`
- **Description**: stores stable code. All features should be stable and runnable.
- **Rules**: `force push` and direct `push` are not allowed. It accepts only pull requests from `dev`, not pull requests from development branches.

### 2. Main Development Branch

- **Branch name**: `dev`
- **Description**: stores the latest feature code. It only guarantees that the project can run.
- **Rules**: maintainers may maintain `dev` directly according to permission. External contributors should create development branches from upstream `dev` and merge through Pull Requests to `AUTO-MAS-Project/AUTO-MAS:dev`. Larger features should use development branches and be merged after testing.

### 3. Release Branch

- **Branch name**: `release/{version}`
- **Description**: stores the latest backend code for each release. It is created automatically by the release workflow. Each released app pulls the latest backend code from its corresponding release branch to support hot updates for some features and fixes.
- **Rules**: after submitting feature updates or fixes to `dev`, synchronize changes to release branches through `cherry-pick`.
- **Cherry-pick rules**: AUTO-MAS separates its frontend and backend, and released apps hot-update backend code from the `release/{version}` branch, while the frontend ships inside the installer and cannot be hot-updated through that branch. Only small `dev` fixes that are **pure backend (unrelated to any frontend code)** may be cherry-picked to an already released `release/{version}` branch. Cherry-picking a commit that carries frontend logic is a **violation**.

  Handle a violation as follows, with no exemption for the change being otherwise correct:

  1. Close the related PR.
  2. Revert the related commit.
  3. If the violating commit has already shipped in a release, roll the released code back and explain the situation to users.

  Judge by the files the commit actually touches, not by the `type` or `scope` in its message: a commit that touches both frontend paths (such as `frontend/`) and backend paths (such as `app/`) carries frontend logic and must not be cherry-picked to a release branch.

### 4. Development Branch

- **Branch name**: any name that does not conflict with other branches or tags
- **Description**: used by core developers to store features in development. It may not run. After development is complete, it is merged into `dev`.
- **Rules**: delete the branch after development and merge are complete.

## Git Commit Messages

Git commits use the Conventional Commits standard:

```text
<type>(<scope>): <subject>
```

### 1. type

| Type | Description |
| ---- | ----------- |
| **feat** | New feature |
| **fix** | Bug fix |
| **docs** | Documentation changes, such as README |
| **style** | Code style changes that do not affect logic, such as spacing or indentation |
| **refactor** | Refactoring that is neither a feature nor a fix |
| **perf** | Performance optimization |
| **test** | Add or modify tests |
| **chore** | Build process or dependency management changes |
| **build** | Changes affecting the build system or external dependencies |
| **ci** | CI/CD configuration changes |

### 2. scope

1. **Only one file is modified**

   Use the modified file name without extension, preserving case.

   - Example: when modifying `logger.py`, use `logger`

     ```text
     fix(logger): adjust logger level
     ```

2. **Multiple files are modified**

   Prefer the common **parent folder name** of the modified files. If multiple directories are involved, choose the business scope that best represents the intent of the change. Do not mechanically concatenate unrelated directories into the scope.

   - Example: when modifying `app/api/a.py` and `app/api/b.py`, use `api`

     ```text
     fix(api): adjust api module
     ```

### 3. subject

Use one sentence to summarize the change. Detailed changes may be written after a blank line.

```text
feat(core): improve database connection module

- Optimize connection pool initialization
- Reduce startup time by about 30%
- Fix a possible connection leak
```

## Test Submission and Maintenance

Automated tests are reviewable evidence for code changes. Deterministic, isolated tests that protect user-visible behavior or public contracts should live in the same repository and pull request as the change, and remain maintained with the product code. For frontend unit tests (including Electron), apply the allowlist and prohibitions below.

### Frontend unit tests, including Electron

Evaluate each file with binary yes/no checks by directory and behavior; this matches `frontend/TESTING.md` in the main repository.

**Allowed (must match one category below and none of the prohibitions):**

- **`frontend/electron/` (4 categories):**
  - `preload` / IPC permissions (APIs denied to subframes or remote pages, IPC trust boundaries).
  - File safety (path traversal checks, symlink handling, export redaction for credentials, tokens, local paths, and logs).
  - Process, window, and upgrade lifecycles (quit/relaunch state transitions, multi-window close and late ACK matching, upgrade backups, install mutex, checksum checks, preserving corrupted config files on write failure).
  - Runtime protocol parsing, dependency cascade, and yank / release-catalog calculations.
- **`frontend/src/host/` (4 categories):**
  - Plugin-facing contracts (`PluginUiMount`, `pluginControls`, `popupContainer`, `@auto-mas/blocks`, and `Declarative*` props, saving, and path picking).
  - Write queues and stale-write guards (`useSaveQueue` serialization, error recovery, target isolation, request deduplication, ignoring late responses).
  - Connections and time (`configUiSync`, WebSocket connect/reconnect/polling/snapshot reconciliation, remote host timezone and offset conversion).
  - Global static audits (locale missing keys, syntax, and fallback).
- **`frontend/src/app/`, `frontend/src/shared/`, and `frontend/scripts/`:** `app/` only for router safety boundaries and startup/recovery orchestration; `shared/` only for shared modal close guards and async confirmation locks; `scripts/` only for dev Runtime checksums and OpenAPI post-processing.
- **`frontend/src/modules/` (disallowed by default):** One exception only—no `.vue` component mounting, testing pure functions or composables only, either reproducing a specific bug fix (describe before/after in the PR body) or protecting pure migration, redaction, concurrency-guard, or cancellation logic.

**Prohibited (remove immediately if any item matches):**

1. **Not calling real code:** mocking the module under test itself, or testing fake routers, stores, or models.
2. **UI appearance and DOM layout:** asserting CSS classes, colors, dimensions, spacing, icon names, or DOM structure (including `style.get` and `classList`).
3. **Static copy and pure pass-throughs:** asserting literal translated copy (handled by `yarn audit:i18n`) or only asserting that a click called a mock with forwarded arguments.
4. **Redundant parameter stacking:** more than **1 valid input + 1 failing input** for the same branch, validation, or parser rule.
5. **Regex assertions on source files:** reading `.ts` or `.vue` source with `readFileSync` for string/regex checks (excluding locale and boundary-check scripts).
6. **Mounted `.vue` acceptance tests under `modules/`:** record the command and result in the PR body and remove the test file before committing.

When pruning existing tests, remove files that fall outside the allowlist or match any prohibition; for oversized files that mix core contracts with `.vue` mounting or repeated parameters, keep the core contract cases and slim the rest. Investigate failures first—never delete or skip tests just to turn CI green.

### Test Categories

- **Long-lived automated tests:** Put deterministic, isolated, repeatable unit, contract, and regression tests in the appropriate test directory or near the code under test, and submit them with the implementation they cover. Prefer assertions on user-visible behavior or public contracts over private call order and internal data layout.
- **Author-local real flows:** Run flows that require real accounts, games, script installations, or emulators in the author's environment, following `docs/testing/e2e.md` in the main repository. Include the command and reviewed, sanitized evidence in the PR. Do not submit credentials, account data, game assets, or machine-specific configuration.
- **Temporary diagnostics:** Keep one-off probes and scripts local or in an ignored `.dev/` directory. Add a diagnostic tool to `scripts/` only when it has clear repeated-use value.

### PR Verification Record

- Record the test command, pass/fail result, tested commit SHA, environment, and uncovered areas. For real flows, also record required preconditions and selected evidence.
- When a bug has a stable reproduction, its regression test should fail before the fix, pass after the fix, and remain in the PR (for frontend, only when it meets the allowlist above; otherwise record before/after results in the PR and remove the temporary file). If it cannot be reproduced reliably or automated, explain why and provide alternative verification; a pass count from an unsubmitted test is not enough.
- When no automated test is added or changed, explain why and provide alternative verification. Documentation, CI, and test-maintenance changes may mark testing as not applicable.

### Revising, Removing, and Quarantining Tests

- Update relevant expectations when behavior or a public contract changes. When deleting a test, explain whether the behavior was removed, stronger coverage replaces it, the test was redundant, its reliability cannot be maintained at reasonable cost, or a frontend test fell outside the allowlist / matched a prohibition above; describe coverage changes and any replacement coverage.
- Track flaky tests with an issue, an owner, and a review date, then quarantine them temporarily. They must later be fixed, replaced, or removed. Do not use automatic retries to hide failures or leave quarantines and `xfail` markers without ownership and review dates.
- Maintain tests using failure rate, diagnosis cost, and runtime. Test line count, file count, and the ratio of test code to product code are not quality gates; investigate slow tests and shared setup when runtime grows.

### Local and CI Commands

pytest is a main-repository development dependency. Run tests in the locked environment:

```powershell
uv sync --locked --group dev
uv run --no-sync python -m pytest tests/<path> -q
uv run --no-sync python -m pytest tests -q
```

PRs targeting `dev` run the full pytest suite on Windows and Ubuntu. A full run includes test collection, so a separate `--collect-only` merge gate is unnecessary. Real game, account, and emulator flows continue to follow the author-local E2E policy and stay out of pytest CI.

## Version Records

A PR with user-visible changes adds one fragment under `changelog.d/`: `<PR number or branch>.<category>.md`. Put `project: <key>` on the first line (optional only for `dev` fragments), followed by one user-facing line of at most 50 characters. Use `python scripts/changelog.py add <category> <project> "<summary>"` or write the file directly. Describe the observable change without a project prefix, PR number, attribution, or implementation details.

Pure documentation, CI, tests, and internal refactors use the `skip-changelog` PR label. For a feature first introduced in the current release cycle, changes within the same beta need no fragment; changes across betas use `beta-only: true` and are omitted from the stable summary. See the [fragment guide](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/dev/changelog.d/README.md) for project keys, categories, attribution, and exceptions.

The nightly workflow (23:30 Beijing time) compiles merged fragments into the Unreleased section of `CHANGELOG.md`. Release preparation also compiles remaining fragments. Ordinary PRs do not edit `CHANGELOG.md`, `res/version.json`, or version numbers; the release PR sets the version.

## Backend Comments

::: tip Overview
Backend comments should follow **Google Python Style Guide - Docstring Conventions**, also called **Google Docstring**.
:::

### Method Comments

```python
def add_numbers(a: int, b: int) -> int:
    """Add two numbers and return their sum.

    Args:
        a: The first number.
        b: The second number.

    Returns:
        The sum of the numbers.

    Raises:
        ValueError: The input arguments are not integers.
    """

    if not all(isinstance(x, int) for x in (a, b)):
        raise ValueError("arguments must be integers.")
    return a + b
```

### Configuration Class Comments

Configuration objects inherit from `ConfigEntry`, and semantic field blocks
inherit from `ConfigGroup`. Type annotations define field types, while
`Field` describes defaults, constraints, and Chinese descriptions. Use
`default_factory` so groups and lists are independent for each instance.

```python
from typing import Literal

from pydantic import Field

from app.config import ConfigEntry, ConfigGroup


class GlobalConfig(ConfigEntry):
    """Example declaration of global configuration."""

    class FunctionFields(ConfigGroup):
        HistoryRetentionTime: Literal[7, 15, 30, 60, 90, 180, 365, 0] = Field(
            default=0, description="History retention in days; 0 means no cleanup"
        )
        IfAllowSleep: bool = Field(default=False, description="Whether sleep is allowed")
        IfSilence: bool = Field(default=False, description="Whether silent mode is enabled")

    class NotifyFields(ConfigGroup):
        IfSendStatistic: bool = Field(default=False, description="Whether to send runtime results")

    Function: FunctionFields = Field(default_factory=FunctionFields)
    Notify: NotifyFields = Field(default_factory=NotifyFields)
```

Configuration fields and their validation rules are declared once in the
configuration model. API input and output contracts are derived from that
model. Runtime private state is not persisted. See
[Configuration Framework](../core/config.md) for field types and calling
conventions.

## Backend Function Calls

::: tip Overview
Use positional arguments only when the meaning is obvious at a glance. Otherwise, use keyword arguments. Boolean and multi-argument calls must use keyword arguments.
:::

To improve readability, reduce misuse, and improve collaboration efficiency, follow these function-call rules:

### 1. Simple functions with clear meaning -> use positional arguments

When there are few parameters, usually no more than two, and the meaning is clear, positional arguments are acceptable.

Example:

```python
add(1, 2)
math.sqrt(4)
```

### 2. Less obvious, many-parameter, or easily confused functions -> use keyword arguments

Keyword arguments improve readability, do not rely on positional order, and are safer.

Example:

```python
UserItem(user_id=str(uid), name=config.get("Info", "Name"), status="waiting")
```

### 3. All boolean parameters must use keyword arguments

Avoid unreadable calls.

Not recommended:

```python
send_notification(True, False)
```

Recommended:

```python
send_notification(enable=True, urgent=False)
```

### 4. When there are more than two arguments, prefer keyword arguments

This improves maintainability and reduces the risk of order mistakes.

Example:

```python
connect(host="localhost", port=3306, timeout=5)
```
