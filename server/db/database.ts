import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export interface Migration {
  version: number;
  name: string;
  up: string;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: `
      CREATE TABLE IF NOT EXISTS student_profiles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        college TEXT NOT NULL,
        hostel_type TEXT NOT NULL CHECK (hostel_type IN ('Hostel', 'PG', 'Flat', 'Other')),
        location TEXT NOT NULL,
        default_budget_inr INTEGER NOT NULL DEFAULT 150 CHECK (default_budget_inr >= 50 AND default_budget_inr <= 2000),
        dietary_preference TEXT NOT NULL DEFAULT 'Veg' CHECK (dietary_preference IN ('Veg', 'Non-Veg', 'Eggetarian', 'Vegan', 'Jain')),
        is_demo_profile INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL,
        FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
      CREATE INDEX IF NOT EXISTS idx_sessions_student_id ON sessions(student_id);

      CREATE TABLE IF NOT EXISTS food_preferences (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL UNIQUE,
        cuisines_json TEXT NOT NULL DEFAULT '[]',
        spice_level TEXT NOT NULL DEFAULT 'Medium' CHECK (spice_level IN ('Mild', 'Medium', 'Spicy')),
        avoid_ingredients_json TEXT NOT NULL DEFAULT '[]',
        preferred_meal_times_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL,
        FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS mess_menus (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        day_of_week TEXT NOT NULL,
        meal_type TEXT NOT NULL CHECK (meal_type IN ('Breakfast', 'Lunch', 'Snacks', 'Dinner')),
        title TEXT NOT NULL,
        timing_label TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_mess_menus_student_day ON mess_menus(student_id, day_of_week);

      CREATE TABLE IF NOT EXISTS mess_menu_items (
        id TEXT PRIMARY KEY,
        mess_menu_id TEXT NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Main',
        is_veg INTEGER NOT NULL DEFAULT 1,
        calories_est INTEGER,
        tags_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        FOREIGN KEY (mess_menu_id) REFERENCES mess_menus(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_mess_menu_items_menu_id ON mess_menu_items(mess_menu_id);

      CREATE TABLE IF NOT EXISTS meal_skips (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        mess_menu_id TEXT,
        meal_type TEXT NOT NULL CHECK (meal_type IN ('Breakfast', 'Lunch', 'Snacks', 'Dinner')),
        meal_date TEXT NOT NULL,
        reason TEXT NOT NULL CHECK (reason IN ('taste', 'repetition', 'preference', 'quality', 'timing', 'budget', 'other')),
        notes TEXT NOT NULL DEFAULT '',
        budget_inr INTEGER NOT NULL CHECK (budget_inr >= 50 AND budget_inr <= 2000),
        is_demo INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
        FOREIGN KEY (mess_menu_id) REFERENCES mess_menus(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_meal_skips_student_created ON meal_skips(student_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS demo_restaurants (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        cuisine TEXT NOT NULL,
        area TEXT NOT NULL,
        distance_km REAL NOT NULL,
        delivery_mins INTEGER NOT NULL,
        rating REAL NOT NULL,
        is_pure_veg INTEGER NOT NULL DEFAULT 0,
        offer_text TEXT NOT NULL DEFAULT '',
        image_url TEXT NOT NULL,
        avg_cost_for_one INTEGER NOT NULL,
        tags_json TEXT NOT NULL DEFAULT '[]'
      );

      CREATE TABLE IF NOT EXISTS demo_food_items (
        id TEXT PRIMARY KEY,
        restaurant_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        price_inr INTEGER NOT NULL,
        is_veg INTEGER NOT NULL DEFAULT 1,
        meal_types_json TEXT NOT NULL DEFAULT '[]',
        cuisine TEXT NOT NULL,
        image_url TEXT NOT NULL,
        is_available INTEGER NOT NULL DEFAULT 1,
        tags_json TEXT NOT NULL DEFAULT '[]',
        FOREIGN KEY (restaurant_id) REFERENCES demo_restaurants(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_demo_food_items_restaurant ON demo_food_items(restaurant_id);
      CREATE INDEX IF NOT EXISTS idx_demo_food_items_price ON demo_food_items(price_inr);

      CREATE TABLE IF NOT EXISTS carts (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL UNIQUE,
        provider TEXT NOT NULL DEFAULT 'demo' CHECK (provider IN ('demo', 'swiggy')),
        restaurant_id TEXT,
        restaurant_name TEXT,
        coupon_code TEXT,
        discount_inr INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS cart_items (
        id TEXT PRIMARY KEY,
        cart_id TEXT NOT NULL,
        food_item_id TEXT NOT NULL,
        name TEXT NOT NULL,
        price_inr INTEGER NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity >= 1 AND quantity <= 20),
        is_veg INTEGER NOT NULL DEFAULT 1,
        image_url TEXT NOT NULL DEFAULT '',
        FOREIGN KEY (cart_id) REFERENCES carts(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id ON cart_items(cart_id);

      CREATE TABLE IF NOT EXISTS demo_orders (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        provider TEXT NOT NULL DEFAULT 'demo' CHECK (provider IN ('demo', 'swiggy')),
        external_order_id TEXT,
        restaurant_id TEXT NOT NULL,
        restaurant_name TEXT NOT NULL,
        subtotal_inr INTEGER NOT NULL,
        delivery_fee_inr INTEGER NOT NULL,
        discount_inr INTEGER NOT NULL DEFAULT 0,
        total_inr INTEGER NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED')),
        delivery_address TEXT NOT NULL,
        payment_method TEXT NOT NULL,
        is_simulated INTEGER NOT NULL DEFAULT 1,
        skip_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
        FOREIGN KEY (skip_id) REFERENCES meal_skips(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_demo_orders_student_created ON demo_orders(student_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS demo_order_items (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        food_item_id TEXT NOT NULL,
        name TEXT NOT NULL,
        price_inr INTEGER NOT NULL,
        quantity INTEGER NOT NULL,
        is_veg INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (order_id) REFERENCES demo_orders(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_demo_order_items_order ON demo_order_items(order_id);

      CREATE TABLE IF NOT EXISTS feedback_and_consent (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        analytics_consent INTEGER NOT NULL DEFAULT 0,
        feedback_consent INTEGER NOT NULL DEFAULT 0,
        meal_rating INTEGER CHECK (meal_rating IS NULL OR (meal_rating >= 1 AND meal_rating <= 5)),
        private_note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_feedback_student ON feedback_and_consent(student_id);
    `
  },
  {
    version: 2,
    name: 'swiggy_oauth_storage',
    up: `
      CREATE TABLE IF NOT EXISTS swiggy_tokens (
        student_id TEXT PRIMARY KEY,
        access_token_encrypted TEXT NOT NULL,
        refresh_token_encrypted TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        scope TEXT,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS swiggy_oauth_states (
        state TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        client_id TEXT NOT NULL,
        code_verifier_encrypted TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_swiggy_oauth_states_expiry
        ON swiggy_oauth_states(expires_at);

      CREATE TABLE IF NOT EXISTS swiggy_order_confirmations (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        address_id TEXT NOT NULL,
        cart_snapshot TEXT NOT NULL,
        payment_options_snapshot TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
      );

      DELETE FROM demo_order_items;
      DELETE FROM demo_orders;
      DELETE FROM cart_items;
      DELETE FROM carts;
      DELETE FROM demo_food_items;
      DELETE FROM demo_restaurants;
      DELETE FROM mess_menus
      WHERE title IN (
        'Aloo Paratha & Curd',
        'Rajma, Jeera Rice & Bhindi',
        'Samosa & Tea',
        'Lauki Sabzi, Dal Tadka & Roti',
        'Poha, Jalebi & Sprouts',
        'Kadhi Pakora & Rice',
        'Tinda Masala & Moong Dal',
        'Paneer Butter Masala / Egg Curry',
        'Aloo Gobi & Masoor Dal',
        'Chole Bhature / Pulao',
        'Khichdi, Chokha & Papad',
        'Special Veg Pulao & Gulab Jamun'
      );

      DROP TABLE IF EXISTS demo_order_items;
      DROP TABLE IF EXISTS demo_orders;
      DROP TABLE IF EXISTS cart_items;
      DROP TABLE IF EXISTS carts;
      DROP TABLE IF EXISTS demo_food_items;
      DROP TABLE IF EXISTS demo_restaurants;
    `
  },
  {
    version: 3,
    name: 'swiggy_order_confirmation_expiry_index',
    up: `
      CREATE INDEX IF NOT EXISTS idx_swiggy_order_confirmations_expiry
        ON swiggy_order_confirmations(expires_at);
    `
  },
  {
    version: 4,
    name: 'swiggy_pending_payment_sessions',
    up: `
      CREATE TABLE IF NOT EXISTS swiggy_pending_payments (
        order_id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        payment_data TEXT NOT NULL,
        next_poll_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        terminal_status TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_swiggy_pending_payments_student
        ON swiggy_pending_payments(student_id, created_at DESC);
    `
  }
];

export function openDatabase(databasePath: string): Database.Database {
  const dir = path.dirname(databasePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(databasePath);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');

  runMigrations(db);
  return db;
}

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db
    .prepare('SELECT version FROM schema_migrations')
    .all() as Array<{ version: number }>;
  const applied = new Set(appliedRows.map((r) => r.version));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) {
      continue;
    }
    const tx = db.transaction(() => {
      db.exec(migration.up);
      db.prepare(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
      ).run(migration.version, migration.name, new Date().toISOString());
    });
    tx();
  }
}
