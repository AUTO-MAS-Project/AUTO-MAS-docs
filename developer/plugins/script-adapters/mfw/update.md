# 项目更新

MFW、M9A、MSS 更新的是各托管运行的 MaaFramework 项目。项目更新插件 `maafw_project_update` 负责下载、构建、预检与[切换视图](/developer/plugins/script-adapters/mfw/import-and-payload.md)。本页按插件草稿及宿主 SDK `5.10.0b2.dev2` 说明。

## 更新触发路径

排查进度、重试或停止行为时，先确认调用方用了哪个入口。下表里的专项面板路径相对于当前专项的插件前缀。项目插件的 HTTP 路径相对于 `/api/plugin/maafw_project_update`。

| 入口 | 实际调用 | 结果与进度 |
| --- | --- | --- |
| 运行前更新 | 专项管理器按托管设置调用 `maafw.project_update.v1.update_*` | 进度进入任务日志。用户停止时通过服务作业请求分阶段取消 |
| 专项面板「检查更新」 | [专项端点][panel]收到 `POST /editor/script/{script_id}/update`，当 `action=check` 时调用 `discover_*` 查找 GitHub 可预下载的全量包 | 仅支持非跟随来源且下载源为 GitHub 的托管。返回 `available` 或 `no_download`，后者不能用来断言远端一定没有新版本 |
| 专项面板「更新」 | 同一端点的 `action=apply` 调用 `update_*`，传入 `phase="BeforeRun"` | 等待服务结果，刷新预览并显示消息。成功结果为 `updated` 或 `no_update` |
| [项目插件 HTTP 接口][http] | `POST /maafw/update` 的 `check` 同步检查版本和可安装性，`apply` 登记后台作业 | 只有此处的 `apply` 可通过 `POST /maafw/update/job` 接回进度。检查不会覆盖正在应用的作业 |

三个专项的面板都通过 `panel.request` 调用自己的编辑器。面板在锁定或操作进行中禁用按钮，后端也会检查面板归属、托管锁和项目占用。服务操作和项目插件 HTTP 手动作业的记录彼此独立。

## 编排

项目服务使用 [`host/project_session.py`][session]，直接 HTTP 请求使用 `api/update.py`。两者都借助 `host/update_session.py` 组装参数，再由 [`host/view_update.py` 中的 `run_view_update()`][views] 在谱系锁内协调切换。下文的 `core/project_update/` 位于同一个项目更新插件内。

1. **同步组版本。** 先把触发托管切到当前渠道可用的目标载荷，再从视图重读 interface。使用预下载结果前，检查视图路径、谱系与项目身份。等待期间项目发生变化时丢弃旧候选。
2. **发现版本。** Mirror 酱版本查询不带 CDK。选用 GitHub 源且项目声明有效仓库时，Mirror 酱未接入或查询失败可以改查 GitHub Release。自动更新在下载前检查预检失败记录。
3. **获取发行包。** `transport.download_resumable()` 按配置处理代理、镜像、缓存和断点续传，传递进度与取消令牌。满足条件的 GitHub 全量包可以走区间差量。
4. **构建和预检。** 从当前载荷构建暂存目录，按投影规则筛选包内文件。实际准备新版本的运行环境，验证通过后才登记载荷。
5. **登记并切换。** 登记成功后推进该渠道的组版本，切换触发托管并传播到同组空闲成员。登记前停止或失败时丢弃未完成的暂存结果。已经登记的载荷可能暂时还没有被所有视图采用。
6. **确认环境。** 切换后按需确认[运行环境](/developer/plugins/script-adapters/mfw/runtime-env.md)。运行中的同组托管可在正常收尾或下一轮运行前同步。运行前更新和环境确认发生在单个账号的运行时限之外。

直接 HTTP 的 `apply` 在托管运行时拒绝操作，整段持有当前视图的预约，等待谱系锁的上限为 5 秒。运行前更新在切换视图时另取预约，暂时无法切换时留待后续同步。排查忙碌提示时应区分项目已在更新、托管正在运行和视图被其他操作占用。

## 下载源、凭据与代理

| 设置 | 行为 |
| --- | --- |
| `Update.Source`、`MirrorChyanCDK`、`Channel` | [凭据解析器][credentials]读取托管自身的选项。全局 CDK 和渠道用于 AUTO-MAS 自身更新。项目渠道为稳定版或测试版 |
| `Update.AutoUpdateMode` | 旧的 `AfterRun` 按 `BeforeRun` 解析。「不更新」只关闭该托管主动联网检查，仍可同步组内目标载荷 |
| `Update.ProxyAddress` | 留空时跟随全局代理，填写时优先使用托管代理。下载和运行环境安装都要使用同一配置。日志只描述代理来源，避免记录地址中的账号密码（[#943][943]） |
| `Update.GitHubMirror` | 全局镜像开关只作用于 GitHub Release 下载。资产没有 SHA-256 时不使用加速镜像，镜像返回错误页时不能破坏已有断点（[#945][945]） |

需要检查 CDK 状态的外部客户端可用 `POST /api/plugin/maafw_project_update/maafw/mirror-cdk`。这个请求把 CDK 放在请求体里，按托管视图读取项目标识，不会为了查询而重建视图。插件经 SDK 调用 `query_mirror_cdk_status()`，先查最新版，再把该版本作为第二次请求的 `current_version`，避免查询状态时申请下载地址（[#1330][1330]）。视图或项目标识不可用时返回 `unsupported`，网络失败时返回 `error`。

直连下载最多尝试 5 次，重试间隔依次为 1、3、9、27 秒。默认单次读超时为 30 秒，整个传输没有固定的总时长限制。

## 全量与差量

项目源提供的差量包需要可信的文件基线。更新得到的载荷逐文件记录包内哈希。对本地导入、旧投影规则、已标记损坏或仍保留旧布局原生库的载荷，使用全量包。GitHub 的区间差量则是在传输全量包时节省流量，见下一节。

`core/project_update/apply.py` 中的 `build_package_plan()` 负责枚举需要落盘的条目。改变投影口径时，还要同步检查 `range_delta._check_layout()`。全量更新根据以下边界清理旧文件。

- 删除上一个包包含而新包已移除的条目，以及从本地导入、位于新 interface 资源目录内且新包未包含的旧条目。保留资源目录外的用户文件，_例如 `preset/` 下的自建预设。_
- 清理新包淘汰的外壳原生库位置。新包完整接管原生库目录、`MaaAgentBinary/` 或项目自带解释器目录时，移除其中新包没有的文件，避免混装（[#659][659]、[#1144][1144]、[#1157][1157]）。
- 资源目录、Agent 代码目录及与它们存在包含关系的目录不按整目录接管。解释器如果恰好在 Agent 目录下，也要先检查这个边界。
- 本地修改过的受管文件按新版本替换，旧内容留档（[#810][810]）。手工装进自带解释器的额外依赖可能在全量更新后消失，请在项目的依赖清单里声明它们。

## GitHub 区间差量

需要 GitHub 全量 ZIP 包时，更新器可先用 HTTP Range 直连 `github.com` 读取 ZIP 中央目录。它按 CRC32 和大小比较条目，只取变化的文件，其他文件从当前载荷复用，再按全量包规则建立新载荷。这里使用 Release 资产，避免标签源码包在文件布局、换行或原生库上与发行包不一致（[#1157][1157]）。

- **回退条件。** 服务端不支持 Range、校验失败、超时、需要获取超过资产大小的 40% 或超过 3000 条时，丢弃区间结果并改下整包。用户请求停止时直接走取消收尾。
- **比较剩余时间。** 有可用镜像且资产带 SHA-256 时，[RangeMirrorSpeedGuard][range] 会在直连预计总耗时超过 120 秒或网络用时超过 180 秒时启动镜像测速，期间继续下载。只有镜像下载完整包的预计耗时更短时才放弃区间传输。测速失败时继续直连。
- **诊断开关。** 临时设置 `AUTO_MAS_MAAFW_FORCE_FULL_PACKAGE=1` 可强制整包下载，方便比较两种路径。该开关不写入托管配置。
- **显示名称。** 核心进度中的 `delta` 在面板进度模型中统一映射为 `incremental`。

## 预检与备忘

- 在暂存目录实际建立运行环境。预检使用独立的隔离环境目录，结果不写入正常的环境缓存。预检不通过时放弃新版本，保留可工作的原视图（[#901][901]）。
- 共享解析库的 `maafw_interface.agent_runtime.agent_env.import_check` 使用项目解释器和 Python AST 检查 Agent 启动时必需的导入。只检查静态信息，不运行项目代码。对不确定的条件导入和第三方模块只给提示（[#1117][1117]）。
- `core/project_update/precheck_memo.py` 按谱系和目标版本保存预检失败记录。自动更新发现相同失败时避免重复下载。若失败源于 PyPI 缺少所需 binding，后续可轻量探测版本是否已出现。
- 直接调用项目插件的 HTTP `apply` 会强制重试，允许处理误发高主版本的特殊回退。专项编辑器的「更新」走项目会话，仍使用该会话的预检判断。

## 投影规则改版与补齐

当投影规则的调整会导致现有载荷缺文件时，递增 `PROJECTION_REVISION`，并在 `projection_legacy.py` 保留旧规则的判断逻辑。

运行前和项目插件 HTTP 检查更新时，`host/view_heal.py`、`core/project_update/projection_heal.py` 比较新旧规则，定位新规则应保留、旧规则剔除且载荷中缺失的文件。按导入目录、下载缓存、GitHub 发行包的顺序寻找缺失条目，构建同版本的超集载荷并同步到组内托管（[#1110][1110]、[#1117][1117]）。

每个载荷保留检查结果。暂时性失败最多尝试 3 次，间隔至少 6 小时。单次查找和获取缺项的预算为 45 秒，超时时沿用当前载荷运行。

## 更新面板与进度回放

[专项面板](/developer/plugins/script-adapters/mfw/frontend.md)用操作状态和最终通知展示结果。需要在程序里恢复手动更新记录时，使用项目插件的[手动作业接口][job]。以下请求体中的 UUID 应替换为实际托管 ID。

```http
POST /api/plugin/maafw_project_update/maafw/update
Content-Type: application/json

{"scriptId":"01234567-89ab-cdef-0123-456789abcdef","action":"apply"}
```

这个请求会等待作业完成。请求断开时，宿主后台任务组继续持有作业。同一个托管在更新期间再次提交 `apply` 会等待已有作业。可从另一个请求读取快照。

```http
POST /api/plugin/maafw_project_update/maafw/update/job
Content-Type: application/json

{"scriptId":"01234567-89ab-cdef-0123-456789abcdef","wait":false}
```

1. 读取 `data.state`。`idle` 表示没有可查询的作业，`running` 表示运行中，`finished` 表示已经结束。
2. 按 `data.jobId` 区分作业，按顺序重放 `data.events`。连续的同阶段进度会合并，日志保留最近 300 条。这是快照，重复查询时不要把整份事件列表再次追加。
3. 如需等待完成，带 `wait: true` 再查询一次。结束后检查 `data.result.code`、`message` 和 `data`。`finished` 本身不代表更新成功。

## 限制

- 版本发现需要有效的项目版本和来源信息。Mirror 酱依赖 `mirrorchyan_rid`，GitHub 可以按项目声明的 `github` 仓库查找发行版本。跟随来源目录时应[同步本地来源](/developer/plugins/script-adapters/mfw/import-and-payload.md#开发者模式)。
- 记录保存在后端进程内，下次手动更新、插件停用或后端退出后清除。专项编辑页的服务操作没有自动接入上述回放记录。环境准备的 HTTP 响应带有阶段日志，服务调用方通过各自作业的 `poll` 取事件，均不依赖专用 WebSocket。
- 手动 HTTP 更新没有用户停止按钮。关闭请求只结束等待。宿主关闭后台任务组时，插件给正在进行的文件事务设置停止令牌，等其停写后再释放预约。取消、断线和重载行为可参阅[进度回归测试][tests]。

[panel]: https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/panel_api.py#L308-L347
[session]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/project_session.py#L1147-L1255
[views]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/view_update.py#L476-L531
[range]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/core/project_update/range_delta.py#L94-L158
[credentials]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/update_credentials.py#L92-L137
[job]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/api/update_job.py#L225-L333
[http]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/api/routes.py#L340-L385
[tests]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/tests/test_project_progress.py
[659]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/659
[810]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/810
[901]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/901
[943]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/943
[945]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/945
[1110]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1110
[1117]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1117
[1144]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1144
[1157]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1157
[1330]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1330
