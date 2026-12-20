# Implementation & Rollout Plan

## Phase 1: Core Foundation (Completed)
- Modular monolith setup (React + Vite + Express + SQLite).
- Automated migrations and idempotent demo catalog seeding.
- Anonymous HTTP-only session bootstrap and onboarding.

## Phase 2: Mess Menu & Skip Flow (Completed)
- Weekly mess menu CRUD API and UI.
- Skip Meal modal with reason selection and `₹100/150/200/250`/custom budget.

## Phase 3: Discovery, Cart & Checkout (Completed)
- `DemoFoodProvider` with multi-filter discovery and restaurant detail pages.
- Persistent SQLite cart, coupon calculation, and explicit-confirmation checkout.

## Phase 4: Tracking & Swiggy MCP Boundary (Completed)
- Simulated order status progression and tracking timeline.
- `SwiggyFoodProvider` implementing OAuth 2.1 PKCE and JSON-RPC 2.0 MCP boundary (disabled by default).

## Phase 5: Security, Testing & Render Deployment (Completed)
- Vitest unit, database, privacy, Swiggy boundary, and E2E API integration tests.
- `render.yaml` single-service Blueprint with `/var/data` persistent disk.

## Campus Pilot & Go/No-Go Criteria (Future Plan)
- **Pilot Target:** 50–100 volunteer hostel/PG students at one campus for 2 weeks.
- **Go/No-Go:** Zero unconfirmed orders, `< 300ms` p95 API latency, 100% data export/delete reliability, and explicit Swiggy MCP OAuth approval before enabling live ordering.
