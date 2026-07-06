# CAPSTONE_CHECKLIST.md — FinMate Agent

## Kaggle requirements — VERIFIED from the live competition page (read via Chrome, 2026-07-06)

**Deadline: Jul 7, 2026, 12:29 PM IST (= Jul 6, 11:59 PM PT). Drafts are NOT judged — must click Submit.**

| Requirement (verified) | Evidence in repo | Status |
|---|---|---|
| Kaggle Writeup: title, subtitle, ≤2,500 words, **track selected** | SUBMISSION.md (paste-ready, ~1,400 words, track: **Concierge Agents**) | ✅ ready — user pastes |
| Media Gallery: **cover image required** | DEMO.md screenshot checklist | ⚠️ user captures & attaches |
| **Video ≤5 min, published to YouTube**, attached | DEMO.md 5-min rubric-matched script | ⚠️ user records & attaches |
| **Public project link** (live demo OR public repo w/ setup instructions) | README.md setup + DEPLOYMENT.md; repo must be pushed public | ⚠️ user pushes branch |
| **≥3 course concepts** demonstrated | See concept table below | ✅ 3–4 covered |
| Code comments on implementation/design/behavior | agent/*, mcp/*, server.ts, Dockerfile all commented | ✅ |
| 🚨 No API keys/passwords in code | .gitignore, .env.example, tree+history grepped clean | ✅ |
| Rubric: Pitch 30 pts (concept/video/writeup), Implementation 70 pts (tech 50 / docs 20) | SUBMISSION.md + README structured to match | ✅ |

## Course-concept coverage (rubric requires ≥3)

| Concept | Where rubric wants it | Our evidence | Status |
|---|---|---|---|
| **MCP Server** | Code | `mcp/server.ts` (8 tools over stdio) + `mcp/smoke-test.ts` real-client test, wired into `npm run verify` | ✅ |
| **Security features** | Code or Video | Server-side-only key, env hygiene, input validation everywhere, local-first data, financial guardrails; shown in video script | ✅ |
| **Deployability** | Video | `Dockerfile` (multi-stage) + `DEPLOYMENT.md` (Cloud Run, secrets, stateless); shown in video script | ✅ |
| Agent system (ADK named in rubric) | Code | Multi-turn function-calling loop, memory, observability — genuine agent system, but **not built with Google ADK**; claimed only as supporting evidence, honestly | ➕ bonus |
| Antigravity | Video | Not used — **do not claim**. Optional: user may record one small change made in Antigravity to add it honestly | ⬜ optional |
| Agent skills (Agents CLI) | Code or Video | Not implemented | ⬜ skipped |

## Build criteria (from the autonomous-loop prompt) — all verified

- [x] Repo audited · app installs/starts · production build passes · no keys committed
- [x] 3 agent workflows E2E (API + real browser UI + evals) · real tool outputs · deterministic tested math
- [x] Missing/invalid data handled · safety visible & functional · 14/14 eval scenarios · verify pipeline green
- [x] README · SUBMISSION · ARCHITECTURE · DEMO · DEPLOYMENT · CONTRIBUTORS (attribution preserved) · limitations documented
- [x] MCP server + smoke test (added after live-page verification)

## User's remaining manual steps (in order, ~deadline is tomorrow midday IST)

1. **Push the repo public** (branch `capstone/finmate-agent`, or merge to main) → paste final URL into SUBMISSION.md links.
2. **Capture screenshots** per DEMO.md media checklist (cover image is required to submit).
3. **Record the ≤5-min video** per DEMO.md, upload to YouTube.
4. On Kaggle: **New Writeup** → paste SUBMISSION.md body → select track **Concierge Agents** → attach cover image, video, project link → **Submit** (not just save) before **Jul 7, 12:29 PM IST**.
5. Optional: deploy to Cloud Run (DEPLOYMENT.md) for a live demo link; optional Antigravity segment for a 4th concept.
