# Risk Register — Mess Gap

| ID | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R-1 | Accidental or unauthorized order placement | Low | High | Backend Zod `confirmedByUser: z.literal(true)` + UI confirmation checkbox; never auto-places orders. |
| R-2 | SQLite data loss on container restart | Medium | High | Render Starter persistent disk mounted at `/var/data`; idempotent migrations never reset user data. |
| R-3 | Swiggy MCP credentials unavailable | High | Low | `DEMO_MODE=true` & `SWIGGY_MCP_ENABLED=false` by default; full simulated catalog, cart, and order tracking. |
| R-4 | Misinterpretation of exploratory survey or unverified hygiene reports | Medium | Medium | Explicit research disclaimers in UI and docs; meal feedback kept strictly private, never published. |
| R-5 | Cross-user session access | Low | High | HMAC-SHA256 hashed HTTP-only cookie (`mg_session`) and `student_id` scoping on all DB queries. |
