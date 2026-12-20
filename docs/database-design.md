# Database Design — Mess Gap

**Engine:** SQLite (`better-sqlite3`) with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`.  
**Local Path:** `./data/mess-gap.sqlite`  
**Production Path:** `/var/data/mess-gap.sqlite`

## Tables
1. `schema_migrations` — Tracks applied migration versions (`version`, `name`, `applied_at`).
2. `student_profiles` — Core student record (`id`, `name`, `college`, `hostel_type`, `location`, `default_budget_inr`, `dietary_preference`, `is_demo_profile`).
3. `sessions` — Hashed session tokens (`token_hash` unique index, `student_id` FK ON DELETE CASCADE).
4. `food_preferences` — Student cuisines, spice level, and avoided ingredients (`student_id` FK ON DELETE CASCADE).
5. `mess_menus` — Weekly meal slots (`student_id`, `day_of_week`, `meal_type`, `title`, `timing_label`).
6. `mess_menu_items` — Individual dishes (`mess_menu_id` FK ON DELETE CASCADE, `name`, `category`, `is_veg`, `calories_est`).
7. `meal_skips` — Private skip logs (`student_id` FK, `mess_menu_id` nullable FK ON DELETE SET NULL, `meal_type`, `reason`, `budget_inr`).
8. `demo_restaurants` — Seeded simulated restaurants (`id`, `name`, `cuisine`, `area`, `delivery_mins`, `rating`, `offer_text`).
9. `demo_food_items` — Seeded simulated dishes (`restaurant_id` FK, `price_inr`, `is_veg`, `meal_types_json`).
10. `carts` & `cart_items` — Persistent student cart (`student_id` FK, single-restaurant rule, `coupon_code`, `discount_inr`).
11. `demo_orders` & `demo_order_items` — Simulated/live order records (`status`, `total_inr`, `is_simulated`, `skip_id`).
12. `feedback_and_consent` — Consent flags (`analytics_consent`, `feedback_consent`) and private meal ratings/notes.

## Persistence Guarantee
Migrations and demo catalog seeding are idempotent (`COUNT(*) > 0` check). Restarting the server never resets user data.
