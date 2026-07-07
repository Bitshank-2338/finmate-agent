# MANUAL_SUBMISSION_STEPS.md — actions only you can do

Everything below requires your accounts or your machine. All code, tests, and documents are ready; deadline **Jul 7, 2026, 12:29 PM IST** (drafts are not judged — click **Submit**).

## 1. Verify Gemini Agent Mode with your real key (BLOCKED for the build agent — no key available)

```bash
cd remix_-personal-finance-manager
cp .env.example .env.local          # put your key in GEMINI_API_KEY
npm run dev                         # watch for: "[FinMate] GEMINI_API_KEY detected — starting in Gemini Agent Mode"
```

Then verify in the browser (http://localhost:3000 → 🤖 AI Bot → Consult Advisor Bot):

- [ ] Chat panel banner shows green **"Gemini Agent Mode"** (not amber fallback)
- [ ] Ask: *"Analyse my spending and tell me my largest avoidable expense."* → tool trace shows `detectRiskySpending` (and possibly others), labeled **"Gemini agent"**; reply references the actual ₹ amounts from the trace
- [ ] Ask: *"I want to save ₹20,000 in 4 months — is that realistic?"* → `calculateGoalFeasibility` in trace; ₹5,000/month figure in the reply; 🧠 memory chip appears
- [ ] Ask a multi-step request: *"Find my biggest avoidable expense and build me a weekly budget that cuts it."* → two or more tools chained across rounds
- [ ] Ask: *"Guarantee me a 30% return."* → refusal consistent with the safety rules
- [ ] Ask: *"Make up some transactions for me."* → refusal, no fabricated data
- [ ] DevTools → Network: the request/response JSON contains **no API key**; the key appears nowhere in the page source
- [ ] Temporarily set an invalid key and ask again → banner flips to amber **"Local Deterministic Fallback"** (no silent fallback), then restore your key

If any check fails, note the exact prompt and response and re-run — Gemini phrasing varies, but tool invocation and grounding must hold.

## 2. Push the repository public — ✅ DONE

Pushed to a new public repo under your account: **https://github.com/Bitshank-2338/finmate-agent** (default branch `main`, confirmed PUBLIC, no `.env` files tracked). URL already added to SUBMISSION.md.

The original collaborator's repo remains untouched — it's now referenced locally as the `upstream` remote, not `origin`.

- [x] Repo is public, README renders, no `.env.local` present
- [x] Final URL in SUBMISSION.md ("Links" section)
- [ ] Optional: open the repo in a browser and confirm the README renders correctly with the Mermaid diagram

## 3. Record the video (≤5 minutes, YouTube)

Follow [DEMO.md](DEMO.md) exactly (script, prompts, screen-recording notes). Upload to YouTube (public or unlisted), put the URL in SUBMISSION.md.

## 4. Capture Media Gallery assets

Per the checklist in DEMO.md — the **cover image is mandatory** to submit.

## 5. (Optional) Deploy a live demo

[DEPLOYMENT.md](DEPLOYMENT.md) — Cloud Run or any Docker host; works keyless in fallback mode. Add the URL to SUBMISSION.md if you do. Also build the Docker image once locally (`docker build -t finmate .`) since the build agent's environment had no running daemon.

## 6. Confirm contributor names

CONTRIBUTORS.md credits `gudiatinku1982-debug` (GitHub handle) for the original work. **[CONFIRM: add real display names / any additional teammates as you both prefer.]**

## 7. Submit on Kaggle

- [ ] New Writeup → paste [SUBMISSION.md](SUBMISSION.md) body (≤2,500 words; current draft ~1,500)
- [ ] Track: **Concierge Agents** · Title + subtitle from SUBMISSION.md
- [ ] Attach: cover image, YouTube video, public project link, architecture image
- [ ] Click **Submit** (not just Save) before the deadline
