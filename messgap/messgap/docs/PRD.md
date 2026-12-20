# Product Requirements Document (PRD) — Mess Gap

## 1. Personas
- **Aarav (Hostel Undergraduate):** Veg, ₹150 typical Plan B budget, skips dinner 3–4×/week when repetitive menus appear.
- **Meera (PG Student):** Eggetarian/Non-Veg, busy lab timings, needs quick meals under ₹200 near campus gate.

## 2. Functional Requirements (Implemented)
| ID | Requirement | Status |
|---|---|---|
| FR-1 | Landing page with tagline, research context, Get Started, and Try Demo Journey | Implemented |
| FR-2 | Onboarding form for student info, hostel/PG type, preferences, budget, consent | Implemented |
| FR-3 | Dashboard showing today's mess menu, meal selector, skip modal, budget, recent activity | Implemented |
| FR-4 | Mess Menu CRUD (add, edit, delete items by day & meal type) | Implemented |
| FR-5 | Skip Meal flow with optional private reason and budget (`₹100/150/200/250`/custom) | Implemented |
| FR-6 | Food Discovery with budget, cuisine, dietary, meal-type, and search filters | Implemented |
| FR-7 | Restaurant Detail view with full menu and Add to Cart | Implemented |
| FR-8 | Cart management (add, remove, quantity, demo coupons `MESSGAP25`/`HOSTEL20`, totals) | Implemented |
| FR-9 | Checkout requiring explicit student confirmation (`confirmedByUser: true`) | Implemented |
| FR-10 | Order Tracking with status timeline (`CONFIRMED` → `DELIVERED`) | Implemented |
| FR-11 | History of previous skips and orders | Implemented |
| FR-12 | Privacy page: consent toggles, private feedback, JSON export, permanent deletion | Implemented |

## 3. Non-Functional Requirements
- **Security:** Helmet CSP, rate limiting, parameterized SQLite queries, HTTP-only signed session cookies, cross-user isolation.
- **Reliability:** Persistent SQLite storage with WAL mode and foreign keys; automatic schema migrations without resetting user data on restart.
- **Responsiveness:** Mobile-first Tailwind CSS layout supporting mobile, tablet, and desktop.
