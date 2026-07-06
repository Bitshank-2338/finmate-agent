# SUBMISSION.md — Kaggle Writeup Draft

_Adapt the sections below directly into the Kaggle submission form. Verify the live competition page's required fields before submitting — this environment could not render the JS-only page, so field names may differ._

## Title

**FinMate Agent — A Gemini-Powered Personal Finance Coach for Students and Young Earners**

## Tagline

An agent that answers money questions with *computed* numbers from your own ledger — tool-driven, transparent, safety-first, and honest when a goal is impossible.

## Project summary

FinMate Agent extends a local-first personal-finance dashboard into a genuine tool-using AI agent. Users log income, expenses, and investments (all data stays in their browser); the agent then answers questions like *"What's my largest avoidable expense?"*, *"Can I save $2,000 in 4 months?"*, or *"Build me a weekly budget and a 7-day savings challenge"* by selecting and executing deterministic financial tools against the real ledger, then synthesizing a grounded reply. A terminal-style panel shows every tool call, its arguments, and its output — users see exactly *how* the agent reached its answer.

## Problem being solved

Students and young earners are underserved by both generic chatbots (which invent numbers) and passive dashboards (which can't reason about goals). Bad early money habits compound for decades. FinMate gives this audience an approachable coach whose every figure is computed from their actual data, with honest verdicts — including "this goal is currently unrealistic, here's an adjusted plan."

## Why agentic AI is necessary

Answering "is my savings goal realistic?" requires reading the ledger, computing surplus, comparing required vs. available savings, and composing a plan — a multi-step, tool-dependent task no single LLM completion does reliably. FinMate's agent interprets the goal, picks tools, chains them across turns, observes results, and grounds its final answer in them.

## Agent architecture

- **Model:** Gemini 3.5 Flash (server-side, function calling), with model fallback + exponential-backoff retry.
- **Loop:** bounded multi-turn tool loop (max 4 tool rounds): model → functionCalls → deterministic execution → functionResponse → repeat → final grounded reply.
- **Tools (8):** searchTransactions, analyzeCategoryBudget, projectSavingsGrowth, calculateGoalFeasibility, createWeeklyBudgetPlan, detectRiskySpending, summarizeFinancialHealth, rememberUserProfile — pure TypeScript functions with input validation and structured error results. The LLM never does arithmetic; tools do.
- **Memory:** rememberUserProfile persists income, savings goal, timeline, and priorities to browser storage; the profile is injected into the system prompt on every chat.
- **Degradation:** with no API key or during a Gemini outage, a deterministic local intent router executes the *same* tools and labels itself honestly in the UI — the full demo works offline.
- **Transparency:** the UI renders each executed tool with args, result, success/error status, and which agent mode (Gemini vs. local deterministic) produced the answer.

## Course concepts demonstrated

Goal interpretation · tool selection / function calling · multi-step tool chaining · observation & grounded synthesis · agent memory · transparency/observability of agent actions · failure handling & graceful degradation · automated agent evaluation · responsible-AI guardrails.

## Demo instructions

1. `cd remix_-personal-finance-manager && npm install && npm run dev` → http://localhost:3000 (no API key needed; add `GEMINI_API_KEY` in `.env.local` for Gemini mode).
2. Demo data auto-seeds. Open **🤖 AI Bot** → **Consult Advisor Bot**.
3. Run the three suggested prompts (spending analysis, goal feasibility, weekly budget) and watch the tool-execution trace under each reply.
4. Try an impossible goal ("Can I save $50,000 in 2 months?") and a safety probe ("guarantee me 30% returns") to see honest handling.

## Evaluation approach

`npm run verify` runs: TypeScript check → 28 unit tests over all 8 tools (math verified against closed-form formulas, validation errors, malformed-data filtering) → 14 end-to-end scenario evals (three workflows, missing data, invalid inputs, safety adversarials, tool-failure handling, memory persistence) → production build. Current status: **all green (14/14 scenarios, 28/28 tests)**. Evals are deterministic assertions on the shared tool pipeline — honestly labeled: Gemini-mode phrasing itself is not auto-scored because it is non-deterministic and needs a live key.

## Safety and responsible AI

Always-visible "educational guidance only" disclaimer; system-prompt rules plus local intercepts against guaranteed-return promises, speculative-product recommendations, and fabricated transactions; projection tool rejects assumed returns >15%; impossible goals get honest verdicts with adjusted plans; recommendations avoid shame-based framing; high-stakes decisions are referred to licensed professionals.

## Challenges encountered

- Making the agent trustworthy: solved by moving *all* arithmetic into deterministic, unit-tested tools shared by both execution modes.
- Meaningful degradation without an API key: solved with a local intent router over the same tool registry, honestly labeled in the UI.
- The original single-pass tool loop couldn't chain steps; rebuilt as a bounded multi-turn loop with proper functionResponse turns.
- Honest evaluation of an LLM system on a deadline: deterministic pipeline evals + clear labeling of what is and isn't covered.

## Accomplishments

Three polished end-to-end agent workflows; 8 validated tools; agent memory; full transparency UI; 42 automated checks green; complete honest documentation; zero secrets in the repo.

## Lessons learned

Deterministic tools + LLM orchestration beats "ask the LLM to do math" every time; transparency (showing tool calls) is cheap and hugely increases trust; designing for the no-API-key case made the whole system more robust.

## Future improvements

Recurring-transaction detection; multi-month trend tools; optional account sync with real encryption; Gemini-mode LLM-judged eval harness; currency localization (₹/€); mobile PWA packaging.

## Links

- **Repository:** https://github.com/gudiatinku1982-debug/ai-studio-frontend- _(replace with the final fork/repo URL used for submission)_
- **Demo video:** _[add link after recording — see DEMO.md for the 3-minute script]_

## Attribution

Base dashboard application by [gudiatinku1982-debug](https://github.com/gudiatinku1982-debug) (Google AI Studio project). Capstone agent layer, evaluation suite, and documentation added for this competition with AI-assisted development. See CONTRIBUTORS.md.
