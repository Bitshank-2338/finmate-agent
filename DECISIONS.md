# DECISIONS.md — FinMate Agent

## D1 — Build on the existing Express + Gemini server, no rewrite
- **Context:** Repo already has a working Express server with Gemini function calling (3 tools), retry/fallback logic, and a polished React UI.
- **Alternatives:** Rewrite to Next.js/Supabase per global stack preferences; move agent client-side.
- **Reason:** Deadline proximity; the existing architecture already satisfies "server-side Gemini key" security and has a working tool loop foundation. A rewrite risks breaking the demo for zero judging upside.
- **Consequences:** Global Nexora stack conventions (Next.js/Supabase) intentionally not applied; kept repository's own conventions.

## D2 — Deterministic tools in a shared, testable module
- **Context:** Tool logic (search, category analysis, projections) is inlined in server.ts and untestable.
- **Alternatives:** Leave inline; test via HTTP only.
- **Reason:** Capstone judging + prompt requires deterministic, tested calculations. Extracting to `src/agent/tools.ts` lets both the server and a Node test runner import identical logic.
- **Consequences:** server.ts becomes thinner; tests don't need a running server or API key.

## D3 — Multi-turn agent loop with bounded iterations
- **Context:** Existing loop is single-pass (tools → one synthesis call, tool output injected as user message).
- **Alternatives:** Keep single-pass; full autonomous planner.
- **Reason:** Multi-step execution is a core agent requirement. A bounded loop (max 4 tool rounds) with proper `functionResponse` parts is the smallest correct implementation.
- **Consequences:** Slightly more Gemini calls per complex query; capped for cost/latency.

## D4 — Memory = user profile persisted client-side, passed in requests
- **Context:** App is offline-first localStorage; no DB.
- **Alternatives:** Server-side session store; vector memory.
- **Reason:** Prompt says use existing storage approach; lightweight profile (income, savings goal, target date, priorities) in localStorage + a `rememberUserProfile` tool that returns profile updates to persist client-side is reliable and honest.
- **Consequences:** Memory is per-browser. Documented as a limitation.

## D5 — Keep USD as display currency
- **Context:** Mission text uses ₹ examples; existing app, demo data, stock features are USD.
- **Alternatives:** Convert everything to ₹.
- **Reason:** Changing currency touches every component for zero functional gain; agent handles any numeric goal regardless of symbol.
- **Consequences:** Demo prompts use $ amounts.

## D6 — Kaggle requirements sourced from search, labeled as assumptions
- **Context:** Competition page is JS-rendered; WebFetch returns only the page title (tried / and /overview).
- **Reason:** Prompt forbids fabricating rules.
- **Consequences:** CAPSTONE_CHECKLIST.md separates verified facts from assumptions based on the Google/Kaggle "5-Day AI Agents Intensive" course structure.

## D7 — Honest branding: "educational guidance, not financial advice"
- **Context:** Existing fallback engine asserts investment recommendations (ETFs, HYSA, crypto caps) with confident language; header claims "SECURE LOCAL STORAGE ENGINE".
- **Reason:** Capstone safety criteria + basic responsibility. Client-side AES with a hardcoded fallback key is obfuscation, not security.
- **Consequences:** Added visible disclaimer, softened guarantees, documented storage honestly.

## D8 — Standardize on INR with Indian digit grouping (supersedes D5)
- **Context:** Finalization directive: the product targets Indian students and young earners; mixed $ display undermined the story.
- **Alternatives:** Keep USD (D5); per-user currency setting.
- **Selected:** Shared `agent/currency.ts` formatter (₹, en-IN lakh grouping), realistic INR fixtures, full recalculation of tests/evals (no blind string replace); the stock-portfolio module keeps its own multi-currency unifier with USD-quoted demo holdings explicitly labeled.
- **Reason:** Consistency where the agent operates; avoiding fake FX conversion in the investments module.
- **Consequences:** All fixture math changed (income ₹26,000 / expenses ₹15,000 / surplus ₹11,000); US-specific advice localized to EPF/PPF/NPS/ELSS.
- **Verification:** 32/32 unit tests (incl. formatter), 17/17 evals, browser sweep found no stray $ amounts.

## D9 — Agent mode must be visible; fallback is never silent
- **Context:** Deterministic fallback could be mistaken for the AI agent.
- **Alternatives:** Per-message label only (previous state); disable fallback entirely.
- **Selected:** `GET /api/agent-mode` + permanent chat-panel banner (green "Gemini Agent Mode" / amber "Local Deterministic Fallback" with explanation), flipped per-response on runtime failures; startup logs state the mode.
- **Reason:** Honesty requirement; fallback stays valuable for offline demos without misrepresentation.
- **Verification:** Endpoint curl + browser automation confirmed banner text in fallback mode.

## D10 — Gemini live verification marked BLOCKED, not simulated
- **Context:** No GEMINI_API_KEY exists in the build environment; the loop requires real-mode verification.
- **Alternatives:** Mock Gemini responses and claim verification; skip silently.
- **Selected:** Structural verification only + a precise manual checklist (MANUAL_SUBMISSION_STEPS.md §1); terminal state PARTIAL — GEMINI VERIFICATION REQUIRED.
- **Reason:** Never fabricate test results.
- **Consequences:** User must run the checklist with their key before recording the video.
