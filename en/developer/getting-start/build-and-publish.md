# Build and Release

## Build locally

Before building locally, complete [Environment Setup](/en/developer/getting-start/environment.md).

Run the following commands from the repository root:

```powershell
cd frontend
vp install --frozen-lockfile
vp run build
```

This builds the Windows x64 desktop bundle without bundling Runtime and without publishing. The runnable output is written to `frontend/dist/win-unpacked/`.

## CI builds

On pull request open/update/reopen and pushes to `dev` or `main`, the [CI Build Artifacts][ci-package] workflow builds an unsigned Windows x64 portable ZIP (skipped automatically for Markdown-only or `docs/`-only changes). You can also trigger it manually in GitHub Actions and download the result from the run's Artifacts section.

| Build mode | When to use | Contents and backend source |
| --- | --- | --- |
| Standard verification package | Verify a PR or branch | Contains the built frontend and Electron, with the same commit's backend bundled under `repo/`; Runtime is prepared separately. |
| Alpha test package | Manually run on `dev` with `alpha` checked | Includes a verified Runtime and prepares the backend from `dev` on startup. Versioned `vX.Y.Z-alpha.<run_number>`, with `build-source.json` recording frontend commit, backend branch, Runtime version, and SHA-256. |

When changing Electron or packaging configuration, download and test the matching verification package. For other PR checks, see [Testing and Verification](/en/developer/getting-start/testing.md) and the [main repo verification skill][ci-skill].

## Maintainer releases

Releases are triggered manually in two steps in GitHub Actions: run [Prepare Release][prepare-release] to open a release PR, review and merge it, then run [Build and Publish App][build-app] to build, sign, publish the GitHub Release, and distribute across channels.

### 1. Prepare and review the release PR

Keep ordinary changes in [changelog fragments](/en/developer/getting-start/development-specifications.md#version-records). Fragments stay on the branch and are compiled and removed by **Prepare Release**, which also updates version files in the release PR.

Trigger [Prepare Release][prepare-release] on `dev` or the target line's latest `release/<version>` branch to compute the next version from reachable tags, compile remaining fragments, sync version files, and open a `Release <version>` PR.

| `kind` | Purpose | Version rule |
| --- | --- | --- |
| `beta` | Publish a beta from `dev` | Increments `beta.N`, or starts the next version's `beta.1` after a stable release. |
| `stable` | Promote a stable release from `dev` | Promotes the latest `vX.Y.Z-beta.N` to `vX.Y.Z`. |
| `patch` | Ship a patch from the latest release branch | Increments patch number `Z`. |
| `explicit` | Specify an explicit version | Requires `version`, greater than the latest reachable version and unused as a tag. |

Before merging the release PR, verify the version, release notes, highlights, and any commits flagged for manual review:

- **Stable**: merge the reviewed `dev` into `main` per the [branch rules][branch-rules], then publish from `main`.
- **Beta**: publish directly from `dev`.
- **Patch**: publish from the `release/*` branch after merging the release PR.

### 2. Build, sign, and distribute

Manually trigger [Build and Publish App][build-app] on the branch with the merged release PR. It validates the version, notes, pending fragments, tags, and branch name, then runs:

1. **Bundle Runtime**: reads `res/runtime-version.txt`, downloads the matching Runtime executable, verifies SHA-256, and bundles it (see [Runtime notes][local-build]).
2. **Sign and package installer**: signs `AUTO-MAS.exe` via SignPath and packages with Inno Setup. Stable and patch installers are also signed; beta builds sign only the main executable.
3. **Archive and distribute**: produces `AUTO-MAS-<version>-x64.zip` and `AUTO-MAS-Setup-<version>-x64.zip`, creates the tag and `release/<version>` branch, uploads to GitHub Release, then triggers CNB and uploads to the self-hosted source and MirrorChyan.

Notes:

- **CNB distribution**: uses the selected branch's [CNB config][cnb-config]. On `dev`, `.cnb.yml` defines entries for `main` and `dev`; verify channel configs before shipping a patch from `release/*`.
- **Self-hosted upload**: `dev` uses `datacenter_upload_mode` (`r2` by default, `tus` optional). Beta updates only the beta channel; stable and patch update both stable and beta.
- **Runtime releases**: Runtime ships independently from `AUTO-MAS-Runtime`. The main repo's [Build and Sign Runtime][runtime-signing] workflow checks source commit/tag, signs the build, and hands artifacts back to Runtime.

### 3. Backend hot-updates for released versions

Installed releases track their corresponding `release/<version>` branch through Runtime while keeping the installer's bundled frontend.

- **Small, pure-backend fixes**: land in `dev` first, then cherry-pick to the corresponding `release/<version>` branch per the [branch rules][branch-rules].
- **Frontend or Electron fixes**: cannot be delivered via hot-update; they require a new desktop release from the latest stable release branch.

[local-build]: https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/dev/scripts/README.md
[ci-package]: https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/dev/.github/workflows/ci-package.yml
[ci-skill]: https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/dev/.agents/skills/mas-verify-and-ci/SKILL.md
[prepare-release]: https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/dev/.github/workflows/prepare-release.yml
[branch-rules]: https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/dev/AGENTS.md
[cnb-config]: https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/dev/.cnb.yml
[build-app]: https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/dev/.github/workflows/build-app.yml
[runtime-signing]: https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/dev/.github/workflows/build-sign-runtime.yml
