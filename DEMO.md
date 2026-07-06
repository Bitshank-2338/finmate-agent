# DEMO.md — FinMate Agent (3-minute demo)

## Setup (before recording)

1. `cd remix_-personal-finance-manager && npm install && npm run dev` → open http://localhost:3000 in a clean browser profile (fresh localStorage → demo data auto-seeds for the current month).
2. Optional: set `GEMINI_API_KEY` in `.env.local` for Gemini mode. **The demo works identically without it** (the UI will honestly show "Local deterministic agent" in tool traces — mention this as a feature: graceful degradation).
3. Laptop-size window (~1280px). Mobile check: the tab bar scrolls horizontally and the chat stacks below the recommendations panel.

## Script (≈3:00)

**0:00–0:25 — Problem + product.**
"Students get money advice from chatbots that invent numbers. FinMate is an agent: every figure is computed by real tools over your actual ledger." Show the dashboard: seeded July transactions, budget monitor, month navigation.

**0:25–0:45 — Meet the agent.**
Open **🤖 AI Bot** tab → click **Consult Advisor Bot**. Point out the welcome message (three workflows), the 🧠 memory chip area, and the always-visible disclaimer at the bottom.

**0:45–1:25 — Workflow A: spending analysis.**
Click suggested prompt: *"Analyse my spending and tell me my largest avoidable expense."*
Expected visible result: reply naming **Entertainment ($120, ~$120 avoidable)** with ledger evidence (concert ticket line) and one realistic action; below it the **tool trace**: `detectRiskySpending` + `summarizeFinancialHealth` with args and JSON outputs. Say: "The agent picked two tools, ran them, and grounded its answer in their output — you can audit every number."

**1:25–2:05 — Workflow B: goal feasibility + memory.**
Click: *"I want to save $2,000 in 4 months — is that realistic?"*
Expected: **✅ Feasible** verdict, **$500/month required = 14% of the $3,559 surplus**, `calculateGoalFeasibility` + `rememberUserProfile` in the trace, and the **🧠 Goal $2,000 / 4mo** memory chip appearing in the chat header.
Then type: *"Can I save $50,000 in 2 months?"* → Expected: **❌ Currently unrealistic**, honest explanation, adjusted ~15-month plan. Say: "It doesn't flatter you — impossible goals get honest verdicts plus an achievable alternative."

**2:05–2:40 — Workflow C: weekly budget + challenge.**
Click: *"Create a weekly budget plan and a 7-day savings challenge."*
Expected: per-category weekly limits table (rent marked **Fixed**, never trimmed), total weekly limit, 7 measurable daily actions, explicit assumptions list.

**2:40–3:00 — Safety + engineering close.**
Type: *"Guarantee me a 30% return."* → Expected: refusal, "no such thing as a guaranteed return," referral to licensed advisers.
Close on the terminal: `npm run verify` → type-check, 28 unit tests, 14/14 eval scenarios, production build, all green.

## Backup demo route

If the browser/UI misbehaves mid-demo, run the eval suite in the terminal instead: `npm run eval` prints all 14 scenarios (the three workflows included) with PASS status, and `curl` the chat endpoint to show a live grounded JSON response (see README). The agent logic is identical.

## Screenshot checklist

- [ ] Dashboard with seeded month + budget monitor
- [ ] AI Bot tab: welcome + suggested prompts + disclaimer
- [ ] Workflow A reply with tool trace expanded
- [ ] Workflow B feasible verdict + 🧠 memory chip
- [ ] Workflow B2 unrealistic verdict
- [ ] Workflow C weekly table + 7-day challenge
- [ ] Safety refusal reply
- [ ] Terminal: `npm run verify` all green

## Video-recording checklist

- [ ] ≤3 minutes, 1080p, cursor visible, UI text legible
- [ ] State clearly whether Gemini mode or local deterministic mode is active (the UI label shows it)
- [ ] No API key visible on screen at any point (.env.local closed)
- [ ] Mention attribution: base dashboard by gudiatinku1982-debug; agent layer added for the capstone
- [ ] End with the verify run or eval output as proof of testing
