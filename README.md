# Mess Gap

Mess Gap helps students record mess-meal skips, search live Swiggy Food options, review a live cart, and track orders. The main MCP mode uses only live Swiggy food data and remains the default. Users can explicitly open the existing isolated Demo Mode from the top-right button; its simulated restaurants, carts, and orders use a separate database and session.

Swiggy Food calls use the production MCP endpoint and official MCP SDK. The application does not claim production access until Swiggy has approved the integration and allowlisted its OAuth callback URL.

## Requirements

- Node.js 20.6 or newer and npm.
- A persistent local folder for SQLite (`./data` is created automatically).
- For live Swiggy use: Swiggy Builders Club production access, an allowlisted HTTPS OAuth callback, a Swiggy user account to complete Swiggy-hosted phone/OTP authentication, and at least one saved Swiggy delivery address.

## Local setup

```powershell
npm ci
Copy-Item .env.example .env
```

Set `SESSION_SECRET` and `SWIGGY_TOKEN_ENCRYPTION_KEY` in `.env` to independent, randomly generated secret values. Generate key material with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Use the generated value for `SWIGGY_TOKEN_ENCRYPTION_KEY`; generate a separate value for `SESSION_SECRET`. Do not commit `.env`. The token encryption key must remain stable across restarts because OAuth tokens are encrypted in SQLite. Changing it makes existing encrypted tokens unreadable and requires users to reconnect.

By default, live integration is disabled. The main app reports that state and offers Demo Mode only as an explicit user choice; it never silently substitutes demo data:

```dotenv
DEMO_MODE=false
SWIGGY_MCP_ENABLED=false
SWIGGY_MCP_ENDPOINT=https://mcp.swiggy.com/food
SWIGGY_OAUTH_BASE_URL=https://mcp.swiggy.com
SWIGGY_OAUTH_REDIRECT_URI=http://localhost:3000/api/swiggy/oauth/callback
```

Start the app:

```powershell
npm run dev
```

- Web app: `http://localhost:5173`
- API: `http://localhost:3000`
- Demo Mode: open the top-right **Demo Mode** button (served at `/demo`)
- SQLite database: `./data/mess-gap.sqlite`

To try Swiggy OAuth locally, set `SWIGGY_MCP_ENABLED=true` and restart. OAuth uses Swiggy's discovery metadata and Dynamic Client Registration; no Swiggy client secret is hardcoded or required by this application. Complete authentication on Swiggy's hosted page. Live tool calls require Swiggy to permit the account and service.

## Swiggy production access and approvals

Before enabling live orders in production, provide/obtain:

1. **Production access confirmation** from Swiggy Builders Club. Its go-live checklist requires production access confirmation after staging validation (the published guidance specifies at least 48 hours green in staging).
2. **Exact callback allowlisting** for the public HTTPS URL:
   `https://<your-render-host>/api/swiggy/oauth/callback`
   Swiggy does not allow wildcard redirect URLs. Contact [builders@swiggy.in](mailto:builders@swiggy.in) to request production access and callback allowlisting.
3. **A Swiggy account** for each end user to complete the hosted phone/OTP login and consent. Mess Gap does not collect those credentials.
4. **Deployment secrets**: a stable `SESSION_SECRET` and a separate stable `SWIGGY_TOKEN_ENCRYPTION_KEY`. Render generates these through `render.yaml`; do not share or commit them.

The documented flow uses OAuth 2.1 + PKCE, Swiggy OAuth discovery, and Dynamic Client Registration. No manually issued OAuth client ID or secret is currently configured. `SWIGGY_MCP_ENABLED` remains `false` in the Render blueprint until Swiggy production access and callback allowlisting are confirmed. If access or authentication is missing, the main MCP mode returns an explicit error; it never automatically falls back to mock data. Users can choose Demo Mode, which is isolated from live MCP sessions and data.

The backend stores access and rotating refresh tokens encrypted in SQLite using AES-256-GCM. It refreshes access tokens proactively, stores the rotated refresh token, and clears local credentials on disconnect. The MCP client discovers available tools for the authenticated account before calling them. Order placement uses a one-use, five-minute review record; the server refreshes the cart and payment options, rejects changed snapshots, enforces Swiggy's documented ₹1,000 Food order limit, and requires explicit user confirmation. For UPI, the app does not report success while payment is pending; users open the Swiggy payment link and request a status check no faster than Swiggy's returned polling interval. The server calls `confirm_order` only after a successful payment status and does not blindly retry an ambiguous order result.

The app reads saved addresses from Swiggy and requires a user to select among multiple addresses. If no address exists, add one in Swiggy and then reload the saved address list. Search, menu, coupon, cart, checkout, order, and tracking data are read from live MCP tools. Menus are compact/paginated as documented; addable menu items are limited to items that do not require variants or add-ons in the current UI.

## Render deployment

1. Push the repository to GitHub and select **New → Blueprint** in Render.
2. Apply [`render.yaml`](./render.yaml). It creates one Node web service and mounts its SQLite database at `/var/data/mess-gap.sqlite`.
3. Confirm the service's actual `onrender.com` hostname. Set `SWIGGY_OAUTH_REDIRECT_URI` to that exact HTTPS hostname plus `/api/swiggy/oauth/callback`.
4. Ask Swiggy to allowlist that exact URI and confirm production access. Do not enable live integration before those approvals.
5. After approval, set `SWIGGY_MCP_ENABLED=true` in Render and redeploy. Keep `DEMO_MODE=false`, the official production MCP endpoint, and the same generated `SESSION_SECRET` and `SWIGGY_TOKEN_ENCRYPTION_KEY`.
6. Verify `GET /api/health`, connect through **Profile → Connect Swiggy**, and test search, cart, payment-status tracking, and order tracking with an authorized account before enabling real order placement for users.

The Render blueprint generates persistent secrets and configures the official production endpoint, but deliberately leaves Swiggy disabled until access is approved. The production build also bundles the supplied Demo Mode project under `/demo`; keep the `messgap/messgap` source directory in the repository so the build can include it. Render's persistent disk stores the MCP database and a separate `mess-gap-demo.sqlite` database. Back up the disk and preserve the encryption secret; loss of either makes stored tokens unavailable.

## Available scripts

- `npm run dev` — MCP API, main Vite app, and isolated Demo Mode app
- `npm run build` — Demo Mode client, main client, and server production build
- `npm start` — production server
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript checks
- `npm test` — Vitest suite

## Official Swiggy documentation

- [Swiggy Builders Club](https://mcp.swiggy.com/builders/docs/)
- [Authenticate (OAuth 2.1 + PKCE)](https://mcp.swiggy.com/builders/docs/start/authenticate/)
- [Swiggy Food tool reference](https://mcp.swiggy.com/builders/docs/reference/food/)
- [MCP protocol and SDK connection](https://mcp.swiggy.com/builders/docs/reference/protocol/)
- [End-to-end Food ordering recipe](https://mcp.swiggy.com/builders/docs/build/recipes/order-food/)
- [Production go-live checklist](https://mcp.swiggy.com/builders/docs/build/ship-to-production/)

Mess Gap is an independent application and is not an official Swiggy product.
