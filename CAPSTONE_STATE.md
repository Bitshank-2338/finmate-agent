# CAPSTONE_STATE.md — FinMate Agent Build Loop

_Last updated: 2026-07-06 (Loop 2 complete — requirements re-verified from the LIVE Kaggle page via Chrome)_

## Current status

**COMPLETE (deadline-safe).** Live competition page read directly (user's Chrome): deadline **Jul 7, 2026, 12:29 PM IST**; writeup ≤2,500 words + track + cover image + YouTube video ≤5 min + public project link; **≥3 course concepts required** (Agent/ADK, MCP Server, Antigravity, Security, Deployability, Agent skills).

**Rubric-gap fixes shipped in Loop 2:**
- **MCP Server (concept #1, code):** `mcp/server.ts` — all 8 tools over MCP stdio; `mcp/smoke-test.ts` (real MCP client, 4 checks) wired into `npm run verify`. VERIFIED 4/4.
- **Deployability (concept #2, video+code):** multi-stage `Dockerfile`, `.dockerignore`, `DEPLOYMENT.md` (Cloud Run + secret injection). Container command path verified (`node dist/server.cjs` on custom PORT → SPA 200 + grounded agent API); image build itself needs Docker daemon (user machine).
- **Security (concept #3, code+video):** already built; now explicitly mapped in README/SUBMISSION and staged in the video script.
- SUBMISSION.md rewritten to the actual rubric: track **Concierge Agents**, ~1,400 words, concept table, Pitch/Implementation structure, asset checklist with real deadline.
- DEMO.md rewritten as a 5-minute rubric-matched video script (problem → why agents → architecture → demo → build, with MCP/security/deploy on screen).

## Final verification evidence (all run from `remix_-personal-finance-manager/`)

| Command | Result |
|---|---|
| `npm install` | OK |
| `npm run lint` (tsc --noEmit) | PASS, 0 errors |
| `npm test` | 28/28 unit tests PASS |
| `npm run eval` | 14/14 scenarios PASS → writes EVALUATION_RESULTS.md |
| `npm run build` | PASS (Vite + esbuild; >500 kB chunk warning only — cosmetic, documented) |
| `npm run verify` | Full pipeline green (lint → test → eval → build) |
| Dev server E2E (curl) | Workflows A/B/B2/C correct via /api/financial-advice/chat |
| Browser UI E2E (preview automation) | AI Bot tab → Workflow A & B through real chat UI: grounded replies, tool traces, memory chip 🧠, disclaimer visible |

## What was built (on top of gudiatinku1982-debug's base app)

1. **`agent/tools.ts`** — 8 deterministic tools (validated inputs, structured ToolResult, malformed-data filtering). Shared by Gemini loop, local agent, tests, evals.
2. **`agent/local-agent.ts`** — deterministic intent router: full demo works with NO API key; safety intercepts (fabrication, guaranteed returns); honest labeling.
3. **`server.ts` rewrite of /chat** — bounded multi-turn Gemini function-calling loop (max 4 rounds, proper functionResponse turns), 8 tool declarations, safety system-prompt rules, memory injection, fallback chain: Gemini → local agent → keyword advisor. PORT env-configurable.
4. **Memory** — `rememberUserProfile` tool → `memoryUpdates` in response → localStorage `pfm_user_profile` → sent back with every request → 🧠 chip in UI.
5. **UI (AIBot.tsx, App.tsx, DashboardStats.tsx)** — workflow prompts, tool-trace error status + agent-mode label, memory chip, always-visible disclaimer, honest branding (FinMate Agent; removed "SECURED" overclaims).
6. **Tests/evals** — `agent/tools.test.ts` (28), `eval/run-evals.ts` (14 scenarios incl. adversarial), `npm run verify`.
7. **Security** — `.gitignore`, `.env.example`; history audited (no keys ever committed).
8. **Docs** — README.md, SUBMISSION.md, ARCHITECTURE.md (mermaid), DEMO.md, CONTRIBUTORS.md, DECISIONS.md, this file.

## Architecture summary

Browser (React 19 SPA, all data in localStorage) → Express `/api/financial-advice/chat` (stateless; context in request) → Gemini 3.5 Flash function calling OR local deterministic router → `agent/tools.ts`. Response: reply + skillsExecuted + memoryUpdates + agentMode. See ARCHITECTURE.md.

## Known blockers — none blocking

- Kaggle page is JS-rendered → rubric not fetchable here. Mitigated: requirements sourced from Kaggle rules boilerplate + Google blog + prior capstone structure, labeled VERIFIED vs ASSUMED in CAPSTONE_CHECKLIST.md. **User must re-check live page.**
- No GEMINI_API_KEY in this environment → Gemini-mode phrasing untested live. Mitigated: identical tool registry fully tested; local mode demo-complete; honest labeling everywhere.

## Key decisions

See DECISIONS.md (D1–D7): build on existing app, deterministic shared tool module, bounded multi-turn loop, localStorage memory, USD kept, honest requirement sourcing, honest branding.

## Files changed/created this loop

- New: `agent/tools.ts`, `agent/local-agent.ts`, `agent/tools.test.ts`, `eval/run-evals.ts`, `.gitignore`, `.env.example`, `.claude/launch.json`, root `README.md` content, `SUBMISSION.md`, `ARCHITECTURE.md`, `DEMO.md`, `CONTRIBUTORS.md`, `DECISIONS.md`, `CAPSTONE_*.md`, `EVALUATION_RESULTS.md`
- Modified: `server.ts` (imports, chat endpoint, PORT), `src/components/AIBot.tsx`, `src/App.tsx`, `src/components/DashboardStats.tsx` (one badge string), `package.json` (test/eval/verify scripts), app `README.md`

## Next recommended action (user)

1. Push branch to GitHub → final URL into SUBMISSION.md.
2. Re-check live Kaggle rubric → adapt SUBMISSION.md fields.
3. Record 3-min video per DEMO.md.
4. Submit writeup.
