# Data Rights & Governance

## 1. Privacy-by-Design Principles
- **Data Minimization:** Only name, college, hostel/PG type, campus area, dietary preferences, and budget are collected. No Aadhaar, phone number, or payment card data is stored.
- **Anonymous Demo Sessions:** First-time visitors receive an anonymous HTTP-only cookie session (`mg_session`) hashed with HMAC-SHA256.
- **Consent-Based Optional Features:** Analytics and private meal feedback flags default to `false` (opt-in).
- **Private Feedback Only:** Meal ratings and notes are stored privately for the student's own reference. Mess Gap never publishes hostel ratings or unverified hygiene allegations.

## 2. Data Inventory
- `student_profiles` & `food_preferences`: Student profile and dietary/cuisine settings.
- `sessions`: Hashed session tokens with 30-day expiry.
- `mess_menus` & `mess_menu_items`: Student-managed mess timetable.
- `meal_skips`: Private skip logs, reasons, and budgets.
- `carts`, `cart_items`, `demo_orders`, `demo_order_items`: Cart and simulated order records.
- `feedback_and_consent`: Consent flags and private meal notes.

## 3. Indian Data-Protection Alignment (DPDP Act 2023 Review Notes)
*Note: This section documents design alignment for engineering review and does not constitute legal certification.*
- **Notice & Consent:** Clear opt-in checkboxes during onboarding and editable in `/privacy`.
- **Right to Access & Portability:** `GET /api/privacy/export` downloads a complete JSON bundle.
- **Right to Erasure:** `DELETE /api/privacy/account` permanently deletes the student profile and cascades to all child tables, clearing the session cookie.
