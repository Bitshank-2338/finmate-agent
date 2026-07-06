# DEMO.md — FinMate (5-minute video script)

Video is required (≤5 minutes, published to YouTube, attached to the Writeup's Media Gallery). Structure follows the judging rubric: problem → why agents → architecture → live workflows → course concepts → evaluation → close.

## Screen-recording setup (before recording)

1. `cd remix_-personal-finance-manager && npm install && npm run dev` → http://localhost:3000 in a **fresh browser profile** (clean localStorage auto-seeds the INR demo ledger for the current month).
2. **Gemini mode strongly preferred for the video:** set `GEMINI_API_KEY` in `.env.local` and confirm the chat banner shows green **"Gemini Agent Mode"**. If you must record without a key, the amber **"Local Deterministic Fallback"** banner appears — then say so on camera honestly; do not present fallback replies as Gemini output.
3. Tabs ready: the app · ARCHITECTURE.md diagram · a terminal · `Dockerfile` in an editor.
4. **`.env.local` closed — no key visible at any point.** Record 1080p, cursor visible.

## Script with narration (≈5:00)

### 0:00–0:35 — Problem
Show the dashboard (INR figures).
> "Students and young earners in India make their most formative money decisions with the least support. Chatbots invent numbers. Dashboards can't answer 'can I actually save twenty thousand rupees by November?' And financial data is too sensitive to ship to someone's database. FinMate fixes all three."

### 0:35–1:00 — Why an agent
> "'Can I save ₹20,000 in four months?' isn't one AI completion — it's read the ledger, compute the surplus, compare, plan. FinMate is an agent: Gemini interprets the goal and picks tools; deterministic, unit-tested tools do every calculation; and the reply is grounded in tool outputs you can audit on screen."

### 1:00–1:30 — Architecture
Show the ARCHITECTURE.md diagram.
> "A stateless Express server; all data stays in the browser. A bounded multi-turn Gemini function-calling loop over eight validated tools. The same tool registry powers three consumers: the Gemini loop, an honestly-labeled offline fallback, and an MCP server. A memory tool persists goals; a safety layer guards every response."

Point at the chat-panel **mode banner**: "Gemini Agent Mode — and if Gemini ever drops, this flips to an amber fallback banner. Never a silent fallback."

### 1:30–3:30 — Live workflows
Open **🤖 AI Bot** → **Consult Advisor Bot**. Point at the disclaimer.

**A — Spending analysis.** Click: *"Analyse my spending and tell me my largest avoidable expense."*
> "Watch the tool trace: detectRiskySpending and summarizeFinancialHealth ran against my real ledger — Entertainment, ₹1,500, with the exact transactions as evidence, and one achievable action. Neutral language — no shaming."

**B — Goal feasibility + memory.** Type: *"I want to save ₹20,000 in 4 months — is that realistic?"*
> "calculateGoalFeasibility: ₹5,000 a month needed, about 45% of my actual surplus — feasible. And the goal is now remembered — see the memory chip."

Type: *"Can I save ₹5,00,000 in 2 months?"*
> "Honesty matters: currently unrealistic, with a computed 46-month alternative instead of false encouragement."

**C — Weekly budget + challenge.** Click: *"Create a weekly budget plan and a 7-day savings challenge."*
> "Per-category weekly limits — rent is fixed and never trimmed — plus a seven-day challenge and every assumption stated."

### 3:30–4:15 — Three course concepts
**MCP server.** Terminal: `npm run mcp:test`
> "The same eight tools are exposed over the Model Context Protocol. This smoke test is a real MCP client: lists the tools, verifies the goal math, checks the error path and session memory."

**Security.** Flash `.env.example` + the disclaimer + the tool trace.
> "The Gemini key lives only in server environment variables — never in the browser or the repo. Every tool validates its inputs, tool names are allow-listed, rounds are bounded, and the user's financial data never leaves their browser."

**Deployability.** Flash the Dockerfile + DEPLOYMENT.md.
> "One stateless container with a health probe and PORT support — and because fallback mode needs zero secrets, you can deploy a public demo with no credentials at all."

### 4:15–4:40 — Evaluation
Terminal: `npm run verify` (pre-run so it scrolls fast).
> "One pipeline: type-check, thirty-two unit tests including closed-form math verification, seventeen end-to-end agent scenarios covering safety and failure cases, four MCP checks, and the production build. All green."

*(Only quote these numbers after reproducing them on your machine.)*

### 4:40–5:00 — Close
> "FinMate turns a ledger into honest, grounded financial coaching for the people who need it earliest. Next: UPI statement import, multi-month trends, and regional languages. Base dashboard by my collaborator; agent layer vibe-coded for this capstone — tested, transparent, and reproducible."

## Backup demo plan

If the UI misbehaves mid-recording: `npm run eval` prints all 17 scenarios (the three workflows included) with PASS status, and `npm run mcp:test` shows live tool behavior — identical logic to the UI path. Record those instead and show the UI in screenshots.

## Media Gallery checklist (required assets)

- [ ] **Cover image (required to submit):** AI Bot screenshot with mode banner + tool trace visible
- [ ] Architecture diagram image (export the mermaid from ARCHITECTURE.md or README)
- [ ] Workflow A/B/C screenshots (tool traces expanded, ₹ figures visible)
- [ ] Unrealistic-goal verdict screenshot
- [ ] Safety refusal screenshot
- [ ] `npm run verify` green terminal screenshot
- [ ] **YouTube video attached**

## Video checklist

- [ ] ≤5:00 · 1080p · UI text legible · published to YouTube
- [ ] Mode banner visible; Gemini vs fallback stated honestly
- [ ] Rubric beats covered: problem / why agents / architecture / demo / build+concepts
- [ ] MCP test, security posture, Dockerfile/deploy docs shown on screen
- [ ] No API keys on screen
- [ ] Attribution mentioned (base dashboard by gudiatinku1982-debug)
