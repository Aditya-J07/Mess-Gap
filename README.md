# Mess Gap

**Tagline:** *Know the meal. Choose your Plan B.*  
*Concept prototype for Swiggy Food for Thought 2.0.*

Mess Gap is a student-focused food discovery web application for college hostel and PG students. It lets students view or customize their mess menu, log a meal skip with a reason and budget (`₹100`, `₹150`, `₹200`, `₹250`, or custom), discover affordable alternatives, manage a cart, and track simulated (or optional authenticated Swiggy MCP) orders—always keeping the student in full control.

## Quick Start (Local)

No `.env` file or external database is required for Demo Mode.

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend (Express + SQLite): `http://localhost:3000`
- Local SQLite database: `./data/mess-gap.sqlite` (auto-initialized on startup)

## Scripts

- `npm run dev` — Run Express API and Vite dev server concurrently
- `npm run build` — Build React frontend (`dist/public`) and TypeScript backend (`dist/server`)
- `npm start` — Run production Express server serving both `/api` and the React SPA
- `npm run lint` — Run ESLint across server, client, and tests
- `npm run typecheck` — Run TypeScript typechecking for server and client
- `npm test` — Run Vitest test suite (unit, database, privacy, Swiggy boundary, and E2E API tests)

## Deployment on Render (Single Web Service)

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint**, connect your repository, and confirm `render.yaml`.
3. Render provisions **one Web Service** (`starter` plan, ~\$7/month + ~\$0.25/GB/month for the 1 GB persistent disk at `/var/data`) so SQLite data survives restarts and redeployments.

See [docs/deployment-runbook.md](docs/deployment-runbook.md) for full details.

## Research & Prototype Disclaimer

- Exploratory campus findings referenced in the app are based on **63 actual student responses** (31/63 report skipping meals ≥ 3–4×/week; 49/63 report moderate/definite taste or quality concerns; 34/63 report minor/definite hygiene concerns; median alternative spend ₹135, mean ~₹140.48). These are exploratory self-reported campus findings, not nationally representative results, and hygiene reports are not verified incidents.
- Mess Gap is a **concept prototype for Swiggy Food for Thought 2.0**, not an official Swiggy product. Live Swiggy MCP is disabled by default (`SWIGGY_MCP_ENABLED=false`).
