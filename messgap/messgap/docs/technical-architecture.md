# Technical Architecture — Mess Gap

## 1. Modular Monolith Overview
Mess Gap runs as a **single Node.js / Express Web Service** serving both the REST API (`/api/*`) and the production-built React SPA (`dist/public`).

```
Browser (React 19 + Vite + Tailwind + React Router)
   │  Relative HTTP/JSON (/api/*) + HTTP-only cookie (mg_session)
   ▼
Express Server (Node.js + TypeScript)
   ├── Security Middleware (Helmet CSP, Rate Limit, Cookie Parser, Zod)
   ├── Session Middleware (HMAC-SHA256 session lookup)
   ├── REST API Router (/api/*)
   ├── Providers
   │     ├── DemoFoodProvider (SQLite-backed simulated catalog, cart, orders)
   │     └── SwiggyFoodProvider (OAuth 2.1 PKCE + JSON-RPC 2.0 MCP boundary)
   └── Static SPA Server (dist/public + fallback for client routes)
   │
   ▼
SQLite (better-sqlite3, WAL mode, Foreign Keys ON)
   ├── Local: ./data/mess-gap.sqlite
   └── Production (Render): /var/data/mess-gap.sqlite
```

## 2. Swiggy Food MCP Boundary
- **Endpoint:** `https://mcp.swiggy.com/food` (JSON-RPC 2.0 over HTTPS).
- **Auth:** OAuth 2.1 with PKCE (`S256`) via `https://mcp.swiggy.com/auth/authorize` and `/auth/token`.
- **Default State:** `DEMO_MODE=true`, `SWIGGY_MCP_ENABLED=false`. Tokens are stored strictly on the backend and never sent to the browser.
