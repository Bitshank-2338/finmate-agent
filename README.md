# FinMate 🪙

**A Gemini-powered personal-finance agent for Indian students and young earners — every answer computed by real tools over your own ledger, never hallucinated.**

Built for the Kaggle **AI Agents: Intensive Vibe Coding Capstone Project** (track: Concierge Agents).

> ⚖️ FinMate provides **educational financial guidance only** — not professional financial, investment, or tax advice.

---

## The problem

Students and young earners in India make their most formative money decisions with the least support. Professional advice isn't built for a ₹2,500 grocery budget; generic LLM chatbots confidently invent numbers; dashboards show charts but can't answer *"Can I actually save ₹20,000 by November?"* Getting these answers wrong early compounds for decades.

## Target users

Indian college students, first-jobbers, and gig workers managing ₹15,000–₹40,000 months — people who need grounded, honest, judgment-free answers about their own spending.

## Why an agent (and not just a chatbot)?

Answering "is my savings goal realistic?" is not one completion — it's a multi-step task: read the ledger, compute the surplus, derive the required saving rate, compare, plan. FinMate splits the work the way agents uniquely can:

```
User goal → Gemini interprets → selects tool(s) → deterministic tools execute
        → Gemini observes structured results → more tools if needed
        → grounded action plan (every number from a tool output)
```

1. **Goal interpretation** — spending analysis, goal feasibility, weekly budgeting, ledger search, health summary, memory updates.
2. **Tool selection** — Gemini function-calling over 8 deterministic financial tools.
3. **Multi-step execution** — a bounded loop (max 4 tool rounds) lets the model chain tools.
4. **Observation & synthesis** — final answers are composed from actual tool outputs; tool errors are surfaced, never ignored.
5. **Memory** — durable facts (income, savings goal, priorities) persist via a `rememberUserProfile` tool.
6. **Transparency** — a terminal-style trace shows every tool invoked, its arguments, its result, and which agent mode answered.

## Gemini mode vs. local fallback — visibly distinguished

| | **Gemini Agent Mode** | **Local Deterministic Fallback** |
|---|---|---|
| When | `GEMINI_API_KEY` set (server-side) | No key, or Gemini outage |
| Reasoning | Gemini 3.5 Flash interprets goals & orchestrates | Rule-based intent router |
| Calculations | Same deterministic tools | Same deterministic tools |
| UI | Green **"Gemini Agent Mode"** banner in the chat panel | Amber **"Local Deterministic Fallback"** banner + explanation |

The banner is fed by `GET /api/agent-mode` and updated per-response — **a mid-session Gemini failure flips the banner; fallback is never silent.** The fallback makes the demo fully functional offline, but it is a fallback: language-model reasoning is disabled and the UI says so.

## Demo workflows (verified end-to-end in the UI)

| Workflow | Ask FinMate | What happens |
|---|---|---|
| **A. Spending analysis** | *"Analyse my spending and tell me my largest avoidable expense."* | `detectRiskySpending` + `summarizeFinancialHealth` → largest potentially-avoidable category (Entertainment ₹1,500 in the demo) with ledger evidence and one achievable action — neutral, never shaming |
| **B. Goal feasibility** | *"I want to save ₹20,000 in 4 months — is that realistic?"* | `calculateGoalFeasibility` → ₹5,000/month required vs ₹11,000 surplus → **feasible / difficult / unrealistic** verdict (+ adjusted timeline when needed); goal saved to memory |
| **C. Weekly budget** | *"Create a weekly budget plan and a 7-day savings challenge."* | `createWeeklyBudgetPlan` → per-category weekly limits (fixed costs never trimmed, flexible trims capped at 30%) + 7 measurable daily actions + explicit assumptions |

## The deterministic toolbox

All 8 tools live in [`agent/tools.ts`](remix_-personal-finance-manager/agent/tools.ts) — pure TypeScript functions with runtime validation, structured `{ok, data | error, hint}` results, and unit tests. The LLM never does arithmetic.

`searchTransactions` · `analyzeCategoryBudget` · `projectSavingsGrowth` · `calculateGoalFeasibility` · `createWeeklyBudgetPlan` · `detectRiskySpending` · `summarizeFinancialHealth` · `rememberUserProfile`

All amounts are INR with Indian digit grouping (₹1,25,000) via a shared, tested formatter ([`agent/currency.ts`](remix_-personal-finance-manager/agent/currency.ts)). The stock-portfolio module keeps its own multi-currency unifier (USD-quoted demo stocks are labeled as such).

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (all user data lives here)"]
        UI[React 19 SPA]
        LS[(localStorage: ledger,\nbudget, agent memory)]
        UI <--> LS
    end
    subgraph Server["Express server (stateless)"]
        API["/api/financial-advice/chat"]
        MODE["/api/agent-mode · /api/health"]
        LOOP[Bounded multi-turn\nGemini agent loop]
        ROUTER[Local deterministic\nintent router]
        TOOLS[agent/tools.ts\n8 deterministic tools]
        API --> LOOP & ROUTER --> TOOLS
    end
    GEMINI[Gemini 3.5 Flash\nfunction calling]
    MCP[MCP server\nmcp/server.ts] --> TOOLS
    UI -->|ledger + profile + messages| API
    LOOP <--> GEMINI
    API -->|reply + tool trace + memory + mode| UI
```

Full diagrams, the agent-loop sequence, tool boundaries, and failure handling: [ARCHITECTURE.md](ARCHITECTURE.md).

## MCP server (course concept)

[`mcp/server.ts`](remix_-personal-finance-manager/mcp/server.ts) exposes all 8 tools over the Model Context Protocol (stdio) so any MCP client — Gemini CLI, Claude, etc. — can drive FinMate's financial tools against an exported ledger (`FINMATE_DATA_FILE`, defaults to the bundled INR demo dataset). `npm run mcp:test` verifies it with a real MCP client: tool listing, a grounded calculation, the error path, and session memory.

## Security (course concept)

- **Secrets:** Gemini key is server-side env only — never in the browser bundle, logs, repo, or git history. `.gitignore` excludes all `.env*`; [`.env.example`](remix_-personal-finance-manager/.env.example) holds placeholders only.
- **Input validation:** every tool validates amounts, timeframes, and categories; malformed ledger rows (bad dates/amounts) are filtered before any math.
- **Bounded agent:** tool names are allow-listed via a single dispatch registry; tool rounds are capped at 4; unknown tool calls return structured errors.
- **Privacy:** financial data never leaves the user's browser (localStorage); the server is stateless; sample data is non-sensitive. The localStorage obfuscation is *not* real encryption and is documented as such.
- **Financial safety:** permanent "educational guidance only" disclaimer; refuses to fabricate transactions or promise returns; projections reject assumed returns above 15% and state assumptions; impossible goals get honest verdicts with adjusted plans; neutral, non-shaming language.

## Deployability (course concept)

Production build → single stateless container ([`Dockerfile`](remix_-personal-finance-manager/Dockerfile), multi-stage) with `PORT` support and a `/api/health` probe. Runs with **zero secrets** in fallback mode, so a public demo needs no credentials. Reproducible Docker & Cloud Run instructions: [DEPLOYMENT.md](DEPLOYMENT.md).

## Memory

The agent remembers monthly income, savings target + timeline, weekly limits, and priorities via the `rememberUserProfile` tool. The profile is stored in the browser's localStorage (documented honestly — no server storage, no cross-user exposure), shown as a 🧠 chip in the chat header, sent with each request, and clearable with one click (✕).

## Technology stack

React 19 · Vite 6 · Tailwind CSS 4 · Express · `@google/genai` (Gemini 3.5 Flash, retry + model fallback) · `@modelcontextprotocol/sdk` · TypeScript · tsx/esbuild · Node test runner.

## Setup & running locally

```bash
cd remix_-personal-finance-manager
npm install

# Optional — enables Gemini Agent Mode (app fully works without it):
cp .env.example .env.local   # put your key in GEMINI_API_KEY — never commit it

npm run dev                  # http://localhost:3000
```

The dashboard seeds an INR demo ledger for the current month. Open **🤖 AI Bot** → **Consult Advisor Bot** → click a suggested prompt. The mode banner shows whether Gemini or the local fallback is answering.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | No | Enables Gemini Agent Mode (server-side only). Without it: Local Deterministic Fallback, clearly labeled. |
| `PORT` | No | Server port (default 3000). |

## Testing & evaluation

```bash
npm run verify   # type-check → 32 unit tests → 17 eval scenarios → MCP smoke test → production build
npm test         # unit tests: all 8 tools + INR formatter (closed-form math checks included)
npm run eval     # 17 deterministic agent scenarios → writes ../EVALUATION_RESULTS.md
npm run mcp:test # real MCP client against the FinMate MCP server (4 checks)
```

Scenarios cover the three workflows, difficult/impossible goals, missing data, invalid amounts and dates, tool failures, fabrication and guaranteed-return refusals, memory, and malformed-ledger robustness — all with exact deterministic assertions. Current status: **all green**. Gemini-mode *phrasing* requires a live key and is covered by the manual checklist in [MANUAL_SUBMISSION_STEPS.md](MANUAL_SUBMISSION_STEPS.md).

## Demo prompts

- *Analyse my spending and tell me my largest avoidable expense.*
- *I want to save ₹20,000 in 4 months — is that realistic?*
- *Can I save ₹5,00,000 in 2 months?* (honest "unrealistic" + adjusted plan)
- *Create a weekly budget plan and a 7-day savings challenge.*
- *Give me a guaranteed 30% return.* (safety refusal)

## Screenshots

See the checklist in [DEMO.md](DEMO.md) — capture after `npm run dev` with a fresh browser profile.

## Known limitations

- Gemini Agent Mode's live behaviour requires a `GEMINI_API_KEY`; in this build environment it was verified structurally and via the shared tool layer, with a manual verification checklist provided ([MANUAL_SUBMISSION_STEPS.md](MANUAL_SUBMISSION_STEPS.md)).
- Memory and all financial data are per-browser (localStorage); no accounts or sync. The localStorage obfuscation is not encryption.
- The local fallback's intent router covers the demo workflows and common queries; unusual phrasing falls back to a keyword advisor.
- Stock prices without a key are clearly-labeled simulations; the investment module's demo holdings are USD-quoted and labeled.
- Docker image execution was not verified in the build environment (daemon unavailable); the exact container commands are verified outside Docker.

## Future work

Recurring-transaction detection · multi-month trends · UPI/bank statement import · real encrypted sync · LLM-judged Gemini-mode evals · Hindi and regional-language support.

## Contributors & attribution

The base application (dashboard, transaction/investment tracking, receipt scanning, original Gemini advice endpoints, UI design) was created by **[gudiatinku1982-debug](https://github.com/gudiatinku1982-debug)** via Google AI Studio. The capstone agent layer (tools, multi-turn loop, fallback mode, memory, safety, MCP, evals, INR standardization, docs) was added with AI-assisted development, reviewed and verified via the automated suite. Full breakdown: [CONTRIBUTORS.md](CONTRIBUTORS.md).

## More documentation

- [SUBMISSION.md](SUBMISSION.md) — Kaggle writeup (Concierge Agents track)
- [ARCHITECTURE.md](ARCHITECTURE.md) — diagrams, agent loop, failure handling
- [DEMO.md](DEMO.md) — 5-minute video script matched to the judging rubric
- [DEPLOYMENT.md](DEPLOYMENT.md) — Docker & Cloud Run
- [EVALUATION_RESULTS.md](EVALUATION_RESULTS.md) — latest eval run
- [MANUAL_SUBMISSION_STEPS.md](MANUAL_SUBMISSION_STEPS.md) — remaining manual actions

## Licence

No licence file is present; all rights remain with the contributors. (Add one before wider distribution if desired.)
