# SUBMISSION.md — Kaggle Writeup (paste-ready)

_Verified against the live competition page. Deadline: **Jul 7, 2026, 12:29 PM IST**. Required-asset checklist at the bottom. Writeup body below: ~1,500 words (limit 2,500)._

---

**Track:** Concierge Agents

**Title:** FinMate — A Personal Finance Agent That Computes, Never Hallucinates

**Subtitle:** A Gemini-powered, tool-using agent for Indian students and young earners: grounded spending analysis, honest savings-goal verdicts, and weekly budget plans — every rupee figure computed by tested deterministic tools, all financial data kept in the user's own browser.

## Problem statement

Students and young earners in India make their most formative money decisions with the least support. Professional advice isn't built for a ₹2,500 grocery budget; generic LLM chatbots confidently invent numbers; and finance dashboards show charts but can't answer the questions that actually matter: *"What's my largest avoidable expense? Can I really save ₹20,000 in four months? What should next week's budget be?"* Getting these answers wrong early compounds for decades. This is a personal, everyday-life problem — exactly the Concierge space — and it comes with a hard constraint: financial data is among the most sensitive personal information a user has.

## Why agents?

Answering "is my savings goal realistic?" is not one completion — it's a multi-step task: read the ledger, compute the monthly surplus, derive the required saving rate, compare, and compose an honest plan. LLMs are excellent at interpreting the request and composing the answer, and unreliable at the arithmetic in between. FinMate splits the work the way agents uniquely can: **Gemini interprets goals and orchestrates; deterministic tools compute; the model synthesizes only from tool outputs.** The agent chains tools across turns (inspect spending → judge feasibility → build a plan), remembers durable facts between conversations, and — critically for trust — shows the user a trace of every tool it invoked, with arguments and results.

## Solution overview

FinMate is a local-first personal-finance dashboard (transactions, budgets, investments) with an embedded agent coach. Three workflows anchor the demo:

1. **Spending analysis** — *"Analyse my spending and tell me my largest avoidable expense."* → `detectRiskySpending` + `summarizeFinancialHealth` return the largest potentially-avoidable category with evidence transactions and one achievable action, in neutral, non-shaming language.
2. **Goal feasibility** — *"I want to save ₹20,000 in 4 months — is that realistic?"* → `calculateGoalFeasibility` compares the required ₹5,000/month against the user's actual surplus and returns **feasible / difficult / unrealistic**. Impossible goals get an honest verdict plus a computed achievable timeline — no false encouragement. The goal is saved to agent memory.
3. **Weekly budget** — *"Create a weekly budget plan and a 7-day savings challenge."* → `createWeeklyBudgetPlan` produces per-category weekly limits (fixed costs are never trimmed; flexible trims are capped at 30%) plus seven measurable daily actions and explicit assumptions.

All amounts use Indian formatting (₹5,000 · ₹20,000 · ₹1,25,000) via a shared, unit-tested formatter.

## Agent architecture

*(Architecture diagram attached in the Media Gallery.)*

- **Frontend:** React 19 + Vite SPA. All financial data lives in the browser's localStorage — nothing is stored server-side.
- **Agent server:** Express, stateless. Each chat request carries the full context (ledger, budget, month, remembered profile); each response returns the reply plus `skillsExecuted` (the tool trace), `memoryUpdates`, and the agent mode that produced it.
- **Agent loop:** Gemini 3.5 Flash function-calling in a bounded multi-turn loop (up to 4 tool rounds → final grounded reply), with retry/backoff and a model fallback chain.
- **Tool layer:** 8 deterministic TypeScript tools (search, category analysis, savings projection, goal feasibility, weekly budget, risky-spending detection, health summary, profile memory) — pure functions with runtime validation and structured `{ok, data | error, hint}` results. The LLM never does arithmetic. Tool names are allow-listed through a single dispatch registry.
- **Two visible modes, never a silent fallback:** with a `GEMINI_API_KEY`, the chat shows a green **"Gemini Agent Mode"** banner; without one (or on a mid-session Gemini failure) it flips to amber **"Local Deterministic Fallback"** with a one-line explanation — a rule-based router runs the *same* tools, so the demo works fully offline, honestly labeled.
- **Memory:** `rememberUserProfile` persists income, savings goal, timeline, and priorities to browser storage; the profile is injected into the system prompt each chat, shown as a chip in the UI, and clearable with one click.

## Course concepts demonstrated (3)

**MCP Server (code).** `mcp/server.ts` exposes all 8 FinMate tools over the Model Context Protocol (stdio transport), reading a ledger exported from the app (or the bundled INR demo dataset). Any MCP client — Gemini CLI, Claude Desktop — gets tool behavior bit-for-bit identical to the app, because the MCP server is a thin adapter over the same tool module the agent loop uses. It is tested by a real MCP client (`npm run mcp:test`): tool listing (8 tools), a grounded feasibility calculation, the invalid-argument error path, and session memory — wired into the single verification pipeline.

**Security features (code + video).** The Gemini key is server-side env only — never in the browser bundle, logs, repo, or git history; `.env.example` ships placeholders and `.gitignore` excludes all env files. Every tool validates inputs (amounts, timeframes, categories) and filters malformed ledger rows before any calculation. The agent is bounded: allow-listed tools, capped rounds, structured errors for unknown or invalid calls. Privacy by architecture: financial data never leaves the user's browser; the server holds no state. Financial-safety controls: a permanent "educational guidance only" disclaimer, refusal to fabricate transactions or promise returns, projections that reject assumed returns above 15% and state their assumptions, and honest handling of impossible goals.

**Deployability (video + documentation).** One production build (`npm run build`) yields a stateless container: multi-stage `Dockerfile`, `.dockerignore`, `PORT`-aware server, and a `/api/health` probe. Because the fallback mode needs zero secrets, a public demo can be deployed without credentials; reproducible Docker and Cloud Run instructions are in `DEPLOYMENT.md`. (Honest note: the container's exact commands are verified; the image build itself needs a Docker daemon, which the build environment lacked.)

## Evaluation

`npm run verify` is the single pipeline: TypeScript check → **32 unit tests** (all 8 tools + the INR formatter; savings-growth math verified against the closed-form annuity formula; validation and malformed-data cases) → **17 end-to-end scenarios** (the three workflows; feasible/difficult/impossible goals; savings-challenge generation; missing data; invalid amounts and dates; unknown-tool failure; fabrication and guaranteed-return refusals; memory persistence; malformed-ledger robustness) → **4 MCP client checks** → production build. Everything is green at submission, with exact deterministic assertions — no test was weakened to pass. Honest labeling: these evaluate the deterministic pipeline the Gemini loop dispatches into; Gemini-mode *phrasing* is non-deterministic and is covered by a documented manual verification checklist instead.

## Challenges

- **Trust through determinism:** early versions let the LLM do math; moving *all* computation into one shared, tested tool module (used identically by the Gemini loop, offline agent, MCP server, and evals) means the number on screen is the number that was tested.
- **A real loop, not a mock:** the original single-pass design pasted tool output back as user text; rebuilding it as a proper multi-turn loop with `functionResponse` turns enabled genuine chaining.
- **Honest degradation:** designing the no-key mode forced clean tool boundaries and the visible mode banner — and made the system more robust.
- **Localization without corruption:** standardizing to INR meant recalculating every fixture, test, and eval rather than string-replacing currency symbols.

## What we learned

Deterministic tools + LLM orchestration beats "ask the LLM to do math" every time; transparency (tool traces, mode banners) is cheap and builds enormous trust; and evaluation as the loop's exit criterion keeps an AI-assisted build honest.

## Current limitations

Per-browser memory (no accounts/sync); localStorage obfuscation is not encryption (documented); the fallback router covers core intents, not arbitrary phrasing; Gemini-mode phrasing not auto-scored; demo investment holdings are USD-quoted and labeled.

## Future improvements

Recurring-transaction detection, multi-month trends, UPI/bank-statement import, encrypted sync, LLM-judged Gemini-mode evals, Hindi and regional-language support.

## Attribution

The base dashboard (React UI, transaction/investment tracking, receipt scanning, original Gemini advice endpoints) was created by **gudiatinku1982-debug** in Google AI Studio. The capstone agent layer — deterministic tools, multi-turn agent loop, fallback mode, memory, safety controls, MCP server, deployment support, evaluation suite, INR standardization, and documentation — was added for this competition using AI coding tools as engineering assistance, with the work reviewed and validated through the automated test/eval pipeline. Full breakdown in `CONTRIBUTORS.md`.

## Links

- **Public code repository:** https://github.com/Bitshank-2338/finmate-agent (README contains detailed setup instructions)
- **Video:** _[YouTube link, ≤5 min — record per DEMO.md]_
- **Live demo:** _[optional — works keyless in fallback mode if deployed]_

---

## Submission checklist (from the live competition page)

- [ ] New Writeup → paste body above → **track: Concierge Agents** → title + subtitle → body ≤2,500 words
- [ ] **Cover image** attached to Media Gallery (required to submit)
- [ ] **Video ≤5 minutes, published to YouTube**, attached (script: DEMO.md)
- [ ] **Public project link** attached (public GitHub repo or live demo)
- [ ] Architecture image(s) attached
- [ ] No API keys anywhere in the repo (verified)
- [ ] Click **Submit** (not just Save) before **Jul 7, 2026, 12:29 PM IST**
