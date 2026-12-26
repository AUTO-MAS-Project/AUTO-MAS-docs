# 合规检查

插件合规检查用于发现入口、依赖声明、SDK 使用和界面资源等问题。开发时可以检查源码，发布前还应检查准备上传的 wheel。

以下命令均在主仓根目录执行。先按[环境配置](/developer/getting-start/environment.md)安装依赖，将示例路径替换为实际项目或文件。检查时使用与目标 SDK 对应的[宿主提交](/developer/getting-start/build-and-publish.md#sdk-开发修订)。

## 检查源码

```powershell
uv run --locked python scripts/plugin_compliance_check.py ../hello-demo --require-non-empty
```

默认执行开发阶段的静态检查。检查当前工作树 `plugins/` 下的本地项目时，使用 `--dev` 代替项目路径。提供跨插件服务的项目还可以加上 `--check-types` 检查[服务类型契约](/developer/plugins/fundamentals/service.md#服务类型契约)。

## 检查发行包

_以下示例检查一个已构建的通用 wheel，并在隔离目录中验证它及其依赖能否安装。_

```powershell
uv run --locked python scripts/plugin_compliance_check.py ../hello-demo/dist/auto_mas_hello_demo-0.1.0-py3-none-any.whl --mode pr-ci --release --install-deps --require-non-empty --json
```

- `--release`：按发行要求检查实际 SDK 及 README 中的市场信息。
- `--install-deps`：安装受检 wheel 和依赖，核对使用的文件。只检查依赖求解时可使用 `--verify-uv`。
- `--require-non-empty`：没有找到候选文件时报告失败，避免遗漏实际检查。
- `--json`：输出结构化报告，便于 CI 保存和复查。

同一版本提供多个平台的 wheel 时，可以用 `--select-platform-wheels` 选择当前平台匹配的文件。每个平台分别保留受检文件名和摘要。

## 运行期检查

静态检查可以发现导入路径或包结构错误。还需要执行插件代码时，`--runtime` 会在静态检查通过后用独立子进程检查运行期契约。动态检查使用当前平台。

社区候选默认只做静态检查。构建第三方源码和执行第三方插件代码都需要独立的隔离环境。检查现成的 wheel 时无需重新构建候选源码。

## 在 CI 中执行检查

源码检查可以使用主仓的 [插件合规工作流](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/dev/.github/workflows/plugin-compliance-reusable.yml)。发布前使用[预构建 wheel 工作流](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/dev/.github/workflows/plugin-compliance-wheel-reusable.yml)，将本次构建的产物交给检查和发布作业。

1. **选择宿主**。将 `host_sha` 固定到已核对的宿主提交，记录目标 SDK 和规则版本。
2. **指定产物**。单个产物填写 `wheel_artifact_name`，多包构建填写 `wheel_artifact_pattern`。两者只填一项。已知文件数量时填写 `expected_wheels`。
3. **查看结果**。核对各平台的报告、检查阶段和 `enforcement` 设置。`shadow` 用于观察，不能仅凭工作流成功判断所有规则都已通过。
4. **发布受检文件**。上传同一份 wheel，从发行源重新下载并核对 SHA-256。工作流写法见[打包与发布](/developer/plugins/fundamentals/publish.md#工作流模板)。

## 常见问题

| 现象 | 检查内容 |
| --- | --- |
| 源码可以启用，发行包无法加载 | 检查 wheel 中的包入口、资源和 `METADATA`，确认没有被同 ID 的本地源码覆盖。 |
| 找不到匹配的 SDK | 对照宿主实际版本与 wheel 的 `Requires-Dist`，注意开发修订号。 |
| 插件可以安装，界面无法打开 | 检查 `ui/manifest.json`、页面绑定、`panelApi` 及清单引用的资源。 |
| 检查通过，市场仍未显示 | 查看市场收录和目录刷新结果。 |
| 市场已有条目，本机仍提示冲突 | 查看[插件环境管理](/developer/core/plugin-environment.md#异常处理)中的联合求解要求，检查本机已有插件和版本下限。 |
