# SUBMISSION.md — Kaggle Writeup (paste-ready)

_Verified against the live competition page on 2026-07-06. Deadline: **Jul 7, 2026, 12:29 PM IST**. Checklist of required assets is at the bottom. Word count of the writeup body below: ~1,400 (limit 2,500)._

---

**Track:** Concierge Agents

**Title:** FinMate Agent — A Personal Finance Coach That Computes, Never Hallucinates

**Subtitle:** A Gemini-powered, tool-using agent for students and young earners: grounded spending analysis, honest savings-goal verdicts, and weekly budget plans — with every number computed by tested tools and all financial data kept in the user's own browser.

## Problem statement

Students and young earners make their most formative money decisions with the least support. Professional advice isn't built for a $150 grocery budget; generic LLM chatbots confidently invent numbers; and finance dashboards show charts but can't answer the questions that actually matter: *"What's my largest avoidable expense? Can I really save $2,000 in four months? What should next week's budget be?"* Getting these answers wrong early compounds for decades. This is a personal, everyday-life problem — exactly the Concierge space — and it comes with a hard constraint: financial data is among the most sensitive personal information a user has.

## Why agents?

Answering "is my savings goal realistic?" is not one completion — it's a multi-step task: read the ledger, compute the monthly surplus, derive the required saving rate, compare, and compose an honest plan. LLMs are excellent at interpreting the request and composing the answer, and unreliable at the arithmetic in between. FinMate splits the work the way agents uniquely can: **Gemini interprets goals and orchestrates; deterministic tools compute; the model synthesizes only from tool outputs.** The agent chains tools across turns (inspect spending → judge feasibility → build a plan), remembers durable facts between conversations, and — critically for trust — shows the user a trace of every tool it invoked, with arguments and results.

## Solution overview

FinMate is a local-first personal-finance dashboard (transactions, budgets, investments) with an embedded agent coach. Three polished workflows anchor the demo:

1. **Spending analysis** — *"Analyse my spending and tell me my largest avoidable expense."* → `detectRiskySpending` + `summarizeFinancialHealth` return the top avoidable category with evidence transactions and one realistic action.
2. **Goal feasibility** — *"I want to save $2,000 in 4 months — is that realistic?"* → `calculateGoalFeasibility` compares required savings against the user's actual surplus and returns **feasible / difficult / unrealistic**. Impossible goals get an honest verdict plus a computed achievable timeline — no false encouragement. The goal is saved to agent memory.
3. **Weekly budget** — *"Create a weekly budget plan and a 7-day savings challenge."* → `createWeeklyBudgetPlan` produces per-category weekly limits (fixed costs are never trimmed; flexible trims are capped at 30%) plus seven measurable daily actions and explicit assumptions.

## Architecture

*(Attach the architecture diagram from ARCHITECTURE.md as an image in the Media Gallery.)*

- **Frontend:** React 19 + Vite SPA. All financial data lives in the browser's localStorage — nothing is stored server-side.
- **Agent server:** Express. Each chat request carries the full context (ledger, budget, month, remembered profile); each response returns the reply plus `skillsExecuted` (the tool trace), `memoryUpdates`, and which agent mode produced the answer. The server is stateless by design.
- **Agent loop:** Gemini 3.5 Flash function-calling in a bounded multi-turn loop (up to 4 tool rounds → final grounded reply), with retry/backoff and a model fallback chain.
- **Tool layer:** 8 deterministic TypeScript tools (`searchTransactions`, `analyzeCategoryBudget`, `projectSavingsGrowth`, `calculateGoalFeasibility`, `createWeeklyBudgetPlan`, `detectRiskySpending`, `summarizeFinancialHealth`, `rememberUserProfile`) — pure functions with input validation and structured `{ok, data | error, hint}` results. The LLM never does arithmetic.
- **Graceful degradation:** with no API key (or a Gemini outage), a deterministic intent router executes the *same* tools and labels itself honestly in the UI. The entire demo works offline — judges can run it without any credentials.
- **MCP server:** the same tool registry is exposed over the Model Context Protocol (stdio), so any MCP client — Gemini CLI, Claude, Antigravity — can drive FinMate's financial tools against an exported ledger.

## Course concepts demonstrated (3+)

| Course concept | Where | How |
|---|---|---|
| **MCP Server** | Code | `mcp/server.ts` exposes all 8 tools over MCP stdio; `npm run mcp:test` runs a real MCP client against it (list + calls + error path + session memory) as part of CI-style verification. |
| **Security features** | Code + Video | Gemini key is server-side only (env/secret, never in the browser or repo — `.gitignore`, `.env.example`, audited history); financial data never leaves the user's browser; every tool validates inputs and filters malformed records; financial-safety guardrails (no guaranteed-return promises, no fabricated transactions, projection tool rejects >15% assumed returns, always-visible "educational guidance only" disclaimer). |
| **Deployability** | Video + Code | Multi-stage `Dockerfile` + documented Google Cloud Run deployment (`DEPLOYMENT.md`); stateless server, `PORT`-aware, zero-secret demo mode makes public deployment trivial. |
| **Agent system with tool use, memory, observability** | Code | Bounded multi-turn function-calling loop; durable user profile via a memory tool; full tool-execution trace rendered in the UI. |

## The build (project journey)

The base dashboard was built in Google AI Studio by my collaborator (credited in CONTRIBUTORS.md). The capstone work transformed it from a chatbot-with-three-functions into an agent system, vibe-coding style — an AI coding agent driven in an inspect → implement → verify → repair loop. Key decisions along the way:

- **Trust through determinism.** Early on, the LLM did its own math. Moving *all* computation into a shared, unit-tested tool module (used identically by the Gemini loop, the offline agent, the MCP server, and the eval suite) means the number on screen is the number that was tested.
- **The single-pass loop had to go.** The original code executed tools once and pasted results into a follow-up prompt as user text. Rebuilding it as a proper multi-turn loop with `functionResponse` turns enabled real chaining.
- **Design for the no-key case.** Making the full demo work without credentials forced clean tool boundaries and honest UI labeling ("Gemini agent" vs "Local deterministic agent") — and made the system genuinely robust.
- **Evaluation as the loop's exit criterion.** 28 unit tests (math checked against closed-form formulas) + 14 end-to-end scenarios: the three workflows, missing/invalid data, adversarial safety probes (fabricate transactions, guarantee 30% returns), tool-failure handling, memory, malformed-ledger robustness. `npm run verify` runs type-check → tests → evals → MCP smoke test → production build; everything is green at submission.

## Responsible AI

FinMate says what it is: an educational coach, not a licensed adviser — permanently visible in the UI. It refuses to fabricate data or promise returns, distinguishes computed facts from suggestions, states assumptions on every projection, handles impossible goals honestly, avoids shame-based framing, and refers high-stakes decisions to professionals.

## Limitations & future work

Memory and data are per-browser (no accounts/sync); localStorage obfuscation is not encryption (documented honestly); Gemini-mode phrasing isn't auto-scored (the tools it calls are); demo currency is USD. Next: recurring-transaction detection, multi-month trends, real encrypted sync, an LLM-judged eval harness for Gemini-mode replies, and ₹/€ localization.

## Links

- **Public code repository:** _[final GitHub URL — includes detailed setup instructions in README.md]_
- **Video:** _[YouTube link, ≤5 min]_
- **Live demo:** _[optional Cloud Run URL if deployed — works keyless in local-agent mode]_

---

## Submission checklist (from the live competition page)

- [ ] Kaggle Writeup created via "New Writeup", **track selected: Concierge Agents**, title + subtitle set, body ≤2,500 words
- [ ] **Cover image** attached to Media Gallery (required to submit — use the dashboard or architecture diagram screenshot)
- [ ] **Video ≤5 minutes, published to YouTube**, attached to Media Gallery (script: DEMO.md)
- [ ] **Public project link** attached: GitHub repo (public!) with setup instructions — or live demo URL
- [ ] Architecture image(s) in Media Gallery
- [ ] No API keys anywhere in the repo (verified)
- [ ] Click **Submit** (not just Save) before **Jul 7, 2026, 12:29 PM IST** — drafts are not judged
