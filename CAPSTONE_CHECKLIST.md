# CAPSTONE_CHECKLIST.md — FinMate Agent

## Kaggle requirement traceability

**Access note (honest):** The competition page (https://www.kaggle.com/competitions/vibecoding-agents-capstone-project) is JavaScript-rendered; direct fetches from this environment return only the page title. Items marked **[VERIFIED]** come from Kaggle/Google pages accessible via search (Kaggle rules boilerplate, Google blog announcement); items marked **[ASSUMED]** are inferred from the prior "Agents Intensive — Capstone Project" competition and MUST be re-checked against the live page by the submitter before submitting.

| Requirement | Source | Evidence | Status |
|---|---|---|---|
| Build an agent that solves a real-world problem [VERIFIED — Google blog] | blog.google announcement | 3 tool-driven workflows, 8 tools, multi-turn loop | ✅ Done |
| Submission = Kaggle Writeup (what/why/how) [VERIFIED — hackathon writeup format] | Kaggle writeups pages | SUBMISSION.md ready to paste | ✅ Done |
| Judged by sponsor rubric on competition website [VERIFIED — rules boilerplate] | Kaggle rules | Rubric text not fetchable here — **submitter must re-check live page** | ⚠️ Manual check |
| Public repo link [ASSUMED] | prior capstones | Repo + full docs | ✅ Done (push required) |
| Demo video [ASSUMED, often bonus] | prior capstones | DEMO.md 3-min script + checklists | ⚠️ User records |
| Course agent concepts [ASSUMED] | course structure | Tool use, multi-step, memory, transparency, evals, safety | ✅ Done |

## Mandatory build criteria (from build-loop prompt)

- [x] Repository fully audited (CAPSTONE_STATE.md)
- [x] Existing app installs and starts (`npm install`, `npm run dev` → 200 OK)
- [x] Production build passes (`npm run build` — chunk-size warning only, documented)
- [x] No real API keys committed (tree + history grepped; .gitignore + .env.example added)
- [x] ≥3 agent workflows end-to-end — verified via API (curl), UI (browser automation), and eval suite
- [x] Agent uses real tool outputs (skillsExecuted trace; grounding asserted in evals #1,3,4,6)
- [x] Core calculations deterministic and tested (28 unit tests incl. closed-form annuity check)
- [x] Missing/invalid data handled (evals #7, #8, #14; unit tests)
- [x] Financial safety constraints visible and functional (UI disclaimer verified in browser; evals #9, #11, #12)
- [x] ≥10 evaluation scenarios executed (14/14 PASS — EVALUATION_RESULTS.md)
- [x] Blocking test failures resolved (`npm run verify` fully green)
- [x] Root README complete
- [x] Kaggle-ready SUBMISSION.md
- [x] ARCHITECTURE.md + DEMO.md
- [x] CONTRIBUTORS.md credits gudiatinku1982-debug (plus README/SUBMISSION attribution)
- [x] Known limitations documented honestly (README)
- [x] CAPSTONE_STATE.md final evidence

## Agent capability checklist

- [x] Goal interpretation (system prompt + workflow routing; local intent router)
- [x] Tool selection (Gemini function calling over 8 declarations; deterministic router fallback)
- [x] Multi-step execution (bounded 4-round multi-turn loop with functionResponse turns)
- [x] Observation & synthesis (grounded replies; never claims un-run tools — eval #7)
- [x] Memory (rememberUserProfile → localStorage profile → system prompt; eval #13, UI chip verified)
- [x] Transparency (tool trace w/ args, results, error status, agent-mode label)
- [x] Failure handling (missing data, invalid inputs, unknown tools, Gemini outage → local agent, missing key)

## Tools checklist — all implemented, validated, tested

- [x] searchTransactions · analyzeCategoryBudget · projectSavingsGrowth (hardened + extracted)
- [x] calculateGoalFeasibility · createWeeklyBudgetPlan · detectRiskySpending · summarizeFinancialHealth · rememberUserProfile (new)

## Security checklist

- [x] .gitignore (node_modules, dist, .env*)
- [x] .env.example with honest notes
- [x] Gemini key server-side only; no secrets in git history
- [x] Honest storage/security claims (branding fixed: no "SECURED" overclaims; obfuscation documented)

## Remaining manual steps for the submitter

1. Re-check the live Kaggle page rubric/fields; adapt SUBMISSION.md accordingly.
2. Push the repo (branch `capstone/finmate-agent`) to GitHub; put the final URL in SUBMISSION.md.
3. Record the 3-minute video per DEMO.md; add the link.
4. (Optional) Set GEMINI_API_KEY locally to demo Gemini mode.
