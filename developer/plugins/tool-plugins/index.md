# 工具插件

工具插件在工具箱中提供独立的配置页面。每个工具类型对应一份工具配置。只需要设置项和操作按钮时，可以直接使用配置框架生成的表单。

## 声明工具类型

先按[开发与调试](/developer/plugins/fundamentals/develop.md)建立源码项目。_以下示例在工具箱中提供一份便签配置，在包入口 `src/hello_demo/__init__.py` 中填写以下内容。_

```python
from pydantic import Field

from auto_mas_core import ConfigGroup, virtual_field
from auto_mas_core.adapters.tool import TagItem, ToolDecl, ToolEntry, ToolPlugin


class NoteSettings(ConfigGroup):
    text: str = Field(default="", description="便签内容")


class NoteEntry(ToolEntry):
    note: NoteSettings = Field(default_factory=NoteSettings)

    @virtual_field("ui.tag")
    def compute_tag(self) -> TagItem | None:
        if self.note.text:
            return TagItem(text="已填写", color="green")
        return None


class PLUGIN(ToolPlugin):
    tool_type_key = "hello_note"
    decl = ToolDecl(tool_class=NoteEntry)
```

- `tool_type_key`：工具类型键，使用稳定、非空且首尾不带空格的字符串。
- `tool_class`：继承 `ToolEntry` 的工具配置类。只使用自定义面板且没有额外配置字段时，可以直接传入 `ToolEntry`。
- `note.text`：_示例中由用户编辑的普通配置字段。_ 添加更多配置组或操作按钮的方法见[配置框架](/developer/core/config.md)。
- `ui.tag`：工具的展示标签。返回 `None` 时不显示标签。读取标签时只根据已有状态计算，不在其中启动任务。

## 工具配置与插件设置

工具页编辑 `ToolDecl` 指定的配置。插件中心的插件设置由 `config_class` 另行声明，通过 `self.config` 读取。两处使用不同的配置实例。

启用时宿主登记工具类型和配置。工具需要启动后台任务时，使用[插件任务组](/developer/plugins/fundamentals/host-capabilities.md#提交后台任务)，在停用、失败和进程退出时释放自行创建的资源。

## 调试工具

1. **启用插件**。启动后端，在插件中心确认插件来源为本地源码并启用。
2. **编辑工具配置**。打开工具箱中的工具页，填写便签内容并保存。重新打开页面，检查内容和标签。
3. **检查持久化**。正常退出并重新启动宿主，确认配置仍可读取。清空内容并保存后，检查标签是否消失。

需要自定义界面时，在 `ui/manifest.json` 中将页面绑定到 `tools`。[面板示例](/developer/plugins/fundamentals/frontend.md#声明界面清单)沿用这份便签配置。
