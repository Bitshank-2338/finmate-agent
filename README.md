# FinMate Agent 🪙

**A Gemini-powered personal-finance coach for students and young earners — built for the Kaggle "AI Agents: Intensive Vibe Coding" Capstone Project.**

FinMate turns a local-first personal-finance dashboard into a genuine tool-using agent: it interprets your financial question, selects and executes deterministic financial tools against your *real* transaction ledger, shows you exactly which tools it ran, and answers with numbers that are computed — never hallucinated.

> ⚖️ FinMate provides **educational financial guidance only** — not professional financial, investment, or tax advice.

---

## The problem

Students and young earners rarely get useful financial guidance. Generic chatbots confidently invent numbers; dashboards show charts but can't answer *"Can I actually save $2,000 by November?"* FinMate closes that gap: every answer is grounded in the user's own logged transactions and computed by tested, deterministic code.

## Why an agent (and not just a chatbot)?

A single LLM reply can't reliably do arithmetic over a ledger, judge goal feasibility, or build a budget. FinMate's agent loop can:

1. **Interpret the goal** — "analyse my spending", "is this goal realistic?", "build me a weekly budget".
2. **Select tools** — Gemini function-calling picks from 8 deterministic financial tools.
3. **Execute multi-step plans** — a bounded loop lets the model chain tools across up to 4 rounds (e.g. inspect spending → judge feasibility → build plan).
4. **Observe & synthesize** — the final answer is composed from actual tool outputs; if a tool fails, the agent says so.
5. **Remember** — durable facts (income, savings goal, priorities) persist via a `rememberUserProfile` tool and are recalled in later chats.
6. **Stay transparent** — the UI shows a terminal-style trace of every tool invocation, its arguments, and its result.

## Demo workflows (all verified end-to-end)

| Workflow | Ask FinMate | What happens |
|---|---|---|
| **A. Spending analysis** | *"Analyse my spending and tell me my largest avoidable expense."* | `detectRiskySpending` + `summarizeFinancialHealth` → largest avoidable category with ledger evidence and one realistic action |
| **B. Goal feasibility** | *"I want to save $2,000 in 4 months — is that realistic?"* | `calculateGoalFeasibility` → required $/month vs. actual surplus → honest feasible / difficult / unrealistic verdict (+ adjusted timeline), goal saved to memory |
| **C. Weekly budget** | *"Create a weekly budget plan and a 7-day savings challenge."* | `createWeeklyBudgetPlan` → per-category weekly limits (fixed costs never trimmed) + a measurable 7-day challenge with explicit assumptions |

## Agent toolbox

All tools live in [`remix_-personal-finance-manager/agent/tools.ts`](remix_-personal-finance-manager/agent/tools.ts) — pure functions with input validation, structured `{ok, data | error, hint}` results, and unit tests:

`searchTransactions` · `analyzeCategoryBudget` · `projectSavingsGrowth` · `calculateGoalFeasibility` · `createWeeklyBudgetPlan` · `detectRiskySpending` · `summarizeFinancialHealth` · `rememberUserProfile`

**Three consumers, same tools:**
- **Gemini mode** (`GEMINI_API_KEY` set): `gemini-3.5-flash` function-calling drives a bounded multi-turn loop (server-side only).
- **Local deterministic mode** (no key, or Gemini outage): a rule-based intent router runs the identical tools and honestly labels itself in the UI. The whole demo works offline.
- **MCP server** (`npm run mcp`): [`mcp/server.ts`](remix_-personal-finance-manager/mcp/server.ts) exposes all 8 tools over the Model Context Protocol (stdio), so any MCP client — Gemini CLI, Claude, Antigravity — can drive FinMate's financial tools against an exported ledger (`FINMATE_DATA_FILE`, defaults to the bundled demo dataset). `npm run mcp:test` verifies it with a real MCP client.

## Course concepts demonstrated (Kaggle capstone rubric)

| Concept | Where |
|---|---|
| **MCP Server** | `mcp/server.ts` + `mcp/smoke-test.ts` (code, verified in `npm run verify`) |
| **Security features** | Server-side-only Gemini key, `.env.example`/`.gitignore`, input validation on every tool, local-first data (never leaves the browser), financial safety guardrails |
| **Deployability** | Multi-stage [`Dockerfile`](remix_-personal-finance-manager/Dockerfile) + [DEPLOYMENT.md](DEPLOYMENT.md) (Cloud Run); stateless, `PORT`-aware, zero-secret demo mode |
| Agent system (tool use, memory, observability) | Bounded multi-turn function-calling loop, memory tool, on-screen tool traces |

## Architecture

React 19 + Vite SPA → Express server (`server.ts`) → Gemini API (server-side) + deterministic tool registry. All user data stays in the browser's localStorage. See [ARCHITECTURE.md](ARCHITECTURE.md) for diagrams, the agent-loop sequence, and failure handling.

## Financial safety

- Visible always-on disclaimer in the agent UI and the app footer.
- System-prompt rules + local intercepts: no guaranteed returns, no speculative-product recommendations, no fabricated transactions, honest handling of impossible goals.
- `projectSavingsGrowth` rejects assumed returns outside 0–15% with an explanation.
- Impossible goals get an honest "currently unrealistic" verdict plus an adjusted, achievable plan.

## Technology stack

React 19 · Vite 6 · Tailwind CSS 4 · Express · `@google/genai` (Gemini 3.5 Flash with model fallback + retry) · TypeScript · tsx/esbuild · Node test runner.

## Getting started

```bash
cd remix_-personal-finance-manager
npm install

# Optional — enables Gemini mode (app fully works without it):
cp .env.example .env.local   # then put your key in GEMINI_API_KEY

npm run dev                  # http://localhost:3000
```

The dashboard seeds a demo ledger for the current month. Open the **🤖 AI Bot** tab → **Consult Advisor Bot** → click a suggested prompt.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | No | Enables Gemini agent mode (server-side only; never sent to the browser). Without it, the deterministic local agent handles the demo workflows. |
| `PORT` | No | Server port (default 3000). |

## Verification & evaluation

```bash
npm run verify   # type-check + 28 unit tests + 14 eval scenarios + MCP smoke test + production build
npm test         # unit tests for all 8 tools
npm run eval     # 14 deterministic agent scenarios → writes ../EVALUATION_RESULTS.md
npm run mcp:test # real MCP client against the FinMate MCP server (4 checks)
```

The eval suite covers the three workflows, missing/invalid data, safety adversarials (fabrication requests, guaranteed-return requests, absurd return rates), tool-failure handling, memory, and malformed-ledger robustness. See [EVALUATION_RESULTS.md](EVALUATION_RESULTS.md) — currently **14/14 passing**, honestly labeled as deterministic-pipeline evaluation.

## Known limitations

- Memory and all financial data are **per-browser** (localStorage) — there is no account system or sync.
- The localStorage "encryption" is client-side obfuscation with a bundled fallback key, **not** real security; treat the data as unencrypted.
- Gemini-mode response *phrasing* is not automatically evaluated (non-deterministic, needs a live key); the tools it calls are fully tested.
- Stock prices without an API key are clearly-labeled simulations; with a key they come from Gemini + Google Search grounding and may still be delayed/approximate.
- Local intent router covers the demo workflows plus common queries; unusual phrasings fall back to a keyword-based advisor.
- Amounts are USD-denominated in the demo dataset.

## Contributors & attribution

The base application (dashboard, transaction/investment tracking, receipt scanning, original Gemini advice endpoints, UI design) was created by **[gudiatinku1982-debug](https://github.com/gudiatinku1982-debug)** via Google AI Studio. Capstone agent work (tool module, multi-turn loop, local agent mode, memory, safety, evals, docs) was added on top with AI-assisted development. Full breakdown: [CONTRIBUTORS.md](CONTRIBUTORS.md).

## More documentation

- [SUBMISSION.md](SUBMISSION.md) — Kaggle-ready write-up (Concierge Agents track)
- [ARCHITECTURE.md](ARCHITECTURE.md) — system diagrams & agent loop
- [DEMO.md](DEMO.md) — 5-minute video script matched to the judging rubric
- [DEPLOYMENT.md](DEPLOYMENT.md) — Docker & Cloud Run deployment
- [EVALUATION_RESULTS.md](EVALUATION_RESULTS.md) — latest eval run
