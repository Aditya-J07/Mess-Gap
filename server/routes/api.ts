import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type Database from 'better-sqlite3';
import type { AppConfig } from '../config.js';
import { DemoFoodProvider } from '../services/demoFoodProvider.js';
import type { SwiggyFoodProvider } from '../services/swiggyFoodProvider.js';
import {
  clearSessionCookie,
  createAnonymousStudent,
  createSessionForStudent,
  requireSession,
  setSessionCookie,
  type AuthenticatedRequest
} from '../middleware/session.js';
import { HttpError } from '../middleware/errorHandler.js';

const OnboardingSchema = z.object({
  name: z.string().trim().min(1).max(80),
  college: z.string().trim().min(1).max(120),
  hostelType: z.enum(['Hostel', 'PG', 'Flat', 'Other']),
  location: z.string().trim().min(1).max(120),
  defaultBudgetInr: z.number().int().min(50).max(2000),
  dietaryPreference: z.enum(['Veg', 'Non-Veg', 'Eggetarian', 'Vegan', 'Jain']),
  cuisines: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  spiceLevel: z.enum(['Mild', 'Medium', 'Spicy']).default('Medium'),
  analyticsConsent: z.boolean().default(false),
  feedbackConsent: z.boolean().default(false)
});

const ProfileUpdateSchema = OnboardingSchema.partial();

const MenuItemCreateSchema = z.object({
  dayOfWeek: z.enum([
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday'
  ]),
  mealType: z.enum(['Breakfast', 'Lunch', 'Snacks', 'Dinner']),
  name: z.string().trim().min(1).max(100),
  category: z.string().trim().min(1).max(40).default('Main'),
  isVeg: z.boolean().default(true),
  caloriesEst: z.number().int().min(20).max(3000).nullable().optional()
});

const MenuItemUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(40).optional(),
  isVeg: z.boolean().optional(),
  caloriesEst: z.number().int().min(20).max(3000).nullable().optional()
});

const SkipCreateSchema = z.object({
  messMenuId: z.string().trim().min(1).max(80).nullable().optional(),
  mealType: z.enum(['Breakfast', 'Lunch', 'Snacks', 'Dinner']),
  mealDate: z.string().trim().min(4).max(20).optional(),
  reason: z.enum([
    'taste',
    'repetition',
    'preference',
    'quality',
    'timing',
    'budget',
    'other'
  ]),
  notes: z.string().trim().max(300).default(''),
  budgetInr: z.number().int().min(50).max(2000),
  isDemo: z.boolean().default(true)
});

const CartAddSchema = z.object({
  foodItemId: z.string().trim().min(1).max(80),
  quantity: z.number().int().min(1).max(20).default(1)
});

const CartPatchSchema = z.object({
  quantity: z.number().int().min(0).max(20)
});

const CouponSchema = z.object({
  couponCode: z.string().trim().max(30).nullable()
});

const OrderCreateSchema = z.object({
  deliveryAddress: z.string().trim().min(3).max(200),
  paymentMethod: z.enum(['Demo UPI', 'Demo Cash on Delivery', 'Demo Student Wallet']).default('Demo UPI'),
  skipId: z.string().trim().max(80).nullable().optional(),
  confirmedByUser: z.literal(true)
});

const ConsentUpdateSchema = z.object({
  analyticsConsent: z.boolean(),
  feedbackConsent: z.boolean()
});

const FeedbackCreateSchema = z.object({
  mealRating: z.number().int().min(1).max(5),
  privateNote: z.string().trim().max(400).default('')
});

export function createApiRouter(
  db: Database.Database,
  config: AppConfig,
  demoProvider: DemoFoodProvider,
  swiggyProvider: SwiggyFoodProvider
): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    const dbCheck = db.prepare('SELECT 1 as ok').get() as { ok: number } | undefined;
    res.json({
      status: dbCheck?.ok === 1 ? 'ok' : 'degraded',
      service: 'mess-gap',
      demoMode: config.demoMode,
      swiggyMcpEnabled: config.swiggyMcpEnabled,
      timestamp: new Date().toISOString()
    });
  });

  // Session bootstrap: resumes existing cookie session or creates an anonymous student profile
  router.post('/session/bootstrap', (req: AuthenticatedRequest, res) => {
    let studentId = req.studentId;
    let isNew = false;

    if (!studentId) {
      studentId = createAnonymousStudent(db);
      const session = createSessionForStudent(db, config, studentId);
      setSessionCookie(res, session.rawToken, config);
      isNew = true;
    }

    const profile = getFullStudentProfile(db, studentId);
    res.json({
      isNew,
      profile,
      swiggyStatus: swiggyProvider.getStatus(studentId)
    });
  });

  router.post('/session/onboarding', (req: AuthenticatedRequest, res) => {
    const input = OnboardingSchema.parse(req.body);
    let studentId = req.studentId;

    if (!studentId) {
      studentId = createAnonymousStudent(db);
      const session = createSessionForStudent(db, config, studentId);
      setSessionCookie(res, session.rawToken, config);
    }

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE student_profiles
         SET name = ?, college = ?, hostel_type = ?, location = ?,
             default_budget_inr = ?, dietary_preference = ?, is_demo_profile = 0, updated_at = ?
         WHERE id = ?`
      ).run(
        input.name,
        input.college,
        input.hostelType,
        input.location,
        input.defaultBudgetInr,
        input.dietaryPreference,
        now,
        studentId
      );

      db.prepare(
        `UPDATE food_preferences
         SET cuisines_json = ?, spice_level = ?, updated_at = ?
         WHERE student_id = ?`
      ).run(JSON.stringify(input.cuisines), input.spiceLevel, now, studentId);

      db.prepare(
        `UPDATE feedback_and_consent
         SET analytics_consent = ?, feedback_consent = ?, updated_at = ?
         WHERE student_id = ?`
      ).run(
        input.analyticsConsent ? 1 : 0,
        input.feedbackConsent ? 1 : 0,
        now,
        studentId
      );
    });

    tx();
    res.json({ profile: getFullStudentProfile(db, studentId) });
  });

  router.get('/profile', requireSession, (req: AuthenticatedRequest, res) => {
    const profile = getFullStudentProfile(db, req.studentId!);
    if (!profile) {
      throw new HttpError(404, 'NOT_FOUND', 'Student profile not found');
    }
    res.json({ profile });
  });

  router.put('/profile', requireSession, (req: AuthenticatedRequest, res) => {
    const input = ProfileUpdateSchema.parse(req.body);
    const studentId = req.studentId!;
    const existing = getFullStudentProfile(db, studentId);
    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Student profile not found');
    }

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE student_profiles
         SET name = ?, college = ?, hostel_type = ?, location = ?,
             default_budget_inr = ?, dietary_preference = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        input.name ?? existing.name,
        input.college ?? existing.college,
        input.hostelType ?? existing.hostelType,
        input.location ?? existing.location,
        input.defaultBudgetInr ?? existing.defaultBudgetInr,
        input.dietaryPreference ?? existing.dietaryPreference,
        now,
        studentId
      );

      if (input.cuisines || input.spiceLevel) {
        db.prepare(
          `UPDATE food_preferences
           SET cuisines_json = ?, spice_level = ?, updated_at = ?
           WHERE student_id = ?`
        ).run(
          JSON.stringify(input.cuisines ?? existing.preferences.cuisines),
          input.spiceLevel ?? existing.preferences.spiceLevel,
          now,
          studentId
        );
      }
    });

    tx();
    res.json({ profile: getFullStudentProfile(db, studentId) });
  });

  // Mess Menu CRUD
  router.get('/mess-menu', requireSession, (req: AuthenticatedRequest, res) => {
    const day = typeof req.query.day === 'string' ? req.query.day : undefined;
    const menus = day
      ? (db
          .prepare(
            `SELECT * FROM mess_menus WHERE student_id = ? AND day_of_week = ? ORDER BY
             CASE meal_type WHEN 'Breakfast' THEN 1 WHEN 'Lunch' THEN 2 WHEN 'Snacks' THEN 3 ELSE 4 END`
          )
          .all(req.studentId!, day) as MessMenuRow[])
      : (db
          .prepare(
            `SELECT * FROM mess_menus WHERE student_id = ? ORDER BY
             CASE day_of_week
               WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3
               WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 ELSE 7
             END,
             CASE meal_type WHEN 'Breakfast' THEN 1 WHEN 'Lunch' THEN 2 WHEN 'Snacks' THEN 3 ELSE 4 END`
          )
          .all(req.studentId!) as MessMenuRow[]);

    const itemStmt = db.prepare(
      'SELECT * FROM mess_menu_items WHERE mess_menu_id = ? ORDER BY created_at ASC'
    );

    const hydrated = menus.map((m) => {
      const items = itemStmt.all(m.id) as MessMenuItemRow[];
      return {
        id: m.id,
        dayOfWeek: m.day_of_week,
        mealType: m.meal_type,
        title: m.title,
        timingLabel: m.timing_label,
        items: items.map((i) => ({
          id: i.id,
          messMenuId: i.mess_menu_id,
          name: i.name,
          category: i.category,
          isVeg: i.is_veg === 1,
          caloriesEst: i.calories_est
        }))
      };
    });

    res.json({ menus: hydrated });
  });

  router.post('/mess-menu/items', requireSession, (req: AuthenticatedRequest, res) => {
    const input = MenuItemCreateSchema.parse(req.body);
    const studentId = req.studentId!;
    const now = new Date().toISOString();

    let menu = db
      .prepare(
        'SELECT * FROM mess_menus WHERE student_id = ? AND day_of_week = ? AND meal_type = ?'
      )
      .get(studentId, input.dayOfWeek, input.mealType) as MessMenuRow | undefined;

    if (!menu) {
      const menuId = `menu-${crypto.randomUUID()}`;
      const defaultTimings: Record<string, string> = {
        Breakfast: '7:30 AM – 9:30 AM',
        Lunch: '12:30 PM – 2:30 PM',
        Snacks: '5:00 PM – 6:15 PM',
        Dinner: '7:45 PM – 9:30 PM'
      };
      db.prepare(
        `INSERT INTO mess_menus (id, student_id, day_of_week, meal_type, title, timing_label, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        menuId,
        studentId,
        input.dayOfWeek,
        input.mealType,
        `${input.mealType} Menu`,
        defaultTimings[input.mealType],
        now,
        now
      );
      menu = db
        .prepare('SELECT * FROM mess_menus WHERE id = ?')
        .get(menuId) as MessMenuRow;
    }

    const itemId = `mitem-${crypto.randomUUID()}`;
    db.prepare(
      `INSERT INTO mess_menu_items (id, mess_menu_id, name, category, is_veg, calories_est, tags_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, '[]', ?)`
    ).run(
      itemId,
      menu.id,
      input.name,
      input.category,
      input.isVeg ? 1 : 0,
      input.caloriesEst ?? null,
      now
    );

    res.status(201).json({
      item: {
        id: itemId,
        messMenuId: menu.id,
        name: input.name,
        category: input.category,
        isVeg: input.isVeg,
        caloriesEst: input.caloriesEst ?? null
      }
    });
  });

  router.put('/mess-menu/items/:itemId', requireSession, (req: AuthenticatedRequest, res) => {
    const input = MenuItemUpdateSchema.parse(req.body);
    const existing = db
      .prepare(
        `SELECT i.* FROM mess_menu_items i
         JOIN mess_menus m ON m.id = i.mess_menu_id
         WHERE i.id = ? AND m.student_id = ?`
      )
      .get(String(req.params.itemId), req.studentId!) as MessMenuItemRow | undefined;

    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Mess menu item not found');
    }

    const nextName = input.name ?? existing.name;
    const nextCategory = input.category ?? existing.category;
    const nextIsVeg = input.isVeg !== undefined ? (input.isVeg ? 1 : 0) : existing.is_veg;
    const nextCalories =
      input.caloriesEst !== undefined ? input.caloriesEst : existing.calories_est;

    db.prepare(
      `UPDATE mess_menu_items SET name = ?, category = ?, is_veg = ?, calories_est = ? WHERE id = ?`
    ).run(nextName, nextCategory, nextIsVeg, nextCalories, existing.id);

    res.json({
      item: {
        id: existing.id,
        messMenuId: existing.mess_menu_id,
        name: nextName,
        category: nextCategory,
        isVeg: nextIsVeg === 1,
        caloriesEst: nextCalories
      }
    });
  });

  router.delete('/mess-menu/items/:itemId', requireSession, (req: AuthenticatedRequest, res) => {
    const result = db
      .prepare(
        `DELETE FROM mess_menu_items
         WHERE id = ? AND mess_menu_id IN (SELECT id FROM mess_menus WHERE student_id = ?)`
      )
      .run(String(req.params.itemId), req.studentId!);

    if (result.changes === 0) {
      throw new HttpError(404, 'NOT_FOUND', 'Mess menu item not found');
    }

    res.json({ deleted: true, itemId: String(req.params.itemId) });
  });

  // Meal Skips
  router.post('/skips', requireSession, (req: AuthenticatedRequest, res) => {
    const input = SkipCreateSchema.parse(req.body);
    const id = `skip-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const mealDate = input.mealDate || now.slice(0, 10);

    // Ensure messMenuId belongs to current student if provided
    let validMenuId: string | null = null;
    if (input.messMenuId) {
      const ownMenu = db
        .prepare('SELECT id FROM mess_menus WHERE id = ? AND student_id = ?')
        .get(input.messMenuId, req.studentId!) as { id: string } | undefined;
      if (ownMenu) {
        validMenuId = ownMenu.id;
      }
    }

    db.prepare(
      `INSERT INTO meal_skips (
        id, student_id, mess_menu_id, meal_type, meal_date, reason, notes, budget_inr, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      req.studentId!,
      validMenuId,
      input.mealType,
      mealDate,
      input.reason,
      input.notes,
      input.budgetInr,
      input.isDemo ? 1 : 0,
      now
    );

    res.status(201).json({
      skip: {
        id,
        mealType: input.mealType,
        mealDate,
        reason: input.reason,
        notes: input.notes,
        budgetInr: input.budgetInr,
        isDemo: input.isDemo,
        createdAt: now
      }
    });
  });

  router.get('/skips', requireSession, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM meal_skips WHERE student_id = ? ORDER BY created_at DESC')
      .all(req.studentId!) as Array<{
      id: string;
      mess_menu_id: string | null;
      meal_type: string;
      meal_date: string;
      reason: string;
      notes: string;
      budget_inr: number;
      is_demo: number;
      created_at: string;
    }>;

    res.json({
      skips: rows.map((r) => ({
        id: r.id,
        messMenuId: r.mess_menu_id,
        mealType: r.meal_type,
        mealDate: r.meal_date,
        reason: r.reason,
        notes: r.notes,
        budgetInr: r.budget_inr,
        isDemo: r.is_demo === 1,
        createdAt: r.created_at
      }))
    });
  });

  // Food Discovery & Restaurants
  router.get('/food/discover', async (req: AuthenticatedRequest, res) => {
    const budgetInr = req.query.budget ? Number(req.query.budget) : undefined;
    const cuisine = typeof req.query.cuisine === 'string' ? req.query.cuisine : undefined;
    const dietary = typeof req.query.dietary === 'string' ? req.query.dietary : undefined;
    const mealType = typeof req.query.mealType === 'string' ? req.query.mealType : undefined;
    const query = typeof req.query.q === 'string' ? req.query.q : undefined;

    const result = await demoProvider.discoverFood({
      budgetInr: Number.isFinite(budgetInr) ? budgetInr : undefined,
      cuisine,
      dietary,
      mealType,
      query
    });

    res.json({
      provider: 'demo',
      swiggyStatus: swiggyProvider.getStatus(req.studentId),
      ...result
    });
  });

  router.get('/food/restaurants/:id', async (req, res) => {
    const detail = await demoProvider.getRestaurantDetails(String(req.params.id));
    if (!detail) {
      throw new HttpError(404, 'NOT_FOUND', 'Restaurant not found');
    }
    res.json(detail);
  });

  // Cart Operations
  router.get('/cart', requireSession, (req: AuthenticatedRequest, res) => {
    res.json({ cart: demoProvider.getOrCreateCart(req.studentId!) });
  });

  router.post('/cart/items', requireSession, (req: AuthenticatedRequest, res) => {
    const input = CartAddSchema.parse(req.body);
    try {
      const cart = demoProvider.addToCart(req.studentId!, input.foodItemId, input.quantity);
      res.json({ cart });
    } catch (err) {
      throw new HttpError(
        404,
        'ITEM_NOT_FOUND',
        err instanceof Error ? err.message : 'Food item not found'
      );
    }
  });

  router.patch('/cart/items/:itemId', requireSession, (req: AuthenticatedRequest, res) => {
    const input = CartPatchSchema.parse(req.body);
    const cart = demoProvider.updateCartItemQuantity(
      req.studentId!,
      String(req.params.itemId),
      input.quantity
    );
    res.json({ cart });
  });

  router.post('/cart/coupon', requireSession, (req: AuthenticatedRequest, res) => {
    const input = CouponSchema.parse(req.body);
    const cart = demoProvider.applyDemoCoupon(req.studentId!, input.couponCode);
    res.json({ cart });
  });

  router.delete('/cart', requireSession, (req: AuthenticatedRequest, res) => {
    const cart = demoProvider.clearCart(req.studentId!);
    res.json({ cart });
  });

  // Orders & Tracking
  router.post('/orders', requireSession, (req: AuthenticatedRequest, res) => {
    const input = OrderCreateSchema.parse(req.body);
    try {
      const order = demoProvider.placeDemoOrder(req.studentId!, {
        deliveryAddress: input.deliveryAddress,
        paymentMethod: input.paymentMethod,
        skipId: input.skipId,
        confirmedByUser: input.confirmedByUser
      });
      res.status(201).json({ order });
    } catch (err) {
      throw new HttpError(
        400,
        'ORDER_FAILED',
        err instanceof Error ? err.message : 'Could not place order'
      );
    }
  });

  router.get('/orders', requireSession, (req: AuthenticatedRequest, res) => {
    res.json({ orders: demoProvider.listOrders(req.studentId!) });
  });

  router.get('/orders/:id', requireSession, (req: AuthenticatedRequest, res) => {
    const order = demoProvider.getOrderById(req.studentId!, String(req.params.id));
    if (!order) {
      throw new HttpError(404, 'NOT_FOUND', 'Order not found');
    }
    res.json({ order });
  });

  router.post('/orders/:id/advance', requireSession, (req: AuthenticatedRequest, res) => {
    const order = demoProvider.advanceOrderStatus(req.studentId!, String(req.params.id));
    if (!order) {
      throw new HttpError(404, 'NOT_FOUND', 'Order not found');
    }
    res.json({ order });
  });

  // Swiggy MCP Integration Boundary
  router.get('/swiggy/status', (req: AuthenticatedRequest, res) => {
    res.json({ status: swiggyProvider.getStatus(req.studentId) });
  });

  router.post('/swiggy/oauth/start', requireSession, (req: AuthenticatedRequest, res) => {
    if (!config.swiggyMcpEnabled) {
      res.status(409).json({
        error: 'SWIGGY_MCP_DISABLED',
        message:
          'Live Swiggy MCP is disabled by default (SWIGGY_MCP_ENABLED=false). Demo mode remains active.'
      });
      return;
    }
    const result = swiggyProvider.createPkceAuthorizationUrl(req.studentId!);
    res.json(result);
  });

  router.get('/swiggy/oauth/callback', async (req, res, next) => {
    try {
      const code = typeof req.query.code === 'string' ? req.query.code : '';
      const state = typeof req.query.state === 'string' ? req.query.state : '';
      if (!code || !state) {
        throw new HttpError(400, 'INVALID_OAUTH_CALLBACK', 'Missing code or state parameter.');
      }
      await swiggyProvider.exchangeAuthorizationCode(state, code);
      res.redirect('/profile?swiggy=connected');
    } catch (err) {
      next(err);
    }
  });

  router.post('/swiggy/disconnect', requireSession, async (req: AuthenticatedRequest, res) => {
    await swiggyProvider.disconnect(req.studentId!);
    res.json({ status: swiggyProvider.getStatus(req.studentId) });
  });

  // Privacy, Consent, Export & Deletion
  router.get('/privacy/summary', requireSession, (req: AuthenticatedRequest, res) => {
    const studentId = req.studentId!;
    const consent = db
      .prepare('SELECT * FROM feedback_and_consent WHERE student_id = ? ORDER BY updated_at DESC LIMIT 1')
      .get(studentId) as
      | {
          analytics_consent: number;
          feedback_consent: number;
          meal_rating: number | null;
          private_note: string;
          updated_at: string;
        }
      | undefined;

    const counts = {
      menus: (db.prepare('SELECT COUNT(*) as c FROM mess_menus WHERE student_id = ?').get(studentId) as { c: number }).c,
      skips: (db.prepare('SELECT COUNT(*) as c FROM meal_skips WHERE student_id = ?').get(studentId) as { c: number }).c,
      orders: (db.prepare('SELECT COUNT(*) as c FROM demo_orders WHERE student_id = ?').get(studentId) as { c: number }).c
    };

    res.json({
      consent: {
        analyticsConsent: consent?.analytics_consent === 1,
        feedbackConsent: consent?.feedback_consent === 1,
        updatedAt: consent?.updated_at ?? null
      },
      counts
    });
  });

  router.put('/privacy/consent', requireSession, (req: AuthenticatedRequest, res) => {
    const input = ConsentUpdateSchema.parse(req.body);
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE feedback_and_consent
       SET analytics_consent = ?, feedback_consent = ?, updated_at = ?
       WHERE student_id = ?`
    ).run(input.analyticsConsent ? 1 : 0, input.feedbackConsent ? 1 : 0, now, req.studentId!);

    res.json({
      consent: {
        analyticsConsent: input.analyticsConsent,
        feedbackConsent: input.feedbackConsent,
        updatedAt: now
      }
    });
  });

  router.post('/privacy/feedback', requireSession, (req: AuthenticatedRequest, res) => {
    const input = FeedbackCreateSchema.parse(req.body);
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO feedback_and_consent (
        id, student_id, analytics_consent, feedback_consent, meal_rating, private_note, created_at, updated_at
      ) VALUES (?, ?, 0, 1, ?, ?, ?, ?)`
    ).run(
      `fb-${crypto.randomUUID()}`,
      req.studentId!,
      input.mealRating,
      input.privateNote,
      now,
      now
    );

    res.status(201).json({ saved: true, privateOnly: true });
  });

  router.get('/privacy/export', requireSession, (req: AuthenticatedRequest, res) => {
    const studentId = req.studentId!;
    const profile = getFullStudentProfile(db, studentId);
    const skips = db
      .prepare('SELECT * FROM meal_skips WHERE student_id = ? ORDER BY created_at DESC')
      .all(studentId);
    const orders = demoProvider.listOrders(studentId);
    const feedback = db
      .prepare('SELECT analytics_consent, feedback_consent, meal_rating, private_note, created_at FROM feedback_and_consent WHERE student_id = ?')
      .all(studentId);
    const menus = db
      .prepare('SELECT * FROM mess_menus WHERE student_id = ?')
      .all(studentId);

    const exportBundle = {
      exportedAt: new Date().toISOString(),
      application: 'Mess Gap (Concept prototype for Swiggy Food for Thought 2.0)',
      profile,
      messMenus: menus,
      mealSkips: skips,
      orders,
      feedbackAndConsent: feedback
    };

    res.setHeader('Content-Disposition', 'attachment; filename="mess-gap-data-export.json"');
    res.json(exportBundle);
  });

  router.delete('/privacy/account', requireSession, async (req: AuthenticatedRequest, res) => {
    const studentId = req.studentId!;
    await swiggyProvider.disconnect(studentId);

    // Deleting student_profiles cascades to sessions, preferences, menus, skips, carts, orders, and feedback
    db.prepare('DELETE FROM student_profiles WHERE id = ?').run(studentId);
    clearSessionCookie(res, config);

    res.json({ deleted: true });
  });

  return router;
}

interface MessMenuRow {
  id: string;
  student_id: string;
  day_of_week: string;
  meal_type: string;
  title: string;
  timing_label: string;
}

interface MessMenuItemRow {
  id: string;
  mess_menu_id: string;
  name: string;
  category: string;
  is_veg: number;
  calories_est: number | null;
}

function getFullStudentProfile(db: Database.Database, studentId: string) {
  const row = db
    .prepare('SELECT * FROM student_profiles WHERE id = ?')
    .get(studentId) as
    | {
        id: string;
        name: string;
        college: string;
        hostel_type: string;
        location: string;
        default_budget_inr: number;
        dietary_preference: string;
        is_demo_profile: number;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!row) return null;

  const pref = db
    .prepare('SELECT * FROM food_preferences WHERE student_id = ?')
    .get(studentId) as
    | {
        cuisines_json: string;
        spice_level: string;
      }
    | undefined;

  let cuisines: string[] = [];
  if (pref) {
    try {
      const parsed = JSON.parse(pref.cuisines_json);
      if (Array.isArray(parsed)) cuisines = parsed;
    } catch {
      cuisines = [];
    }
  }

  return {
    id: row.id,
    name: row.name,
    college: row.college,
    hostelType: row.hostel_type,
    location: row.location,
    defaultBudgetInr: row.default_budget_inr,
    dietaryPreference: row.dietary_preference,
    isDemoProfile: row.is_demo_profile === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    preferences: {
      cuisines,
      spiceLevel: pref?.spice_level ?? 'Medium'
    }
  };
}
