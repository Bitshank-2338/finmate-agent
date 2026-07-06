# CONTRIBUTORS.md

## Original project work — gudiatinku1982-debug

The base application (`remix_-personal-finance-manager/`, originally "Mrtika") was created by **[gudiatinku1982-debug](https://github.com/gudiatinku1982-debug)** using Google AI Studio and uploaded to this repository (commits `e52e18e`, `1507c67`, `893a91f`, 2026-07-01). It includes:

- The full React dashboard: transaction logging, history, budget settings, analytics charts, investment tracking with multi-currency support, data backup/restore
- The Express + Gemini server: financial-advice endpoint, chat endpoint with the original three function-calling tools (`searchTransactions`, `analyzeCategoryBudget`, `projectSavingsGrowth`), stock-price lookup, receipt scanning (Gemini Vision)
- Gemini retry/model-fallback infrastructure and the keyword-based local advisor fallback
- The visual design ("Nordic Terracotta" theme) and localStorage persistence layer

## Capstone-specific work (this submission)

Added on top of the original app for the Kaggle "AI Agents: Intensive Vibe Coding" capstone:

- `agent/tools.ts` — deterministic, validated tool module (8 tools; 5 new: `calculateGoalFeasibility`, `createWeeklyBudgetPlan`, `detectRiskySpending`, `summarizeFinancialHealth`, `rememberUserProfile`; 3 extracted/hardened from the original server code)
- `agent/local-agent.ts` — deterministic local agent mode (intent routing over the same tools, safety intercepts)
- Multi-turn bounded agent loop in `server.ts` (replacing the single-pass loop), agent memory plumbing, safety system-prompt rules
- UI: agent-workflow prompts, tool-trace status, memory chip, always-visible financial disclaimer, honest branding ("FinMate Agent")
- `agent/tools.test.ts` (32 unit tests incl. the INR formatter) and `eval/run-evals.ts` (17 scenario evals), `npm run verify` pipeline
- `mcp/server.ts` + `mcp/smoke-test.ts` (Model Context Protocol server over the same tools)
- INR standardization (shared `agent/currency.ts` formatter, Indian digit grouping, localized guidance)
- Agent-mode visibility (`/api/agent-mode`, `/api/health`, chat-panel mode banner, no silent fallback)
- Dockerfile + deployment documentation
- Security hygiene: `.gitignore`, `.env.example`, configurable `PORT`
- Documentation: README, SUBMISSION, ARCHITECTURE, DEMO, CONTRIBUTORS, CAPSTONE_* loop files

## Shared work

The capstone layer reuses and builds directly on the original server infrastructure (retry logic, endpoint structure, chat history cleaning) and UI components (AIBot chat panel, skills-trace visualization).

## AI-assisted development

Both the original app (Google AI Studio) and the capstone layer (Claude Code driving an inspect–implement–verify loop, per the competition's vibe-coding theme) were built with substantial AI assistance. The contributors reviewed, tested, and validated the final work through the automated test/eval suite documented in EVALUATION_RESULTS.md.

## Contributor names

- Original project: **gudiatinku1982-debug** (GitHub handle). **[CONFIRM: preferred display name before submission.]**
- Capstone work: **[CONFIRM: submitter's name/handle.]**
