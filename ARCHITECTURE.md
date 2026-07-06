# ARCHITECTURE.md — FinMate Agent

## System overview

```mermaid
flowchart LR
    subgraph Browser["Browser (all user data lives here)"]
        UI[React 19 SPA<br/>Dashboard · Ledger · AI Bot tab]
        LS[(localStorage<br/>transactions · budget ·<br/>investments · agent memory)]
        UI <--> LS
    end

    subgraph Server["Express server (server.ts)"]
        API["/api/financial-advice/chat"]
        LOOP[Bounded multi-turn<br/>agent loop]
        ROUTER[Local deterministic<br/>agent router]
        TOOLS[agent/tools.ts<br/>8 deterministic tools]
        API --> LOOP
        API --> ROUTER
        LOOP --> TOOLS
        ROUTER --> TOOLS
    end

    GEMINI[Gemini 3.5 Flash<br/>function calling<br/>server-side key only]

    UI -- "messages + ledger +<br/>budget + userProfile" --> API
    LOOP <--> GEMINI
    API -- "reply + skillsExecuted +<br/>memoryUpdates + agentMode" --> UI
```

Key property: **the request carries the full context** (transactions, budget, month, user profile) and the response carries the full trace (tools executed, memory updates, agent mode). The server holds no user state; the browser owns all data.

## Agent execution sequence (Gemini mode)

```mermaid
sequenceDiagram
    participant U as User
    participant UI as AIBot.tsx
    participant S as Express /chat
    participant G as Gemini 3.5 Flash
    participant T as tools.ts

    U->>UI: "Can I save ₹20,000 in 4 months?"
    UI->>S: messages + ledger + budget + userProfile
    S->>G: history + system prompt (safety rules, memory) + 8 tool declarations
    loop up to 4 tool rounds
        G-->>S: functionCall(s) e.g. calculateGoalFeasibility{2000, 4}
        S->>T: executeTool(name, args, ctx)
        T-->>S: {ok, data} or {ok:false, error, hint}
        S->>G: functionResponse(result)
    end
    G-->>S: final grounded text
    S-->>UI: reply + skillsExecuted[] + memoryUpdates + agentMode
    UI->>UI: render reply + tool trace + persist memory to localStorage
```

Without `GEMINI_API_KEY` (or when Gemini errors after retries), the same request is handled by `agent/local-agent.ts`: regex/keyword intent routing → identical `executeTool` calls → deterministic markdown reply.

## Agent-mode visibility (no silent fallback)

- `GET /api/agent-mode` reports the active mode (`gemini` | `local`) with a user-facing explanation; the chat panel renders a permanent banner: green **"Gemini Agent Mode"** or amber **"Local Deterministic Fallback"** ("Gemini is unavailable, so FinMate is using a deterministic local workflow. Core financial tools remain functional, but language-model reasoning is disabled.").
- Every chat response also carries `agentMode`; if a mid-session Gemini failure is answered by the local agent, the banner flips immediately.
- `GET /api/health` (`{status, mode}`) serves deployment probes.
- Startup logs state the active mode explicitly; the key value itself is never logged.

All ledger amounts are INR, formatted with Indian digit grouping by the shared `agent/currency.ts` formatter (₹5,000 · ₹1,25,000).

## Tool boundaries

| Tool | Responsibility | Inputs validated |
|---|---|---|
| searchTransactions | Keyword/category ledger search | non-empty query, ledger present |
| analyzeCategoryBudget | One category vs. budget for the active month | category string, budget ≥ 0, month has data |
| projectSavingsGrowth | Compound-growth projection | contribution > 0, 0 < years ≤ 60, 0 ≤ return ≤ 15% |
| calculateGoalFeasibility | Goal verdict: feasible/difficult/unrealistic | amount > 0, 0 < months ≤ 600, income/expense data available |
| createWeeklyBudgetPlan | Weekly category limits + 7-day challenge | expense data present; fixed categories never trimmed; trim cap 30% |
| detectRiskySpending | Overspend flags + largest avoidable expense | month has transactions |
| summarizeFinancialHealth | Monthly income/expense/savings-rate summary | month has transactions |
| rememberUserProfile | Merge validated durable facts into memory | numeric bounds, typed fields only |

All tools return `{ok: true, data}` or `{ok: false, error, hint}` — errors are structured data the loop reports, never exceptions. Malformed ledger rows (bad amounts/dates/types) are filtered before any computation.

## Memory / storage design

- **Financial data:** browser localStorage via `CryptoStorage` (AES via crypto-js with a bundled fallback key — this is obfuscation, not security; documented honestly).
- **Agent memory:** `pfm_user_profile` in localStorage (income, savings target + months, weekly limit, priorities, notes). Sent with every chat request; updated when the agent calls `rememberUserProfile`; shown as a 🧠 chip in the chat header with a one-click ✕ to clear it. Per-browser by design — no server storage, no cross-user exposure.
- **Chat history:** per-session in localStorage with multi-session management.

## Failure handling

| Failure | Behaviour |
|---|---|
| No GEMINI_API_KEY | Local deterministic agent handles workflows; honest "Local deterministic agent" label |
| Gemini 429/503/network | Retry with backoff → model fallback chain → local agent → keyword advisor |
| Tool gets invalid args (from model or user) | Structured error with hint returned into the loop; surfaced in tool trace |
| Unknown tool name invented by model | `{ok:false, error:"Unknown tool"}` — no crash |
| Empty/missing ledger month | Tools fail honestly with recoverable next step ("log transactions or load demo data") — numbers are never invented |
| Impossible savings goal | "Currently unrealistic" verdict + computed achievable timeline |
| Malformed model output / empty response | Fallback reply text; HTTP errors surface a retry UI in the chat |
