# 环境配置

照着这一页从上往下做，即可完成「装工具 → 拉代码 → 装依赖 → 启动源码」。

## 1. 安装前置工具（仅首次）

Python 3.12（`.python-version`）、Node.js 24（`frontend/.node-version`）和 Yarn 4（`frontend/yarn.lock`）都会由 `uv` 与 `vp` 自动接管，**不需要手动安装 Python、Node.js 或执行 `corepack enable`**。

| 工具 | Windows（PowerShell） | macOS / Linux | 用途 |
| --- | --- | --- | --- |
| **Git** | `winget install --id Git.Git -e` | 系统包管理器 | 拉取与提交代码 |
| **uv** | `winget install --id=astral-sh.uv -e` | `curl -LsSf https://astral.sh/uv/install.sh \| sh` | 后端 Python 环境与依赖（建议 0.12+） |
| **vp（Vite+）** | `irm https://vite.plus/ps1 \| iex` | `curl -fsSL https://vite.plus \| bash` | 前端运行时、包管理、构建与测试 |
| **VC++ 运行库** | [下载最新 x64 可再发行包](https://learn.microsoft.com/zh-cn/cpp/windows/latest-supported-vc-redist?view=msvc-170) | 不需要 | Windows 原生运行依赖 |

装完后**重新打开终端**（已打开的 IDE 需重启），验证工具就绪：

```powershell
git --version; uv --version; vp --version; vp env doctor
```

::: info 根目录 `.env` 已废弃
应用环境不再读取 `.env`（源码启动默认开发环境，打包版显式传入 `AUTO_MAS_ENV=production`）。
:::

## 2. 拉取代码并安装依赖

::: code-group

```powershell [PowerShell]
git clone --branch dev https://github.com/AUTO-MAS-Project/AUTO-MAS.git
cd AUTO-MAS

# 1. 后端：创建/复用根目录 .venv，并按 uv.lock 安装运行与开发依赖
uv sync --locked

# 2. 前端：严格按 yarn.lock 安装依赖
Set-Location frontend
vp install --frozen-lockfile
Set-Location ..

# 3. 自检（只探测开发端口 36164 / 5173，不触碰正式版 36163）
uv run --no-sync python scripts/dev_doctor.py
```

```bash [Bash]
git clone --branch dev https://github.com/AUTO-MAS-Project/AUTO-MAS.git
cd AUTO-MAS

# 1. 后端：创建/复用根目录 .venv，并按 uv.lock 安装运行与开发依赖
uv sync --locked

# 2. 前端：严格按 yarn.lock 安装依赖
cd frontend && vp install --frozen-lockfile && cd ..

# 3. 自检（只探测开发端口 36164 / 5173，不触碰正式版 36163）
uv run --no-sync python scripts/dev_doctor.py
```

:::

### 镜像源切换（下载慢或超时时）

建议只用环境变量在**当前终端**临时切换，**不要修改并提交**仓库内的 `frontend/.yarnrc.yml`、`pyproject.toml` 或锁文件：

::: code-group

```powershell [PowerShell]
# 后端 PyPI（uv）
$env:UV_DEFAULT_INDEX = "https://pypi.tuna.tsinghua.edu.cn/simple"

# 前端依赖与 Electron（vp 底层调用 Yarn 4）
$env:YARN_NPM_REGISTRY_SERVER = "https://registry.npmmirror.com"
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"

# 仅跑 E2E 安装 Chromium 时需要
$env:PLAYWRIGHT_DOWNLOAD_HOST = "https://npmmirror.com/mirrors/playwright"
```

```bash [Bash]
# 后端 PyPI（uv）
export UV_DEFAULT_INDEX="https://pypi.tuna.tsinghua.edu.cn/simple"

# 前端依赖与 Electron（vp 底层调用 Yarn 4）
export YARN_NPM_REGISTRY_SERVER="https://registry.npmmirror.com"
export ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"

# 仅跑 E2E 安装 Chromium 时需要
export PLAYWRIGHT_DOWNLOAD_HOST="https://npmmirror.com/mirrors/playwright"
```

:::

- 设完后直接重跑 `uv sync --locked` 或 `vp install --frozen-lockfile`；关闭终端即恢复默认源（PowerShell 也可手动执行 `Remove-Item Env:<变量名>`）。
- `uv` 使用 `UV_DEFAULT_INDEX`（而非 `PIP_INDEX_URL`），Yarn 4 使用 `YARN_NPM_REGISTRY_SERVER`（而非 `npm_config_registry`）。
- 若要长期生效，可将上述变量写入个人 Shell 配置（PowerShell `$PROFILE` / `~/.bashrc` / `~/.zshrc`）或 Windows 用户环境变量。
- **Runtime** 首次下载按 **CNB 优先、GitHub 兜底** 自动切换；若两者均超时，见下方第 5 节手动下载并设置 `AUTO_MAS_RUNTIME_EXE`。

## 3. 启动源码

开发端默认监听 `http://127.0.0.1:36164`（接口文档 `/docs`），与正式版 `36163` 隔离、可同时运行。

::: tip 管理员权限
调试需要操作模拟器或窗口的功能时，请以**管理员身份**运行终端或 IDE。开发态后端不会自动提权。
:::

### 方式 A：直接跑起来（推荐）

```powershell
cd frontend
vp run dev
```

Windows 会自动下载并校验缓存 **AUTO-MAS Runtime**，拉起 Vite（`5173`）、Electron 与后端；退出窗口时自动回收后端进程树。

### 方式 B：给 Python 后端打断点

```powershell
# 终端一（仓库根目录）
uv run --no-sync python main.py

# 终端二（frontend/ 目录）
vp run dev:frontend
```

在仓库根目录运行 `uv run --no-sync python scripts/dev_doctor.py --init-vscode` 可生成极简 `.vscode/launch.json`（不覆盖已有文件）。

### 方式 C：纯浏览器预览 / 非 Windows

```powershell
# 终端一（frontend/ 目录）
vp run backend

# 终端二（frontend/ 目录；并行预览第二个 worktree 可加 -- --port 5174）
vp run web
```

> 修改主仓源码时，若 `plugins/` 下放着旧 SDK 版本的插件仓，可只在当前终端临时设置 `$env:AUTO_MAS_PLUGIN_DEV_COMPLIANCE = '0'` 跳过 `BASE-S03` 静态拦截。

## 4. 每次拉取 `dev` 后

拉新代码后顺手跑这 3 行，能避开大多数启动报错：

```powershell
uv sync --locked
Set-Location frontend; vp install --frozen-lockfile; Set-Location ..
uv run --no-sync python scripts/dev_doctor.py
```

## 5. 启动报错速查

后端日志位于 `debug/app.log`（从最近一条 `应用运行环境: development` 往下看），Runtime 日志位于 `%APPDATA%\frontend-dev\auto-mas-runtime\debug\runtime\`。

| 报错关键词 / 现象 | 常见根因 | 处理方式 |
| --- | --- | --- |
| `ENVIRONMENT_BROKEN` / `development path is missing` | 根目录没有实体 `.venv` | 运行 `uv sync --locked` |
| `ENVIRONMENT_BROKEN` / `development path is a reparse point` | 用符号链接或目录联接代替 `.venv` | 删掉链接后运行 `uv sync --locked` 建实体目录，或改用方式 B |
| `插件或业务初始化失败` / `缺少必需插件：…等 N 个`（`app.log` 含 `BASE-S03/CORE_VERSION_MISMATCH`） | `dev` 推进了 `auto_mas_core` 的 `.devN` 版本，本地 `plugins/` 旧插件被拦截 | 更新对应插件仓库，或临时设 `$env:AUTO_MAS_PLUGIN_DEV_COMPLIANCE = '0'` |
| `缺少必需插件：general_adapter`（或新拆分专项） | 本地旧 `config/scripts.yaml` 引用了新拆出的外置插件 | 将对应插件仓放入 `plugins/`，或清理无关旧测试配置 |
| 点「重试」后提示 `自动业务放行确认超时` / `后端被强制停止` | 上次失败启动的残留收尾状态 | 关闭窗口，运行 `uv run --no-sync python scripts/dev_doctor.py --kill-dev`，解决首条报错后再起 |
| Runtime 下载超时 | CNB 与 GitHub Releases 均不可达 | 对照 `res/runtime-version.txt` 手动下载，设置 `$env:AUTO_MAS_RUNTIME_EXE = '<绝对路径>'` |
| `5173` / `36164` 端口占用 | 残留进程或并行开了多个 worktree | 运行 `scripts/dev_doctor.py --kill-dev`；第二个 worktree 改用方式 C 并加 `-- --port 5174` |
| `debug/app.log` 出现大量 `pytest-of-*` 报错 | 本地 pytest 也写入了同一日志文件 | 跳到最近一段 `应用运行环境: development` 开始查 |

## 常用 `vp` 命令速查（`frontend/` 下）

| 用途 | 命令 |
| --- | --- |
| 安装 / 同步依赖 | `vp install --frozen-lockfile` |
| 启动全栈 / 仅前端 | `vp run dev` / `vp run dev:frontend` |
| 类型与边界检查 | `vp run typecheck` |
| Lint + 格式化检查 | `vp check`（单跑：`vp lint` / `vp fmt`） |
| 单元测试 | `vp test` |
| 构建桌面端产物 | `vp run build` |

## 下一步

- 了解分支、提交与 PR 规范：[开发规范](/developer/getting-start/development-specifications.md)
- 运行测试与本地一键 PR 预检：[测试与验证](/developer/getting-start/testing.md)
- 插件契约、共享环境与 worktree 进阶：[开发与调试](/developer/getting-start/develop.md)
