# API Specification — Mess Gap

All endpoints are served under `/api` and documented formally in [openapi.yaml](openapi.yaml).

## Key Endpoints
- `GET /api/health` — Health check (`status`, `demoMode`, `swiggyMcpEnabled`, `timestamp`).
- `POST /api/session/bootstrap` — Creates or resumes an anonymous student session cookie (`mg_session`).
- `POST /api/session/onboarding` — Saves student profile, preferences, and opt-in consent.
- `GET /api/profile` | `PUT /api/profile` — Read or update student profile.
- `GET /api/mess-menu` — List mess menus (optional `?day=Monday`).
- `POST /api/mess-menu/items` | `PUT /api/mess-menu/items/:itemId` | `DELETE /api/mess-menu/items/:itemId` — Mess menu item CRUD.
- `POST /api/skips` | `GET /api/skips` — Log and list meal skips.
- `GET /api/food/discover` — Filter food by `budget`, `cuisine`, `dietary`, `mealType`, `q`.
- `GET /api/food/restaurants/:id` — Restaurant details and menu.
- `GET /api/cart` | `POST /api/cart/items` | `PATCH /api/cart/items/:itemId` | `POST /api/cart/coupon` | `DELETE /api/cart` — Cart operations.
- `POST /api/orders` — Place order (requires `confirmedByUser: true`).
- `GET /api/orders` | `GET /api/orders/:id` | `POST /api/orders/:id/advance` — Order history and simulated status progression.
- `GET /api/swiggy/status` | `POST /api/swiggy/oauth/start` | `GET /api/swiggy/oauth/callback` | `POST /api/swiggy/disconnect` — Swiggy MCP boundary.
- `GET /api/privacy/summary` | `PUT /api/privacy/consent` | `POST /api/privacy/feedback` | `GET /api/privacy/export` | `DELETE /api/privacy/account` — Privacy & data rights.
