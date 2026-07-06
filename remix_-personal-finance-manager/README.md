# FinMate Agent — application package

This folder contains the FinMate Agent application (originally a Google AI Studio project, "Mrtika", by [gudiatinku1982-debug](https://github.com/gudiatinku1982-debug)).

**Full project documentation lives at the repository root:** see [../README.md](../README.md), [../ARCHITECTURE.md](../ARCHITECTURE.md), [../DEMO.md](../DEMO.md).

## Run locally

**Prerequisites:** Node.js 18+

```bash
npm install

# Optional — enables Gemini agent mode (the app fully works without it):
cp .env.example .env.local   # put your key in GEMINI_API_KEY (never commit it)

npm run dev        # http://localhost:3000
```

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Dev server (Express + Vite middleware) on port 3000 |
| `npm run lint` | TypeScript type-check |
| `npm test` | Unit tests for the 8 agent tools |
| `npm run eval` | 14 end-to-end agent evaluation scenarios |
| `npm run verify` | lint + test + eval + production build |
| `npm run build` / `npm start` | Production build / serve |

View the original app in AI Studio: https://ai.studio/apps/b7cbaefd-659d-4e8a-8927-f9762e7715de
