# 前端与交互

用户在 MFW 账号页取消一个任务的勾选时，究竟改了哪份数据？页面会保留任务实例和顺序，把这次变更写入账号的 `Task.TaskSnapshot`。下次打开时，队列按保存的快照恢复。可以沿这条路径定位大多数编辑问题。

## 页面由谁提供

通用 MFW、M9A、MSS 都有独立的前端源码和构建产物。_以下以通用 MFW 为例，路径从 [专项仓根目录](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/tree/75cfc8f32cbe2f28440e911b19277c470685bbc8) 算起。_

| 要找什么 | 从哪里开始 |
| --- | --- |
| 页面为什么属于这个托管类型 | [ui/manifest.json](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/ui/manifest.json) 的 `bindings` 把 `scriptType`、`surface` 和页面名关联起来 |
| 加载的是哪份文件 | `pages.<页面名>.web` 声明 `entry`、`styles` 和 `panelApi: 2`。构建脚本将入口编译到插件包内的 `ui/` |
| 谁提供面板上下文 | [UserPage.vue](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/pages/UserPage.vue) 从 `@auto-mas/host` 取得 `usePanel(props.panel)`，组合宿主公共块和专项组件 |
| 项目或队列操作在哪里处理 | [requestEditor.ts](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/shared/requestEditor.ts) 根据目标构造相对路径，[panel_api.py](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/panel_api.py) 校验请求，调用配置及项目服务 |

通用 MFW 和 M9A 各有托管页、账号页。MSS 还在[自己的清单](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-mss/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/ui/manifest.json)里声明计划页。跨专项排查时先确认插件 ID 和挂载的页面，不能假定修改通用 MFW 的 Vue 组件会同时改变另外两个专项。

## 托管页

[ScriptPanel.vue](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/features/script/ScriptPanel.vue) 加载托管上下文，读取项目、控制器和资源预览。编辑场景分为两类。

- **修改配置字段**。调用 `panel.saveConfig`，由宿主的保存队列处理。等保存结果确认后再更新依赖这个值的界面。
- **执行项目操作**。使用 `panel.request`，由专项处理导入、立即同步、环境准备、更新和外壳读取。操作返回后重新读取上下文，使用服务返回的状态或说明通知用户。

下表列出通用专项的常用入口。`requestEditor` 会把路径接在 `/editor/script/{script_id}` 之后，宿主再补上插件前缀。

| 操作 | 方法与后缀 | 结果用途 |
| --- | --- | --- |
| 刷新上下文 | `GET`，无后缀 | 项目预览、控制器、资源 |
| 选择来源 | `POST /project` | 校验并准备项目，刷新显示名 |
| 立即同步 | `POST /sync` | 更新跟随来源的视图 |
| 准备环境 | `POST /environment` | 读取本次准备结果 |
| 检查或应用更新 | `POST /update` | 展示操作结果并刷新项目 |
| 推断游戏包名 | `POST /game-package` | 读取包名候选 |

分清两种更新入口。专项编辑页调用服务作业，展示忙碌状态和最终结果。项目更新插件的手动 HTTP 作业另有 `/update/job` 可回放记录。详见[项目更新](/developer/plugins/script-adapters/mfw/update.md)。

### 周期任务和时限

[ScriptRun.vue](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/features/script/ScriptRun.vue) 提供每日、每周、每月的可搜索多选。候选来自当前项目预览，过滤前置任务，按任务名去重并保留首个标签。两个任务可以有相同的显示名，以实际任务名区分。

假设旧配置有任务 A 和 B，新预览只有 A。用户取消 A 时，保存结果仍保留 B 一份，待项目重新提供 B 后可以再次编辑。时限弹窗也只提交显式编辑过的项目。数字 `0` 表示不限时，恢复默认则删除这个任务的单独覆盖。

弹窗打开后托管仍可能被锁定。保存处理函数会再次核对忙碌状态和可选任务，后端也要独立检查写入条件。相关回归见 [taskSettings.test.mjs](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/tests/taskSettings.test.mjs)。

## 账号页

[UserPanel.vue](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/features/queue/UserPanel.vue) 读取任务快照和项目预览。任务定义以 `task.name` 标识。队列按实例 ID 保存顺序、勾选状态、选项和运行日。相同任务可添加多次，因此同名任务的不同实例也要分别保存。

### 从一次勾选追到落盘

1. [MaaFWQueueTaskRow.vue](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/features/queue/MaaFWQueueTaskRow.vue) 显示复选框。勾选表示运行，取消表示跳过。锁定时禁用，点击复选框不会同时触发行选择。
2. 账号页根据实例 ID 修改快照。单次提交包含 `Task.TaskSnapshot` 和 `Task.SelectedPreset`，序列化时带上 `keepUnchecked: true`，保留未勾选任务。
3. 后端的 [MaaFWUserConfig.update](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/config.py) 在实际提交快照时整理受管任务、全局选项和密码字段。只改备注等普通字段时，保留原队列。
4. 新增账号、加载旧托管或项目就绪时，共用库只为空队列补默认任务。排查“手排队列被覆盖”时，先比对保存前后的快照，再确认触发了哪次配置事件。

### 添加、排序和复用

- [添加任务菜单](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/features/queue/maafwAddTaskMenu.ts) 按项目声明的分组顺序组织候选。一个任务可出现在多个组，未声明的组仍可显示。搜索可匹配显示名、任务名和入口名。
- 前置任务使用 `MXU_PRETASK`。新增前置任务时插入普通任务之前，拖动时也会检查分区。不可选或受管任务由专项规则处理。
- 读取其他账号的队列或使用模板时，目标账号保留自己的全局输入。外壳导入还要区分“密码已隐藏”和“用户主动清空”，见[外壳配置导入与问题包](/developer/plugins/script-adapters/mfw/shell-import-and-issue-report.md)。
- 通用专项按账号上下文请求项目图片。M9A、MSS 通过项目更新插件的 `/api/plugin/maafw_project_update/maafw/asset` 获取资源。图片异常时先确认项目视图和资源相对路径。

## 请求为什么会被拒绝

通用专项的 `_authorize` 核对面板提供方、页面类型和本次激活 ID。账号请求还要确认该账号属于目标托管。插件重载或页面切换后，原面板的请求可能已经失效。

| 响应 | 优先检查 |
| --- | --- |
| `403` | 提供方或页面与目标类型不匹配 |
| `404` | 托管、账号或插件入口已不存在，或访问了其他专项的配置 |
| `409` | 页面激活 ID 已过期，或托管正忙。根据响应说明重新打开页面或等待任务结束 |

面板上的禁用状态只负责交互。写入端点还要在实际操作前校验权限、目标归属与锁。弹层优先挂在当前面板的容器内，控件样式限定在本页作用域，避免污染宿主或另一个专项的页面。

## 国际化

三个专项分别维护 `zh-CN`、`en-US`、`ja-JP` 词条，通过面板的翻译接口取得文案。任务名和分组名来自项目本身。遇到缺失文案时，先分辨是插件词条未加载，还是项目没有提供对应的标签。
