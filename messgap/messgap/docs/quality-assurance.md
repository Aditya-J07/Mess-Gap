# Quality Assurance — Mess Gap

## Testing Strategy
1. **Database Tests (`tests/database.test.ts`):** Verifies schema migrations, foreign keys (`PRAGMA foreign_keys = ON`), idempotent seeding, persistence across DB restarts, and cascade deletion.
2. **Swiggy MCP Boundary Tests (`tests/swiggy.boundary.test.ts`):** Verifies default disabled state, rejection of unauthenticated tool calls, and PKCE S256 URL generation.
3. **API Integration & E2E Demo Journey Tests (`tests/api.integration.test.ts`):** Tests `/api/health`, session bootstrap, onboarding, mess menu CRUD, skip meal with ₹150 budget, food discovery filters, cart & coupon math, rejection of unconfirmed orders, confirmed order placement & tracking progression, cross-user isolation, JSON export, and permanent deletion.
4. **Static Analysis:** `npm run typecheck` (server + client) and `npm run lint` (ESLint).
5. **Production Build Verification:** `npm run build` + live `npm start` health check and SPA route check.
