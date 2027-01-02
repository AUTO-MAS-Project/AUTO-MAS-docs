# Frontend Development

## Generate the Frontend API Client

When you add a FastAPI endpoint or change its request or response models, regenerate the frontend TypeScript types and request client.

Make sure the backend dev environment is ready (no need to start the backend server), then run the following commands from the repository root.

```sh
cd frontend
vp run openapi
```

The command runs `uv run --no-sync python scripts/export_openapi.py` to export the host OpenAPI schema offline from your current checkout and update `frontend/src/api/`—no running backend required. FastAPI declarations define the contract. Use this command to update the generated files.

If an expected route or field is missing from the generated client, check the route and model declarations in the backend source. Plugin-private endpoints and dynamic routers are excluded from the offline host contract; inspect `http://127.0.0.1:36164/openapi.json` on a running backend when needed.
