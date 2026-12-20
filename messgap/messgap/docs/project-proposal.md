# Project Proposal — Mess Gap

## 1. Problem Statement
Hostel and PG students frequently skip scheduled mess meals due to menu repetition, regional taste mismatches, personal quality concerns, or inconvenient timings. When they skip, they often spend time searching across delivery apps without a clear per-meal budget anchor.

### Exploratory Campus Research Context
In an exploratory campus survey of **63 actual student responses** (self-reported, not nationally representative):
- **31/63 (49.2%)** report skipping mess meals at least 3–4 times weekly.
- **49/63 (77.8%)** report moderate or definite taste/quality concerns.
- **34/63 (54.0%)** report minor or definite hygiene concerns (self-reported perceptions, not verified incidents).
- **Median alternative-meal spend:** ₹135 (**Average:** ~₹140.48).

## 2. Proposed Solution
**Mess Gap** bridges the gap between the hostel mess timetable and affordable food delivery:
1. Students check today's mess menu (and can customize it).
2. If they decide to skip, they log the skip and set a realistic budget (`₹100`–`₹250` or custom).
3. Mess Gap surfaces budget-matched alternatives, lets them build a cart, and requires explicit confirmation before checkout.

## 3. Value Proposition & Feasibility
- **For Students:** Faster Plan B discovery anchored to ₹135–₹150 typical spend, with private skip tracking and zero surprise orders.
- **Technical Feasibility:** Built as a lightweight modular monolith (React + Express + SQLite) deployable on a single Render Web Service with persistent disk storage.
- **Swiggy Food MCP Readiness:** Clean `DemoFoodProvider` / `SwiggyFoodProvider` separation allows enabling live Swiggy MCP via OAuth 2.1 PKCE without rewriting core UI or database flows.
