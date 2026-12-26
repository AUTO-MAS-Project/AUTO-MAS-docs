# 外壳配置导入与问题包

外壳是用户平时用来运行项目的程序，_例如 MFAAvalonia 或 MXU。_ 导入外壳配置时，专项只读来源文件，把选中的内容转换成 MAS 的账号与任务快照。问题包走另一条路径，由宿主按插件声明筛选附件、脱敏后导出。

## 外壳配置导入

先区分三种操作。

| 用户操作 | 读取什么 | 写到哪里 |
| --- | --- | --- |
| 选择项目目录 | 项目接口、资源和项目文件 | 托管的项目视图和来源记录，见[导入与载荷视图](/developer/plugins/script-adapters/mfw/import-and-payload.md) |
| 从外壳创建账号 | 来源目录里的多个配置实例 | 每个选中的实例各建一个账号 |
| 导入到现有账号 | 选中的一份外壳配置 | 当前账号的任务快照，托管和账号 UID 不变 |

### 读取与转换

在通用专项中，[shell_instances.py](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/shell_instances.py) 读取外壳文件并转换选项，[shell_api.py](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/shell_api.py) 负责查找托管、组织导入和写回。遇到损坏或不认识的配置，先查相应实例的跳过原因。

| 外壳 | 目录中的入口 | 转换时注意 |
| --- | --- | --- |
| MFAAvalonia | `config/instances/*.json`、`appsettings.json` | 将 case 下标还原为名字，识别勾选项和嵌套选项 |
| MXU | `config/mxu-<项目名>.json` | 区分实例任务和共享的 `globalOptionValues`，处理前置任务及输入字段 |
| MFW-PyQt6 | `config/multi_config.json`、`config/configs/*.json` | 按已知的配置形状读取，无法确认的选项不猜值 |

任务选项要与当前项目声明匹配。布尔开关转换为相应的 Yes / No 选项，子选项按接口约定展开。项目热键属于托管配置。外壳的控制器和资源选择不能直接覆盖目标账号的设备绑定。

### 面板写回

通用专项的[面板路由](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/panel_api.py)以 `/editor/script/{script_id}` 或 `/editor/user/{script_id}/{user_id}` 为基址。托管页通过 `POST /shell` 列出实例，再用 `POST /shell/import` 批量创建账号。账号页通过 `POST /shell/apply` 把选中实例应用到当前账号。路径都相对于该页的基址。

写回成功后，后端从**已提交的账号配置**重新取快照。前端使用回包更新当前队列，保留页面上其他尚未提交的编辑。排查“导入成功但再保存丢失密码”时要同时看以下三个位置。

1. [snapshot_privacy.py](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/snapshot_privacy.py) 复制公开快照，把口令和残留密文替换为空串。`maskedGlobalInputs` 仅列出被隐藏且原值非空的全局字段名。
2. [ShellQueueImportSection.vue](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/features/queue/ShellQueueImportSection.vue) 把快照和标记一起交给账号页。不能仅凭一个空字符串判断用户是否清空了密码。
3. [restoreMaaFWShellGlobalInputs](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/frontend/src/features/queue/maafwGlobalOptions.ts) 只为已标记且响应值仍为空的字段保留本账号先前的值。未标记的空值保持为空，新的非空值也不会被覆盖。

从其他账号复制队列和应用模板时，目标账号不能继承来源账号的口令。检查写回和面板锁定规则见[前端与交互](/developer/plugins/script-adapters/mfw/frontend.md)。

## 问题包

专项通过包内的 [issue-report.json](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-maafw/blob/75cfc8f32cbe2f28440e911b19277c470685bbc8/src/maafw_adapter/issue-report.json) 声明配置类型、归档前缀和框架收集范围。宿主的 [maafwIssueReportService.ts](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/frontend/electron/services/maafwIssueReportService.ts) 负责归档，具体运行环境的探测见 [maafwProjectRuntimeProbe.ts](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/frontend/electron/services/maafwProjectRuntimeProbe.ts)。

- **范围**。按托管认领最近 5 次运行及最近 3 次失败运行，重叠记录只收一次。历史目录可能有同名账号，因此还需核对 worker 日志头部的视图路径。
- **日志**。项目 `debug/` 顶层的 `maafw.log` 可能含未处理的输入值。带密码字段的项目要检查 worker 日志首行的打码标记，不能因为文件名相同就把其他运行的日志混入。
- **配置**。任务快照可能是 JSON 字符串。解析后再处理 `globalOptions` 和 `taskOptions`，同时过滤用户目录等环境路径。
- **体积**。超限的文本可能只保留尾部。核对导出清单了解实际收录内容和截断情况。

## 限制

任务显示名、截图以及第三方 Agent 自行写出的日志仍可能包含个人信息。分享问题包前请检查实际文件。不要把未验证的外壳格式当成已支持格式，也不要把调试日志原样贴到公开 issue。
