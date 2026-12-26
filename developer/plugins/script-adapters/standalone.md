# 独立脚本插件

独立脚本插件将托管配置、账号配置和任务实现放在插件自己的项目中。_以新增一种托管类型为例，可以按以下顺序接入。_

1. **建立项目**。按[开发与调试](/developer/plugins/fundamentals/develop.md)声明插件身份和 SDK 依赖，在包入口导出 `PLUGIN`。
2. **登记托管类型**。继承 `ScriptAdapterPlugin`，声明稳定的 `script_type_key`，在 [`ScriptTypeDecl`](/developer/plugins/script-adapters/index.md#声明托管类型) 中填写托管、账号和任务类型。
3. **执行任务**。按[实现托管任务](/developer/plugins/script-adapters/implementation.md)展开账号，将本次设备句柄交给对应的账号执行任务。根据实际支持的运行方式声明执行模式。
4. **补充专项能力**。需要资源预下载、配置恢复或在非主会话中执行时，见[扩展托管能力](/developer/plugins/script-adapters/capabilities.md)。
5. **验证发行包**。移开同 ID 的本地源码，检查打包后的资源和依赖。将已有专项迁到独立插件时，还应使用旧配置副本核对托管、账号和游戏绑定。

接入 MaaFramework 项目时，可先查阅 [MFW 插件架构](/developer/plugins/script-adapters/mfw/index.md)，判断现有适配是否已经满足需要。
