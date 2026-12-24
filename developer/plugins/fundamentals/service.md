# 声明插件能力

插件在包入口导出的插件类上声明能力。插件间调用使用服务声明，前端请求使用 HTTP 接口声明。宿主在插件的 `on_enable()` 成功后登记这些能力，停用时撤销登记。

## 服务声明

插件通过 `provides_services` 将服务名映射到插件实例的方法。宿主登记该方法，调用方可按服务名取得它。见[调用其他插件的服务](/developer/plugins/fundamentals/host-capabilities.md#调用其他插件的服务)。

```python
from auto_mas_core import BasePlugin


class <插件类>(BasePlugin):
    provides_services = {"<服务名>": "<插件方法名>"}

    async def <插件方法名>(self, <服务参数>):
        return <服务结果>
```

### 服务类型契约

_例如，以下插件提供一个根据名称生成问候语的服务。_ 服务名中带有版本，调用方按完整名称取得方法。

```python
from auto_mas_core import BasePlugin


class PLUGIN(BasePlugin):
    provides_services = {"demo.greeter.v1.hello": "hello"}

    def hello(self, name: str) -> str:
        return f"你好，{name}！"
```

在主仓根目录运行以下命令。将 `../demo-greeter` 换成提供方的项目目录。

```powershell
uv run --locked python scripts/plugin_contracts.py generate ../demo-greeter
uv run --locked python scripts/plugin_contracts.py check ../demo-greeter
```

生成器静态读取类体中的 `provides_services` 和方法签名。`api.pyi` 提供服务的调用类型，`services.json` 记录服务名、方法及签名，`py.typed` 表明包提供类型信息。发布时将这些文件包含在 wheel 中。修改服务后重新生成，在 CI 中使用 `check` 检查生成结果是否仍与实现一致。

调用方在类型检查期间引用服务协议，运行时通过宿主提供的注册表[取得服务](/developer/plugins/fundamentals/host-capabilities.md#调用其他插件的服务)。

## 接口声明

### FastAPI 路由

将 `APIRouter` 赋给插件类的 `api_router`。宿主挂载路由，接口定义随路由进入 OpenAPI。需要生成前端 API 时，先启用插件，再按[生成前端 API](/developer/core/api.md#生成前端-api)的步骤操作。

```python
from auto_mas_core import BasePlugin
from fastapi import APIRouter

router = APIRouter(prefix="/api/plugin/<插件 ID>")


@router.get("/<相对路径>")
async def <接口函数>(<请求参数>) -> <返回类型>:
    return <响应数据>


class <插件类>(BasePlugin):
    api_router = router
```

### 网关路由

使用 `@plugin_route` 标记插件实例的公开方法。宿主按插件 ID、相对路径和 HTTP 方法分发请求。网关路由由调用方按约定的 URL 请求。

```python
from auto_mas_core import BasePlugin, plugin_route
from fastapi import Request


class <插件类>(BasePlugin):
    @plugin_route("/<相对路径>", methods=["<HTTP 方法>"])
    async def <处理方法>(self, request: Request) -> dict:
        return <响应数据>
```

- `<相对路径>`：插件网关下的路径，完整地址为 `/api/plugin/<插件 ID>/<相对路径>`。
- `<HTTP 方法>`：该路由处理的请求方法。省略 `methods` 时使用 `GET`。
