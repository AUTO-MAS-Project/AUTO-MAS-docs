# 开发插件界面

普通配置项、选项列表和操作按钮可以直接使用[配置框架](/developer/core/config.md)提供的界面。需要组合多个字段、展示运行结果或提供专用操作流程时，可以为插件编写自定义面板。

_本页以[工具插件](/developer/plugins/tool-plugins/index.md)中的便签为例，使用宿主提供的 Vue 实现一个只读面板。_

## 声明界面清单

在导入包内新建 `ui/` 目录，放入 `manifest.json` 和 `note.js`。宿主读取清单，将页面绑定到工具箱。

```json
{
  "manifestVersion": 1,
  "pages": {
    "note": {
      "web": { "entry": "note.js", "panelApi": 2 }
    }
  },
  "bindings": [{ "surface": "tools", "page": "note" }]
}
```

- `pages`：以页面 ID 为键。Web 入口使用相对于 `ui/` 的 `.js` 文件，`panelApi` 填写 `2`。需要样式时，在 `web` 中加入 `"styles": ["note.css"]`，并打包对应文件。
- `bindings`：将入口位置与页面 ID 关联。工具插件可以绑定 `tools`，游戏插件可以绑定 `game`。托管适配的 `script`、`setup` 和 `user` 还要填写与插件一致的 `scriptType`，计划表的 `plan` 要填写 `planType`。
- `settings`：插件设置页。需要额外子页时，登记 `extra` 并通过 `panel.openPage()` 打开。

## 取得面板上下文

以下内容保存到 `note.js`。宿主加载入口后将面板上下文作为 `panel` 属性传给组件。

```js
globalThis.__AUTO_MAS_PLUGIN_MODULE__ = (() => {
  const { defineComponent, h } = globalThis.__AUTO_MAS_HOST__.vue
  return defineComponent({
    name: 'NotePanel',
    props: { panel: { type: Object, required: true } },
    setup(props) {
      return () => h('p', props.panel.values.value?.note?.text || '尚未填写便签')
    },
  })
})()
```

`panel.values`、`panel.locked` 和 `panel.busy` 是响应式对象。在渲染或计算属性中读取它们，配置重新加载时即可显示最新值。需要让用户继续编辑便签时，在面板中添加输入控件并提交修改。

## 读取与修改配置

宿主提供的 `@auto-mas/ui` 组件用于输入、选择和展示，`@auto-mas/blocks` 提供与面板上下文结合的配置区块。使用自定义控件时，将一次修改涉及的字段交给同一个保存入口。以下函数可以在组件内调用。

```js
async function saveNote(panel, text) {
  if (panel.locked.value || panel.busy.value) return false
  const result = await panel.saveConfig(
    [{ group: 'note', field: 'text', value: text }],
    'commit',
  )
  return result.ok
}
```

`draft` 用于暂存，`commit` 用于提交。保存失败时保留用户输入，根据 `result.message` 和 `panel.fieldErrors.value` 显示原因。使用宿主已有的保存队列，避免为同一个字段并行提交多次修改。

## 调用插件接口

配置触发器可以通过 `panel.runAction(group, field)` 执行。需要调用插件自行声明的[网关路由](/developer/plugins/fundamentals/service.md#网关路由)时，使用 `panel.request(method, path, body)`。_例如，已声明 `POST /import` 的插件可以在导入前先提交编辑中的配置。_

```js
async function importSettings(panel) {
  if (panel.checkpoint && !(await panel.checkpoint())) return
  return panel.request('POST', '/import')
}
```

如果页面提供离开前检查，可以通过 `panel.registerBeforeLeave` 注册。保存或检查失败时返回 `false`，使用户留在当前页处理错误。

## 接收面板事件

插件通过 [`self.ws_relay.emit()`](/developer/plugins/fundamentals/host-capabilities.md#向界面发送消息) 发送业务事件。以下代码放在组件的 `setup()` 中，接收本次启用实例发送的导入结果。

```js
const { ref, onUnmounted } = globalThis.__AUTO_MAS_HOST__.vue
const count = ref(0)
const unsubscribe = props.panel.onEvent('imported', payload => {
  count.value = payload.count
})
onUnmounted(unsubscribe)
```

界面事件适合展示进度和结果。需要在重新打开页面后保留的数据应保存到配置中。

## 构建与调试

_上述单文件示例可以直接随插件加载。_ 需要使用 Vue 单文件组件时，在插件项目中建立前端工程，将组件编译成清单指定的 JavaScript 和 CSS，复用宿主提供的 Vue 和组件，样式范围限定在本插件内。可参考 [MFW 插件的前端与交互](/developer/plugins/script-adapters/mfw/frontend.md)。

使用 Setuptools 时，在 `pyproject.toml` 中声明包内资源。

```toml
[tool.setuptools.package-data]
hello_demo = ["ui/manifest.json", "ui/*.js", "ui/*.css"]
```

先重载源码插件，检查入口和控制台错误。再打开实际 wheel 核对清单、文件名及大小写，移开同 ID 源码，验证发行包中的页面可以打开。
