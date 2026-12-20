# Project Charter — Mess Gap

**Tagline:** *Know the meal. Choose your Plan B.*  
**Status:** Concept prototype for Swiggy Food for Thought 2.0 (Demo Mode active; Live Swiggy MCP disabled by default).

## 1. Vision
Empower college hostel and PG students to make informed, budget-conscious meal decisions by pairing daily mess menu visibility with transparent, affordable Plan B food discovery—while keeping students in 100% control of every skip and order.

## 2. Scope
### In Scope (Implemented in Prototype)
- Student onboarding & preference management (dietary, cuisines, spice level, default budget).
- Weekly mess menu viewer and full item CRUD (add, edit, delete).
- Meal skip logging with optional private reasons and budget presets (`₹100`, `₹150`, `₹200`, `₹250`, custom).
- Simulated food discovery, restaurant detail view, cart management, demo coupons, explicit-confirmation checkout, and simulated order tracking.
- Guided **Try Demo Journey** from landing page to cart/checkout.
- Privacy-by-design controls: private meal feedback, consent toggles, JSON data export, and permanent data deletion.
- Swiggy Food MCP integration boundary (`SwiggyFoodProvider`) aligned to official OAuth 2.1 PKCE and JSON-RPC 2.0 documentation.

### Out of Scope / Future Plans
- Live Swiggy production OAuth credentials and real-money payments (requires Swiggy Builders Club / partner approval).
- Institutional mess ERP integrations or public hostel/mess ratings.

## 3. Stakeholders
- **Primary Users:** College hostel and PG students.
- **Product & Engineering Team:** Full-stack prototype team (Swiggy Food for Thought 2.0 submission).
- **Ecosystem Partner (Conceptual):** Swiggy Food MCP platform.

## 4. Success Criteria
- Complete end-to-end demo journey works locally and on Render without manual `.env` or external DB setup.
- All automated unit, database, privacy, Swiggy boundary, and API integration tests pass.
- Zero automatic order placement; explicit user confirmation enforced on backend and UI.
