# 开发 MFW 专项

通用 MFW 可以直接运行只靠 `interface.json` 描述任务、资源和控制器的项目。先在通用专项里导入项目，跑通一个账号，再判断缺失的能力应由谁提供。

| 需要解决的问题 | 建议入口 |
|---|---|
| 任务参数、资源或控制器能用项目接口表达 | 优先完善项目接口，沿用通用 MFW。 |
| 需要按账号登录、整理受管任务，或把计划表映射到项目选项 | 开发独立专项，参考 [M9A 与 MSS 的处理方式](/developer/plugins/script-adapters/mfw/flavor.md)。 |
| 多个专项都需要相同的导入、更新或执行行为 | 在[共享包](/developer/plugins/script-adapters/mfw/architecture.md)中找到负责该能力的库或服务，先验证它对现有调用方的影响。 |

_本文以 [M9A 专项草稿](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/plugin.py) 为例，宿主采用 [AUTO-MAS dev](https://github.com/AUTO-MAS-Project/AUTO-MAS/blob/188ed773a38a32e36d99a60b96b91c0dd3f7eaa9/plugins/auto_mas_core/pyproject.toml) 提供的 `auto-mas-core==5.10.0b2.dev2`。_ 示例中的插件 ID、类型键和类名来自现有实现。新专项须使用自己的名称，避免覆盖已有托管。

## 先明确包与托管类型

一个专项有三种容易混淆的名称。加载失败时先看发行包和导入名，创建托管失败时再看类型键。

| 标识 | M9A 的取值 | 使用位置 |
|---|---|---|
| Python 发行包名 | `auto-mas-m9a-adapter` | [pyproject.toml](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/pyproject.toml) 的 `project.name` 和安装依赖。 |
| 插件 ID 与包根 | `m9a_adapter` | 关键词 `auto-mas-id:m9a_adapter`、包根 `src/m9a_adapter/__init__.py`、服务注册者和私有 HTTP 前缀。 |
| 托管类型键 | `M9A` | `Plugin.script_type_key`、创建托管时的类型及面板的 `scriptType`。 |

专项以 `auto-mas-plugin` 标记，包根公开 `PLUGIN` 类。在自己的仓库中声明依赖并提供配置、任务和面板。无需往宿主追加项目专用类型分支或前端注册表。

当前三个专项都直接依赖六个共享包。`maafw_interface`、`maafw_native` 和 `maafw_adapter_kit` 可以直接导入。Agent 环境、项目更新和运行器是插件，跨插件调用要经过公开服务。依赖解析、服务启用顺序及版本范围见[总体架构](/developer/plugins/script-adapters/mfw/architecture.md)。

## 声明配置和执行入口

先沿着 [M9A 的配置模型](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/config.py) 和 [Plugin.decl](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/plugin.py#L81-L109) 理解接线。宿主读取 `ScriptAdapterPlugin` 上的 `ScriptTypeDecl`，由专项给出配置类、执行类和能力声明。

1. 账号配置继承 `UserEntry`，托管配置继承 `ScriptEntry`。用 `collection(M9AUserConfig)` 声明托管的 `users` 集合。旧配置的 `UserData` 在载荷归一化时迁入 `users`，保留 UID、顺序及账号内容。持久化类型名和字段名的变更必须有对应迁移。
2. `script_type` 和 `user_type` 引用这两个类，`expander_class` 绑定 `M9AExpander`。三个专项都声明 `TaskMode.AUTO_PROXY`。示例所用的开发修订较早。接入当前 SDK 时，按需声明 `prefetch_check`、`restore_pools` 和 [执行会话](/developer/plugins/script-adapters/capabilities.md#执行会话)所用的 `execution_session_check`。
3. 有计划表时，给出 `PlanEntry` 子类并在 `plan_type` 中声明。在账号字段上限制引用类型，确保面板的 `planType` 与计划类名相同。参见 [MSS 的计划表](/developer/plugins/script-adapters/mfw/flavor.md#mss)。

在能导入配套宿主、SDK、共享包和 M9A 专项的 Python 3.12 环境中，可先检查包根导出的实际声明。这一步不会启用插件，也不能证明上游服务已就绪。

```python
from m9a_adapter import PLUGIN
from m9a_adapter.config import M9AConfig, M9AUserConfig

assert PLUGIN.script_type_key == "M9A"
assert PLUGIN.decl.script_type is M9AConfig
assert PLUGIN.decl.user_type is M9AUserConfig
assert "maafw.owner.m9a_adapter.v1.read" in PLUGIN.provides_services
assert "maafw.project.v1.project_peek" in PLUGIN.requires
```

## 让项目服务找到托管

项目服务要知道哪一个专项有权读写当前托管。专项通过 Kit 的 [ConfigOwner 和 OwnerServiceMixin](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/owner_entry.py) 提供属主操作。

- 用 `ConfigOwner` 关联插件 ID 与本专项的托管类。按配置的确切类型认领托管。导入项目时的身份检查和建计划所需规则，可分别传给 `project_mismatch` 和 `plan_rules`。
- 在插件类中设置 `owner_entry`，并把 `owner_provides(PLUGIN_ID)` 展开到 `provides_services`。_例如，项目服务可经 `maafw.owner.m9a_adapter.v1.read` 查询一个托管。_ 专项不需要自行修改项目服务内部的注册表。
- `pre_enable` 准备配置引用。`on_enable` 绑定本实例的服务解析器和配置信号。宿主在该钩子成功后注册声明的操作。启用失败、正常停用或进程退出时，专项须断开自己的订阅并解绑服务槽。
- [项目服务](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-project-update/src/maafw_project_update/host/owners.py#L369-L412) 从公开服务目录核对操作归属。托管清单尚未加载完整、服务缺失或同一组操作来自不同注册者时，维护流程不能把暂时不可见的托管当作已删除。

## 调用已有服务

`pyproject.toml` 决定安装哪些发行包。`Plugin.requires` 声明启用时实际需要哪些服务操作。M9A 在 [services.py](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/services.py) 中组合公共清单和专项额外操作，调用时通过 `client()` 从当前解析器查找服务。

以下函数演示[托管运行前检查](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/expander.py#L44-L75)中查询项目更新状态的部分。它只适用于已启用的专项，需要传入本次托管的 UUID 字符串。

```python
from maafw_adapter_kit.services import PROJECT_PEEK, script_request
from m9a_adapter.services import client


async def is_updating(script_id: str) -> bool:
    reply = await client("project-check").call(PROJECT_PEEK, script_request(script_id))
    if reply.failed:
        raise RuntimeError(reply.message)
    return bool(reply.get("updating"))
```

查询失败时保留错误原因。确认项目正在更新时，专项可以返回 `ScriptSkip`，让这一轮显示为跳过。不要把服务不可用解释为项目空闲。

长操作通常用 `_start` 取得句柄，用 `_poll` 按游标读取事件和最终结果。需要取消时先确认该操作支持 `_stop`。`_close` 用于交回句柄，单独调用它不会让尚在运行的作业停止。具体时序见[服务契约](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/docs/service-contract-0.3.md)和[项目更新](/developer/plugins/script-adapters/mfw/update.md)。

## 保存账号和管理队列

[配置信号](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/config_signals.py)区分托管复制、删除、添加账号和项目就绪。复制托管要传递正确的来源，删除在配置提交后触发清理。只复用项目时无需复制账号。导入或重导同一路径后也可能需要补全默认队列，不能只监听路径变化。已有手动队列应保持原样。

_以 [M9AUserConfig.update](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-m9a/blob/7250306b13fae6fe225a9c1b104a07c3c271aee2/src/m9a_adapter/config.py#L195-L247) 为例，用户只改备注时，原有任务快照保持不变。_ 明确提交 `Task.TaskSnapshot` 时，先在短事务外解析接口、整理任务和处理密码，再在事务内确认账号和托管仍有效，且原快照、账号、登录方式、项目路径、导入时间、控制器和资源都未发生冲突。输入已变化时提示刷新重试，防止晚到的结果覆盖新配置。

外壳导入要返回实际保存的队列，并通过 [snapshot_privacy.py](https://github.com/AUTO-MAS-Project/AUTO-MAS-MaaFW/blob/da1f683425fb06d2d5d716de2a443ace11e20e18/packages/auto-mas-maafw-adapter-kit/src/maafw_adapter_kit/snapshot_privacy.py) 生成可公开的副本。密码和旧密文不能进入回包。页面需区分“原值已隐藏”和“用户主动清空”，详见[外壳导入与问题包](/developer/plugins/script-adapters/mfw/shell-import-and-issue-report.md)。

## 把执行交给正确的层

| 入口 | 专项负责的行为 |
|---|---|
| `expander.py` | L3 从宿主接收托管、设备和任务上下文，调用本专项管理器，保留跳过、失败与取消结果。 |
| `manager.py` | 检查项目，按宿主选定的账号顺序派发。取得账号锁后再复核配置身份与运行资格，使用 `UserExpander.report_account_admission` 上报实际准入。仅显示名单时不能把账号算作已运行。 |
| `account_run.py` | 读取生效的项目配置和任务快照，构建本轮计划，调用运行器，处理重试、周期记录和账号收尾。 |
| `rules.py`、`arrange.py` | M9A 和 MSS 在专项内实现项目判据与队列编排。新规则先用普通数据测试，再接入账号流程。 |

使用父设备的账号借用原句柄，独立选择设备的账号在本层申请，等作业和必要收尾完成后再归还。不得根据游戏 ID 重新查找隐式设备。账号失效、取消以及设备退订异常应分别测试。执行边界见[运行](/developer/plugins/script-adapters/mfw/run.md)，解释器与 worker 见[运行环境](/developer/plugins/script-adapters/mfw/runtime-env.md)。

## 交付面板并验证

在专项包内的 `ui/manifest.json` 绑定托管页、账号页及可选的计划页。_以 [MSS 面板清单](https://github.com/AUTO-MAS-Project/auto-mas-plugin-script-mss/blob/63302e896ebaedc968afcae332e721145f5e893f/src/mss_adapter/ui/manifest.json) 为例，`script` 和 `user` 使用托管类型键，`plan` 使用计划类名。_ 私有路由位于 `/api/plugin/{插件 ID}/` 下，写请求仍需校验页面身份、资源归属和锁定状态。详见[前端与交互](/developer/plugins/script-adapters/mfw/frontend.md)。

在对应专项仓库根目录，安装好前端依赖并确保测试解释器能导入配套的宿主和插件。三个草稿的前端用 Node.js 24 验证。运行以下命令可以重建面板并执行仓库测试。

```sh
cd frontend
npm run typecheck
node --test tests/taskSettings.test.mjs
npm run build
cd ..
python -m pytest -q tests
```

验收时还要覆盖以下场景。

- 用一个已存在的托管验证升级后账号顺序、默认队列和手动编辑项。带计划表的账号应继续引用原计划。
- 在账号排队时删除、替换或停用其中一个账号。确认后续账号仍能运行，全部失效时不会触发队列完成后的电源操作。测试中模拟电源请求。
- 模拟挂载失败和重载。检查属主服务、复制信号与项目预约没有残留。真实客户端上的登录、设备和页面交互需要单独验证。
