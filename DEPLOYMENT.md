# DEPLOYMENT.md — FinMate Agent

FinMate ships as a single container: Express serves both the built SPA and the agent API. It runs fully without a Gemini key (deterministic local-agent mode), so a public demo needs **zero secrets**.

## Local production run (no Docker)

```bash
cd remix_-personal-finance-manager
npm ci && npm run build
npm start                      # serves dist/ + API on http://localhost:3000
```

## Docker

```bash
cd remix_-personal-finance-manager
docker build -t finmate-agent .
docker run -p 3000:3000 finmate-agent                          # local-agent demo mode
docker run -p 3000:3000 -e GEMINI_API_KEY=$KEY finmate-agent   # Gemini mode
```

## Google Cloud Run (recommended public deployment)

```bash
cd remix_-personal-finance-manager
gcloud run deploy finmate-agent --source . --region us-central1 --allow-unauthenticated
# Optional Gemini mode — inject the key as a secret, never bake it into the image:
gcloud run services update finmate-agent \
  --update-secrets=GEMINI_API_KEY=finmate-gemini-key:latest
```

Cloud Run sets `PORT` automatically; `server.ts` respects it. The container is stateless — all user financial data stays in each visitor's browser localStorage, which also makes horizontal scaling trivial.

> Verification note (honest): the container's exact command sequence (`npm ci` → `npm run build` → `node dist/server.cjs` with `PORT` env) is verified working — SPA served and agent API returning grounded results. The Docker image itself was not built in the development environment (daemon not running there); run `docker build` once locally to confirm before relying on it live.

## Security notes for deployment

- `GEMINI_API_KEY` is server-side only (env var / secret manager); it is never sent to or readable by the browser.
- No `.env` files are baked into the image (`.dockerignore`) and none are committed (`.gitignore`).
- The app degrades gracefully: if the key is absent or Gemini is down, the deterministic local agent serves the same workflows with an honest UI label.

## MCP server deployment note

The MCP server (`npm run mcp`) uses stdio transport and is meant to be launched by an MCP client (Gemini CLI, Claude Desktop, Antigravity) on the user's machine — it is not a network service and needs no hosting. Example client config:

```json
{
  "mcpServers": {
    "finmate-tools": {
      "command": "npx",
      "args": ["-y", "tsx", "mcp/server.ts"],
      "cwd": "<repo>/remix_-personal-finance-manager",
      "env": { "FINMATE_DATA_FILE": "mcp/demo-data.json" }
    }
  }
}
```
