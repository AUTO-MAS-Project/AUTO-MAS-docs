# Environment Setup

Follow this single page top to bottom: install tools, clone the repo, install dependencies, and start from source.

## 1. Install Prerequisites (One-Time)

Python 3.12 (`.python-version`), Node.js 24 (`frontend/.node-version`), and Yarn 4 (`frontend/yarn.lock`) are managed automatically by `uv` and `vp`. **No manual Python, Node.js, or Corepack setup is needed.**

| Tool | Windows (PowerShell) | macOS / Linux | Purpose |
| --- | --- | --- | --- |
| **Git** | `winget install --id Git.Git -e` | System package manager | Clone and commit |
| **uv** | `winget install --id=astral-sh.uv -e` | `curl -LsSf https://astral.sh/uv/install.sh \| sh` | Backend Python environment & deps (0.12+ recommended) |
| **vp (Vite+)** | `irm https://vite.plus/ps1 \| iex` | `curl -fsSL https://vite.plus \| bash` | Frontend runtime, package manager, build & tests |
| **VC++ Runtime** | [Latest x64 Redistributable](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist?view=msvc-170) | Not needed | Windows native runtime dependency |

**Reopen your terminal** (and restart open IDEs) after installing, then verify:

```powershell
git --version; uv --version; vp --version; vp env doctor
```

::: info Root `.env` is no longer read
Source launches default to development mode; packaged builds pass `AUTO_MAS_ENV=production`.
:::

## 2. Clone and Install Dependencies

::: code-group

```powershell [PowerShell]
git clone --branch dev https://github.com/AUTO-MAS-Project/AUTO-MAS.git
cd AUTO-MAS

# 1. Backend: create/reuse root .venv and install locked runtime + dev deps
uv sync --locked

# 2. Frontend: install locked dependencies via yarn.lock
Set-Location frontend
vp install --frozen-lockfile
Set-Location ..

# 3. Diagnose (checks dev ports 36164 / 5173 only; never touches prod 36163)
uv run --no-sync python scripts/dev_doctor.py
```

```bash [Bash]
git clone --branch dev https://github.com/AUTO-MAS-Project/AUTO-MAS.git
cd AUTO-MAS

# 1. Backend: create/reuse root .venv and install locked runtime + dev deps
uv sync --locked

# 2. Frontend: install locked dependencies via yarn.lock
cd frontend && vp install --frozen-lockfile && cd ..

# 3. Diagnose (checks dev ports 36164 / 5173 only; never touches prod 36163)
uv run --no-sync python scripts/dev_doctor.py
```

:::

### Switching Mirrors (Temporary, Current Terminal Only)

Override registries via environment variables instead of editing `frontend/.yarnrc.yml`, `pyproject.toml`, or lockfiles:

::: code-group

```powershell [PowerShell]
# Backend PyPI (uv)
$env:UV_DEFAULT_INDEX = "https://pypi.tuna.tsinghua.edu.cn/simple"

# Frontend packages & Electron (vp uses Yarn 4 under the hood)
$env:YARN_NPM_REGISTRY_SERVER = "https://registry.npmmirror.com"
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"

# Only needed when installing Playwright Chromium for E2E
$env:PLAYWRIGHT_DOWNLOAD_HOST = "https://npmmirror.com/mirrors/playwright"
```

```bash [Bash]
# Backend PyPI (uv)
export UV_DEFAULT_INDEX="https://pypi.tuna.tsinghua.edu.cn/simple"

# Frontend packages & Electron (vp uses Yarn 4 under the hood)
export YARN_NPM_REGISTRY_SERVER="https://registry.npmmirror.com"
export ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"

# Only needed when installing Playwright Chromium for E2E
export PLAYWRIGHT_DOWNLOAD_HOST="https://npmmirror.com/mirrors/playwright"
```

:::

- Rerun `uv sync --locked` or `vp install --frozen-lockfile` after setting these. Close the terminal to revert to default sources (or remove them with `Remove-Item Env:<NAME>` in PowerShell).
- `uv` reads `UV_DEFAULT_INDEX` (not `PIP_INDEX_URL`), and Yarn 4 reads `YARN_NPM_REGISTRY_SERVER` (not `npm_config_registry`).
- For persistent use, add them to your shell profile (`$PROFILE` / `~/.bashrc` / `~/.zshrc`) or user environment variables.
- **Runtime** downloads try **CNB first, then GitHub** automatically; if both time out, download manually and set `AUTO_MAS_RUNTIME_EXE` (see Section 5).

## 3. Start from Source

Development mode listens on `http://127.0.0.1:36164` (API docs at `/docs`), isolated from the packaged app (`36163`).

::: tip Administrator Privileges
Run your terminal or IDE as administrator when debugging emulator or window-control features. The dev backend does not self-elevate.
:::

### Option A: Fullstack Launch (Recommended)

```powershell
cd frontend
vp run dev
```

On Windows, this downloads and caches **AUTO-MAS Runtime**, starts Vite (`5173`), Electron, and the backend, and tears down the backend process tree on exit.

### Option B: Split Launch (Backend Breakpoints)

```powershell
# Terminal 1 (repo root)
uv run --no-sync python main.py

# Terminal 2 (frontend/)
vp run dev:frontend
```

Run `uv run --no-sync python scripts/dev_doctor.py --init-vscode` from the repo root to generate a minimal `.vscode/launch.json` without overwriting an existing file.

### Option C: Browser Preview / Non-Windows

```powershell
# Terminal 1 (frontend/)
vp run backend

# Terminal 2 (frontend/; add -- --port 5174 for a second parallel worktree)
vp run web
```

> When working on the host repo with older local plugin repos under `plugins/`, temporarily set `$env:AUTO_MAS_PLUGIN_DEV_COMPLIANCE = '0'` in the current terminal to bypass `BASE-S03` blocking during local debugging.

## 4. After Pulling `dev`

Run these three commands after updating to prevent most startup failures:

```powershell
uv sync --locked
Set-Location frontend; vp install --frozen-lockfile; Set-Location ..
uv run --no-sync python scripts/dev_doctor.py
```

## 5. Startup Troubleshooting

Backend logs live in `debug/app.log` (start from the latest `应用运行环境: development` line); Runtime logs live in `%APPDATA%\frontend-dev\auto-mas-runtime\debug\runtime\`.

| Error / Symptom | Likely Cause | Fix |
| --- | --- | --- |
| `ENVIRONMENT_BROKEN` / `development path is missing` | No real `.venv` directory at repo root | Run `uv sync --locked` |
| `ENVIRONMENT_BROKEN` / `development path is a reparse point` | `.venv` is a symlink or junction | Replace with a real directory via `uv sync --locked`, or use Option B |
| Plugin/business init failed (`BASE-S03/CORE_VERSION_MISMATCH` in `app.log`) | `dev` bumped `auto_mas_core` `.devN` while local `plugins/` repos pin an older SDK | Update those plugin repos, or set `$env:AUTO_MAS_PLUGIN_DEV_COMPLIANCE = '0'` |
| Missing `general_adapter` (or newly split plugin) | Local `config/scripts.yaml` references a newly extracted plugin missing from `plugins/` | Place the plugin repo under `plugins/`, or remove stale test config |
| Clicking Retry reports activation timeout or forced termination | Leftover backend shutdown state from the prior failure | Close the window, run `uv run --no-sync python scripts/dev_doctor.py --kill-dev`, fix the first error, and relaunch |
| Runtime download times out | Both CNB and GitHub Releases are unreachable | Download the version in `res/runtime-version.txt` manually and set `AUTO_MAS_RUNTIME_EXE` |
| Port `5173` / `36164` already in use | Stale dev process or a second worktree | Run `scripts/dev_doctor.py --kill-dev`; use Option C with `-- --port 5174` for a second worktree |
| `pytest-of-*` errors inside `debug/app.log` | Local pytest runs log into the same file | Jump to the latest `应用运行环境: development` session |

## Common `vp` Commands (in `frontend/`)

| Task | Command |
| --- | --- |
| Install / sync deps | `vp install --frozen-lockfile` |
| Start fullstack / frontend only | `vp run dev` / `vp run dev:frontend` |
| Typecheck & boundary check | `vp run typecheck` |
| Lint + format check | `vp check` (or `vp lint` / `vp fmt`) |
| Unit tests | `vp test` |
| Build desktop app | `vp run build` |

## Next Steps

- Branches, commits, and PR rules: [Development Standards](/en/developer/getting-start/development-specifications.md)
- Tests and one-command PR preflight: [Testing and Verification](/en/developer/getting-start/testing.md)
- Repository rules and AI workflow: [Repository and Agent Rules](/en/developer/getting-start/agent-and-repository-rules.md)
