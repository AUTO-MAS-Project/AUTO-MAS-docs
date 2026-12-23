# 导入与载荷视图

在 MFW、M9A、MSS 三个专项中，用户选择的是**来源目录**，任务实际运行在各自的**视图**里。同一项目的多个托管可以复用一份**载荷**。排查“项目已更新，某个托管还在用旧版”时，先查该托管的视图标记，再查更新渠道和占用情况。

本页对应插件草稿及宿主 SDK `5.10.0b2.dev2`。下文的 `host/` 与 `core/project_update/` 均位于共享仓的 `packages/auto-mas-maafw-project-update/src/maafw_project_update/` 下。

## 导入

_以通用 MFW 的[托管面板](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/features/script/ScriptPanel.vue#L104-L141)为例，选好目录后，`requestEditor` 通过 `panel.request` 向当前专项的 `POST /editor/script/{script_id}/project` 提交路径。_ 普通配置修改仍走 `panel.saveConfig`。

1. **专项校验输入。** [面板端点][panel]核对当前面板与托管的归属，用配置模型校验目录字段，再调用 `maafw_interface` 解析项目声明。M9A 和 MSS 分别按自己的项目判据拒绝不匹配的目录。导入已有托管时，托管类型、UUID 与负责写回配置的专项保持不变。
2. **取得托管锁和视图预约。** 专项先取托管的独占锁。Kit 的 `ProjectOpener` 通过 `maafw.project.v1.open_*` 服务预约视图，再等待项目服务准备完成。托管锁保护配置写入，预约防止另一项导入、更新或执行任务同时替换视图。
3. **构建项目并提交配置。** [项目更新插件][files]选取运行所需文件，登记载荷，建立视图。专项拿到 `record_update` 后持锁写回来源、导入报告等字段。项目打开成功后，Kit 只给任务队列为空的账号补默认值，已有的手排队列原样保留。
4. **释放资源并刷新预览。** 专项先交还项目预约，再解锁托管。面板重新获取预览和目录字段，显示导入结果。关掉编辑页时已经开始的受保护操作仍需完成收尾。面板显示忙碌状态，不能依赖专用 WebSocket 逐字节接收导入进度。

`Info.Path` 保存来源目录。面板的路径框只读，旁边的导入按钮可以重新选择来源。运行和预览均使用视图。托管被锁定时，预览只读取已有视图，避免重建时影响运行。校验来源应在复制之前完成，参见 [#1258][1258]。

### 运行前怎样找到项目

- `host/embedded_project.py` 中的 `resolve_maafw_project_root()` 返回视图路径。其他包可用 `maafw_native.layout.view_dir()` 按同一规则定位视图。需要补建时由项目服务执行 `ensure_embedded_copy()`。
- 普通模式下，视图缺失或来源与导入记录不一致时需要重新导入。如果来源已删除而视图健康，就沿用视图。架构自检发现原生库不匹配时，可以只读检查来源，以区分「重新导入」和「换发行包」两种提示，参见 [#1024][1024]。
- 来源和视图都缺失时，`_rebuild_from_group()` 尝试从同项目的载荷、已登记的来源或同来源旧副本恢复。仍找不到可用项目时才提示重新选择目录。

## 投影

`core/project_update/projection.py` 生成文件清单。排查“项目在原目录能跑，导入后缺文件”时，应同时检查项目声明、投影规则版本和导入报告中的告警。

| 规则 | 原因与示例 |
| --- | --- |
| 保留 interface 声明的 import、资源、控制器附加资源、语言文件、Agent 和前置任务目录、依赖清单、图标、欢迎信息 | Agent 可能还要读取未声明的文件，_例如 MaaEnd 的 `data/`、`locales/` 和 M9A 的 `data/activity`_ |
| 对未声明的每个顶层条目分别计算尚未覆盖的文件大小，通常不超过 64 MiB 就保留 | `UNDECLARED_KEEP_LIMIT` 是逐条目的限制。识别出的离线依赖目录（_如含 wheel、`get-pip.py`_）以及已声明的 Agent 目录有专门处理 |
| 第 2 版规则只在顶层按名称剔除界面程序、Qt 运行时与 `cache/`、`logs/`、`temp/`、`update/`、`backup/` 等运行期目录。各级目录只过滤明确的缓存和临时文件 | 避免误删 Agent 代码里的 `battle/runtime/` 或资源目录里的 `UI/` 图片，参见 [#1104][1104] 和 [#1117][1117] |
| `debug/` 不进载荷。导入时由 `_runtime_state_seed` 选取不超过 1 MiB 的非日志状态文件放进私有视图 | 保留账号盐值、时区偏移等需要读回的状态 |
| 识别到项目自带的原生库和解释器目录时按原布局带入，过滤字节码缓存。冻结 Python 外壳散在根目录的二进制依赖包不带入 | 保留 Agent 所需的解释器和原生库，避免残缺依赖遮蔽实际模块 |
| 保留各架构文件。遇到混装原生库时先提示，_例如 `maafw/` 与 `runtimes/<rid>/native` 并存_ | 架构提示基于当前视图。淘汰旧文件由全量更新按新包处理，参见 [#1102][1102] 和 [#1144][1144] |

## 载荷与视图

| 位置 | 内容与维护方 |
| --- | --- |
| `data/mfw/.payloads/<谱系>/<版本>-<hash8>/` | `core/project_update/payloads.py` 登记的不可变文件树。旁边的清单记录文件摘要，内容或版本变化时可生成新的载荷 ID |
| `data/mfw/<12hex>/` | 每个托管的完整工作目录。目录名取托管 UUID 去掉连字符后的前 12 位，以缩短 Windows 路径（[#973][973]） |
| 视图根下的 `.auto_mas_view.json` | 本次物化的谱系、载荷 ID、版本和时间。判断实际版本以这个标记为准。它与视图一起切换，不计入内容指纹 |
| `data/maafw_blobs/<ab>/<sha256>` | 按内容复用的大文件。载荷和视图都可链接到这里 |
| `data/mfw/.switch/` | 切换日志，供启动恢复使用 |

托管视图路径在换版本后保持稳定。[运行环境](/developer/plugins/script-adapters/mfw/runtime-env.md)的缓存、项目隔离环境、interface 缓存和备份可以继续按原路径查找。来源版本与导入时间等字段用于记录导入过程，不能据此推断当前视图挂载的版本。

## 文件共用与写穿巡检

[共用规则][rules]集中在 `projection.is_shared_path()`。同时满足以下条件时才可共用文件。

- 文件至少 64 KiB。
- 不在顶层的 `config/`、`debug/`、`logs/`、`temp/`、`cache/`、`.pycache/`、`.mas-update/` 或 `.mas-update-cache/` 下，也不在 `*.dist-info` 目录里。
- 后缀不属于 `.lock`、`.sha256`、`.pth`、`.log` 和 `.tmp`，且该路径未被谱系记为私有。

共用文件优先建立硬链接，失败时退回复制。小文件和运行期写入保留在视图内。目录树里同一个目录可以同时有两类文件，因此不能把整棵目录换成 junction。

**不要原地覆盖已有文件。** 硬链接没有写时复制，原地写入会同时改变其他视图和载荷。暂存区通过 `blob_store.place_fresh()` 先移除目标路径，再创建链接或独占新文件。只读属性也会影响所有硬链接，可能导致替换或卸载失败。

运行收尾的 `host/view_audit.py` 先用链接数和修改时间筛出可疑文件，再核对哈希。确认写穿后隔离文件、登记私有路径并标记受损载荷，下一次更新改用全量包。

## 谱系与组

[谱系身份][groups]按 `mirrorchyan_rid`、规范化后的 GitHub `owner/repo`、项目名依次选取，忽略大小写。谱系键取身份串 SHA-256 的前 12 个十六进制字符。相同谱系、相同渠道的托管组成一组。

- 组内按渠道维护目标载荷。正常情况下新版本才会推进组目标。当前载荷不完整、无法在本机加载、新投影规则补齐了文件，或已核对过的发行内容可替代未经核对的导入内容时，也可在同版本内更换载荷。远端普通版本回退不会自动触发降级。手动更新对明确识别出的误发高主版本另有回退处理。
- 本地导入的版本比组目标新时可以推进整组。导入相同或更旧的版本时，托管通常采用组内当前版本。正在运行的成员可以暂时落后。
- 切换 `Update.Channel` 会换组。目标渠道版本较低也可以切换，目标渠道还没有载荷时先沿用当前版本。
- 「不更新」只控制该托管是否主动联网检查。其他托管推进组目标后，它仍会参与同步。旧配置里的 `AfterRun` 按 `BeforeRun` 处理。

## 切换视图

`host/embedded_project.py` 的 `switch_view()` 处理升级、切换渠道和投影补齐。一次典型切换分为以下步骤。

1. 在暂存目录按目标载荷重建文件树。复制视图私有状态。已经在本机改动的受管文件按新版本替换，旧内容留档到 `data/maafw_project_state/<视图哈希>/local-modified/`。
2. 同一路径在新载荷和旧私有文件中都存在时，通常以新载荷为准。`contracts.RUNTIME_STATE_FILES` 中的账号记录等状态随视图保留。`VERSION_BOUND_STATE_FILES` 中的版本相关缓存则随载荷更新。项目解释器里的 MaaFramework binding 由环境准备重新匹配，不作为用户改动存档。
3. 如果新载荷只是补足旧载荷缺失的文件，且共同文件内容一致，就只补缺，避免重复执行项目热更新。
4. 把新标记写入暂存目录，再通过两次重命名完成换入。中途退出时，`recover_switches()` 按日志与磁盘现状收尾。直接重跑整次切换可能把刚换入的文件误当成本地修改。
5. 更新流程在切换后安排运行环境确认。确认成功才记下对应载荷，避免启动游戏后才发现需要重建 Agent 环境。具体时机见[项目更新](/developer/plugins/script-adapters/mfw/update.md)。

## 复用已导入项目

`maafw_project_update` 提供 `embedded/sources`、`embedded/clone` 等项目端点。创建托管时可通过专项支持的入口复用已有项目。复制托管也会通过 Kit 的[集合信号][config]在配置提交后请求项目服务建立目标视图。

- [克隆函数][clone]优先从源托管挂载的载荷物化目标视图，不复制源账号运行状态。尚未采纳的旧副本可按目录克隆，排除调试目录和字节码。
- 插件按目标托管的类型检查项目，目标仍由自己的专项管理。来源和导入记录用于后续重建。新树准备好后才替换目标原有视图。
- 复制时不沿用开发者私有载荷。项目服务优先使用普通渠道版本。普通渠道没有合适的载荷或来源是源码形态时，调用方需要按来源重新导入或报告缺失。

## 开发者模式

`Embedded.FollowSource` 默认关闭。开发者可以在本地修改项目，再用同一托管验证，参见 [#1294][1294]。

- 开启后使用私有渠道 `dev:<视图名>`，载荷版本带 `+dev`。修改仅影响该托管，实际工作目录仍是视图。
- 运行前检查会给投影选中的文件计算来源签名，包含相对路径、大小与修改时间。至多 1 MiB 的文件还会计入内容哈希。签名改变时重新导入。只有时间戳变化且载荷内容相同时，可以只更新签名。
- 暂时无法读取来源时，健康视图可以继续运行，日志会给出警告。来源与可用视图都缺失时需先修复项目。
- 面板「立即同步」经本专项的 `/editor/script/{script_id}/sync` 重新打开项目，要求启用跟随来源并能读取来源目录。项目插件的直接 `embedded/sync` 接口会强制重导。两条调用路径使用不同的入口。
- 跟随来源时不参与普通渠道更新。关闭开关后，运行前检查会尝试切回 `Update.Channel` 对应的组版本。离开开发者载荷时不归档其本地改动。

## 源码形态

典型源码仓有 `assets/interface.json`、根目录的 `agent/` 和 `requirements.txt`，接口里可以出现这样的启动参数。

```json
{
  "child_exec": "python",
  "child_args": ["-u", "./../agent/main.py"]
}
```

- 项目服务识别出源码布局后，把 `assets/` 下的内容提升到视图根目录，`agent/`、`requirements.txt` 等放在根下。视图形状与发行包一致。
- 保持 interface 原文，由 `maafw_interface.interface.agent_entry.flattened_entry_path` 将第一个 Python 入口映射到平铺后的路径。项目投影和解释器规划使用同一个规则。其他越界路径仍会被拒绝。
- `child_exec: uv` 不受支持。它会按项目锁文件另建环境，MaaFramework 与 Python binding 版本可能不一致。
- 源码形态始终按跟随来源处理。以项目服务解析导入报告的结果为准。被 CFA（MFW-PyQt6）源码热更新过的发行包也可使用入口映射，参见 [#1157][1157]。

## 迁移与回收

项目更新插件通过宿主的后台任务组执行启动维护。它从[属主服务][owners]获取完整的托管清单。属主尚未就绪、缺失或查询失败时，不能把空结果当作没有存活托管。

- 启动时尝试采纳没有标记的旧副本。以实际视图文件为准，统一选定同版本目标后再同步各组。运行前还会重试采纳，失败时明确停止本轮执行。
- 启动回收只处理无引用的载荷，跳过本进程启动后新建的内容，删除前在谱系锁内复查。载荷组和视图均无引用的项目才可整体回收。
- 随后清理已无其他硬链接的共用文件。更新包下载缓存按七天未使用的条件清理。启动维护和日常原生日志清理的范围不同。
- [宿主常规备份](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/app/core/config/backup.py#L37-L51)排除 `data/mfw`、`data/maafw_blobs`、`data/maafw_update_cache`、运行池与 Agent 虚拟环境。按路径打包会把同一份硬链接内容重复写入。需要保留的本地修改应另存。

## 限制

- 对超过 1 MiB 的文件，只改变内容而保持大小与修改时间不变时，来源签名可能检测不到。源码仓中未声明的测试或文档目录也可能因体积较小而被带入视图。
- 项目服务的投影器能识别源码布局。面板选取目录时另有入口校验，_例如通用 MFW 会先在所选目录查找 `interface.json` 或 `interface.jsonc`。_ 调试时应明确文件在哪一层，以及当前使用哪个导入入口。

[panel]: https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/panel_api.py#L209-L346
[files]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/embedded_project.py#L19-L48
[rules]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/core/project_update/projection.py#L211-L252
[groups]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/core/project_update/payloads.py#L196-L216
[config]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/config_signals.py#L52-L131
[clone]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/embedded_project.py#L2023-L2057
[owners]: https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/owners.py#L510-L542
[973]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/973
[1024]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1024
[1102]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1102
[1104]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1104
[1117]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1117
[1144]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1144
[1157]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1157
[1258]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1258
[1294]: https://github.com/AUTO-MAS-Project/AUTO-MAS/pull/1294
