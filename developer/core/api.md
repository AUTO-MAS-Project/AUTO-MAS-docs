# 前端开发

## 生成前端 API

新增 FastAPI 接口或修改请求、响应模型后，需要重新生成前端的 TypeScript 类型和请求客户端。

先确保后端开发环境已就绪（无需启动后端服务），然后在仓库根目录执行以下命令。

```sh
cd frontend
vp run openapi
```

生成命令通过 `uv run --no-sync python scripts/export_openapi.py` 直接从当前检出的宿主源码离线导出 OpenAPI 并更新 `frontend/src/api/`，无需启动后端服务。接口契约以 FastAPI 的声明为准，生成文件统一通过该命令更新。

如果生成结果中缺少预期的接口或字段，先检查后端源码中的路由与模型声明；插件私有接口和动态路由不在离线宿主契约里，需要时可在运行中的后端访问 `http://127.0.0.1:36164/openapi.json` 核对。
