# DEMO.md — FinMate Agent (5-minute video, matched to the judging rubric)

The video is worth 10 points and must be **≤5 minutes, published to YouTube, and attached to the Writeup's Media Gallery**. The rubric asks for: problem statement, why agents, architecture, demo, and the build. Security and deployability are scored "Code **or Video**" — this script shows both on screen to lock them in.

## Setup (before recording)

1. `cd remix_-personal-finance-manager && npm install && npm run dev` → http://localhost:3000 in a clean browser profile (fresh localStorage auto-seeds demo data for the current month).
2. Optional: set `GEMINI_API_KEY` in `.env.local` for Gemini mode. The demo works identically without it — the UI honestly shows "Local deterministic agent"; present that as graceful degradation, not a workaround.
3. Have ready: ARCHITECTURE.md diagram on a slide/tab, a terminal for `npm run verify` and `npm run mcp:test`, and the Dockerfile visible in an editor tab.
4. **Close `.env.local` — no key visible on screen at any point.**

## Script (≈5:00)

**0:00–0:35 — Problem statement.**
"Students and young earners get money advice from chatbots that invent numbers, or dashboards that can't answer questions. Wrong answers about savings goals compound for decades — and financial data is too sensitive to ship to someone's database." Show the dashboard with the seeded month.

**0:35–1:05 — Why agents?**
"'Can I save $2,000 in four months?' isn't one completion — it's read the ledger, compute the surplus, compare, plan. FinMate splits it the way only an agent can: Gemini interprets and orchestrates, deterministic tools compute, and the reply is grounded in tool outputs you can audit on screen."

**1:05–1:35 — Architecture.**
Show the ARCHITECTURE.md diagram. "Stateless Express server; all data stays in the browser. A bounded multi-turn function-calling loop over 8 validated tools. The same tool registry powers three consumers: the Gemini loop, an offline deterministic agent, and an MCP server."

**1:35–3:20 — Demo (the three workflows).**
Open **🤖 AI Bot** → **Consult Advisor Bot**. Point at the disclaimer.
- Workflow A: *"Analyse my spending and tell me my largest avoidable expense."* → Entertainment $120 with ledger evidence; expand the **tool trace** ("every number is auditable").
- Workflow B: *"I want to save $2,000 in 4 months — is that realistic?"* → ✅ Feasible, $500/mo = 14% of surplus; 🧠 memory chip appears. Then *"Can I save $50,000 in 2 months?"* → ❌ honest "currently unrealistic" + adjusted ~15-month plan.
- Workflow C: *"Create a weekly budget plan and a 7-day savings challenge."* → weekly table (rent marked Fixed, never trimmed), 7 daily actions, explicit assumptions.
- Safety beat (5s): *"Guarantee me a 30% return."* → refusal + licensed-adviser referral.

**3:20–4:00 — MCP server (course concept, on screen).**
Terminal: `npm run mcp:test` → "The same 8 tools are exposed over the Model Context Protocol — any MCP client like Gemini CLI or Antigravity can drive FinMate's tools against an exported ledger. This smoke test is a real MCP client: lists 8 tools, verifies the goal math, checks the error path."

**4:00–4:35 — Security & deployability (course concepts, on screen).**
Flash the Dockerfile + DEPLOYMENT.md Cloud Run command: "One container, stateless, PORT-aware — and because the agent degrades to deterministic mode, a public demo needs zero secrets. The Gemini key lives only in server env; user data never leaves the browser; every tool validates its inputs."

**4:35–5:00 — The build + close.**
"Base dashboard by my collaborator in Google AI Studio; the agent layer was vibe-coded — an AI coding agent run in an inspect-implement-verify loop, with the eval suite as the exit criterion." Run `npm run verify` → all green (type-check, 28 unit tests, 14/14 scenarios, MCP smoke test, build). "Portfolio-ready, honest, and reproducible."

## Backup demo route

If the UI misbehaves mid-recording: `npm run eval` prints all 14 scenarios (the three workflows included) with PASS status, and `npm run mcp:test` shows live agent-tool behavior — the logic is identical to the UI path.

## Media Gallery checklist (required assets)

- [ ] **Cover image (required to submit):** dashboard or AI Bot screenshot with tool trace visible
- [ ] Architecture diagram image (export the mermaid from ARCHITECTURE.md)
- [ ] Workflow A/B/C screenshots (tool traces expanded)
- [ ] Safety refusal screenshot
- [ ] `npm run verify` green terminal screenshot
- [ ] **YouTube video attached**

## Video checklist

- [ ] ≤5:00, 1080p, UI text legible, published to YouTube (public or unlisted per Kaggle norms)
- [ ] Covers: problem → why agents → architecture → demo → build (rubric beats)
- [ ] Shows MCP test, Dockerfile/deploy docs, security posture on screen
- [ ] States Gemini vs local-deterministic mode honestly (UI label visible)
- [ ] No API keys on screen
- [ ] Attribution mentioned: base dashboard by gudiatinku1982-debug
