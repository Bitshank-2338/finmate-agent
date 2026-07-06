# CAPSTONE_CHECKLIST.md — FinMate

**Deadline: Jul 7, 2026, 12:29 PM IST** (drafts are not judged — click Submit). Requirements verified from the live competition page via Chrome.

| Requirement | Evidence | Verification method | Status | Remaining action |
|---|---|---|---|---|
| Kaggle Writeup ≤2,500 words, title+subtitle, track selected | SUBMISSION.md (~1,500 words, Concierge Agents) | Word-count + content review | ✅ Ready | User pastes into Kaggle form |
| Cover image in Media Gallery (mandatory) | DEMO.md media checklist | — | ⬜ Blocked (user asset) | User captures + attaches |
| Video ≤5 min on YouTube, attached | DEMO.md full script w/ narration | Script timed ≈5:00 | ⬜ Blocked (user asset) | User records + uploads |
| Public project link | README setup + DEPLOYMENT.md; branch `capstone/finmate-agent` | Clean-clone instructions reviewed | ⬜ Blocked (user account) | User pushes repo public |
| ≥3 course concepts | MCP server, Security, Deployability (+agent system) | See concept rows below | ✅ | — |
| — MCP Server (code) | `mcp/server.ts`, `mcp/smoke-test.ts` | `npm run mcp:test` → 4/4 PASS (in verify pipeline) | ✅ Verified | — |
| — Security features (code+video) | Server-side key, env hygiene, validation, allow-listed tools, bounded rounds, privacy, financial safety | Grep for secrets (clean), evals #8–#12, UI disclaimer seen in browser | ✅ Verified | Show in video |
| — Deployability (video+docs) | Dockerfile, .dockerignore, DEPLOYMENT.md, `/api/health`, PORT support | Prod bundle served + health probe verified; Docker daemon unavailable → image build not run | ✅ Verified (except image build) | User: `docker build` once; show in video |
| No API keys/passwords in code | .gitignore, .env.example, history grep | `grep -r` over tree + all commits → clean | ✅ Verified | Keep it that way |
| Code comments (implementation/design/behavior) | agent/*, mcp/*, server.ts, Dockerfile | Review | ✅ | — |
| Real Gemini mode verified | Manual checklist in MANUAL_SUBMISSION_STEPS.md §1 | **BLOCKED: no GEMINI_API_KEY in build environment** | ⬜ Blocked | User runs checklist with own key |
| Fallback mode visibly distinguished | `/api/agent-mode`, chat-panel banner, per-response flip | Browser automation: banner text confirmed | ✅ Verified | — |
| 3 workflows E2E in UI | Workflows A/B/C | Browser automation (INR) + evals #3/#4/#6 | ✅ Verified | Re-check in Gemini mode |
| Deterministic calculations tested | agent/tools.test.ts | `npm test` → 32/32 PASS | ✅ Verified | — |
| INR used consistently | agent/currency.ts + repo-wide sweep | Formatter tests; browser sweep found 0 stray $ amounts (investments module labeled USD by design) | ✅ Verified | — |
| Memory works + explainable + clearable | rememberUserProfile → localStorage → 🧠 chip + ✕ | Eval #13 + browser check of chip/clear button | ✅ Verified | — |
| Financial-safety controls | Disclaimer, refusals, capped return assumptions, honest verdicts, neutral language | Evals #5, #9, #11, #12, #15; UI check | ✅ Verified | — |
| MCP smoke tests pass | mcp/smoke-test.ts | 4/4 PASS | ✅ Verified | — |
| ≥10 evaluation cases pass | eval/run-evals.ts | 17/17 PASS → EVALUATION_RESULTS.md | ✅ Verified | — |
| Production build passes | vite + esbuild | `npm run build` PASS (chunk-size warning only) | ✅ Verified | — |
| README complete (Phase-16 items) | README.md | Content review vs 29-item list | ✅ | — |
| DEMO.md 5-min script | DEMO.md | Timed structure + narration | ✅ | — |
| CONTRIBUTORS.md accurate | CONTRIBUTORS.md | Review; name-confirmation placeholders marked | ✅ (2 marked placeholders) | Users confirm display names |
| Manual steps documented | MANUAL_SUBMISSION_STEPS.md | Review | ✅ | User executes |
| Counts/claims match reality | 32 tests / 17 evals / 4 MCP checks everywhere | Reproduced this session; docs synced | ✅ Verified | — |
| Single verify pipeline, non-zero exit on failure | `npm run verify` (&&-chained) | Full run green | ✅ Verified | — |

## Intentionally NOT claimed (honesty)

Google ADK · Antigravity · Agents CLI · Cloud Run deployment (documented, not performed) · bank-grade security · real users · verified live Gemini behaviour (blocked on key).
