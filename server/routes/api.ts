import crypto from 'node:crypto';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { z } from 'zod';
import type Database from 'better-sqlite3';
import type { AppConfig } from '../config.js';
import {
  DOCUMENTED_SWIGGY_FOOD_TOOLS,
  type SwiggyFoodProvider,
  type SwiggyFoodTool
} from '../services/swiggyFoodProvider.js';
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
  budgetInr: z.number().int().min(50).max(2000)
});

const CartAddSchema = z.object({
  addressId: z.string().trim().min(1).max(200),
  restaurantId: z.string().trim().min(1).max(200),
  restaurantName: z.string().trim().max(200).optional(),
  cartItems: z.array(z.record(z.string(), z.unknown())).min(1)
});

const CouponSchema = z.object({
  addressId: z.string().trim().min(1).max(200),
  couponCode: z.string().trim().min(1).max(100),
  cartId: z.string().trim().max(200).optional()
});

const OrderCreateSchema = z.object({
  addressId: z.string().trim().min(1).max(200),
  confirmationId: z.string().uuid(),
  paymentMethod: z.string().trim().min(1).max(100),
  intentApp: z.string().trim().min(1).max(100).optional(),
  generateUPIQR: z.boolean().optional(),
  noteToRestaurant: z.string().trim().max(500).optional(),
  confirmedByUser: z.literal(true)
});

const SwiggyToolCallSchema = z.object({
  name: z.enum(DOCUMENTED_SWIGGY_FOOD_TOOLS),
  arguments: z.record(z.string(), z.unknown()).default({})
});

const OrderPrepareSchema = z.object({
  addressId: z.string().trim().min(1).max(200)
});

function asyncRoute(
  handler: (req: Request, res: Response) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

async function callLiveTool(
  provider: SwiggyFoodProvider,
  studentId: string,
  name: SwiggyFoodTool,
  args: Record<string, unknown>
): Promise<unknown> {
  try {
    return await provider.callMcpTool(studentId, name, args);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Swiggy MCP request failed.';
    const statusCode = message.includes('Connect your Swiggy account')
      ? 401
      : message.includes('disabled') || message.includes('not configured')
        ? 503
        : 502;
    throw new HttpError(statusCode, 'SWIGGY_MCP_UNAVAILABLE', message);
  }
}

function getNestedRecord(value: unknown, key: string): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const nested = (value as Record<string, unknown>)[key];
  return nested && typeof nested === 'object' && !Array.isArray(nested)
    ? (nested as Record<string, unknown>)
    : null;
}

function hasCartItems(value: unknown): boolean {
  const cartData = getNestedRecord(value, 'data');
  return Array.isArray(cartData?.items) && cartData.items.length > 0;
}

function getCartPayableAmount(value: unknown): number | null {
  const cartData = getNestedRecord(value, 'data');
  const pricing = getNestedRecord(cartData, 'pricing');
  return typeof pricing?.to_pay === 'number' ? pricing.to_pay : null;
}

function getPaymentData(value: unknown): Record<string, unknown> | null {
  return getNestedRecord(value, 'data') ?? (value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null);
}

function hasPaymentMethod(value: unknown, method: string): boolean {
  const methods = Array.isArray((value as Record<string, unknown> | null)?.allMethods)
    ? ((value as Record<string, unknown>).allMethods as unknown[])
    : [];
  if (
    methods.some(
      (entry) =>
        entry &&
        typeof entry === 'object' &&
        ((entry as Record<string, unknown>).id === method ||
          (entry as Record<string, unknown>).groupName === method)
    )
  ) {
    return true;
  }
  const cod = getNestedRecord(value, 'cod');
  const swiggyMoney = getNestedRecord(value, 'swiggyMoney');
  return (
    (cod?.available === true && cod.id === method) ||
    (swiggyMoney?.available === true && swiggyMoney.id === method)
  );
}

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
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      id,
      req.studentId!,
      validMenuId,
      input.mealType,
      mealDate,
      input.reason,
      input.notes,
      input.budgetInr,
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
        createdAt: r.created_at
      }))
    });
  });

  // Live Swiggy Food discovery and MCP tool access
  router.get(
    '/swiggy/addresses',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const page = typeof req.query.page === 'string' ? Number(req.query.page) : 1;
      if (!Number.isInteger(page) || page < 1) {
        throw new HttpError(400, 'INVALID_ADDRESS_PAGE', 'Address page must be a positive integer.');
      }
      const addresses = await callLiveTool(swiggyProvider, req.studentId!, 'get_addresses', { page });
      res.json({ addresses });
    })
  );

  router.get(
    '/food/discover',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const addressId = typeof req.query.addressId === 'string' ? req.query.addressId : '';
      if (!query || !addressId) {
        throw new HttpError(400, 'INVALID_SEARCH', 'Search text and a saved Swiggy address are required.');
      }

      const [restaurants, dishes] = await Promise.all([
        callLiveTool(swiggyProvider, req.studentId!, 'search_restaurants', {
          query,
          addressId
        }),
        callLiveTool(swiggyProvider, req.studentId!, 'search_menu', {
          query,
          addressId
        })
      ]);
      res.json({ restaurants, dishes });
    })
  );

  router.get(
    '/food/restaurants/:id',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const addressId = typeof req.query.addressId === 'string' ? req.query.addressId : '';
      if (!addressId) {
        throw new HttpError(400, 'ADDRESS_REQUIRED', 'Select a saved Swiggy delivery address first.');
      }
      const menu = await callLiveTool(swiggyProvider, req.studentId!, 'get_restaurant_menu', {
        restaurantId: String(req.params.id),
        addressId
      });
      res.json({ menu });
    })
  );

  // All cart data comes from Swiggy; cartItems preserve Swiggy menu IDs and customizations.
  router.get(
    '/cart',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const addressId = typeof req.query.addressId === 'string' ? req.query.addressId : '';
      if (!addressId) {
        throw new HttpError(400, 'ADDRESS_REQUIRED', 'Select a saved Swiggy delivery address first.');
      }
      const cart = await callLiveTool(swiggyProvider, req.studentId!, 'get_food_cart', { addressId });
      res.json({ cart });
    })
  );

  router.post(
    '/cart/items',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const input = CartAddSchema.parse(req.body);
      const current = await callLiveTool(swiggyProvider, req.studentId!, 'get_food_cart', {
        addressId: input.addressId
      });
      const currentCart = getNestedRecord(current, 'data');
      const currentRestaurant = getNestedRecord(currentCart, 'restaurant');
      if (
        currentRestaurant?.id &&
        currentRestaurant.id !== input.restaurantId
      ) {
        throw new HttpError(
          409,
          'CART_RESTAURANT_MISMATCH',
          'Your Swiggy cart contains another restaurant. Clear it and confirm before replacing its items.'
        );
      }

      await callLiveTool(swiggyProvider, req.studentId!, 'update_food_cart', {
        addressId: input.addressId,
        restaurantId: input.restaurantId,
        restaurantName: input.restaurantName,
        cartItems: input.cartItems
      });
      const cart = await callLiveTool(swiggyProvider, req.studentId!, 'get_food_cart', {
        addressId: input.addressId,
        restaurantName: input.restaurantName
      });
      res.json({ cart });
    })
  );

  router.put(
    '/cart/items',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const input = CartAddSchema.parse(req.body);
      await callLiveTool(swiggyProvider, req.studentId!, 'update_food_cart', {
        addressId: input.addressId,
        restaurantId: input.restaurantId,
        restaurantName: input.restaurantName,
        cartItems: input.cartItems
      });
      const cart = await callLiveTool(swiggyProvider, req.studentId!, 'get_food_cart', {
        addressId: input.addressId,
        restaurantName: input.restaurantName
      });
      res.json({ cart });
    })
  );

  router.post(
    '/cart/coupon',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const input = CouponSchema.parse(req.body);
      await callLiveTool(swiggyProvider, req.studentId!, 'apply_food_coupon', {
        addressId: input.addressId,
        couponCode: input.couponCode,
        cartId: input.cartId
      });
      const cart = await callLiveTool(swiggyProvider, req.studentId!, 'get_food_cart', {
        addressId: input.addressId
      });
      res.json({ cart });
    })
  );

  router.delete(
    '/cart',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      await callLiveTool(swiggyProvider, req.studentId!, 'flush_food_cart', {});
      res.json({ cleared: true });
    })
  );

  router.post(
    '/orders/prepare',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const { addressId } = OrderPrepareSchema.parse(req.body);
      const cart = await callLiveTool(swiggyProvider, req.studentId!, 'get_food_cart', {
        addressId
      });
      if (!hasCartItems(cart)) {
        throw new HttpError(409, 'EMPTY_CART', 'Your live Swiggy cart is empty.');
      }
      const payableAmount = getCartPayableAmount(cart);
      if (payableAmount === null) {
        throw new HttpError(
          502,
          'INVALID_SWIGGY_CART',
          'Swiggy did not return a payable cart total. Refresh the live cart before checkout.'
        );
      }
      if (payableAmount > 1000) {
        throw new HttpError(
          400,
          'SWIGGY_ORDER_LIMIT_EXCEEDED',
          'Swiggy Builders Club Food orders are limited to ₹1,000. Reduce the live cart total before checkout.'
        );
      }
      const paymentOptions = await callLiveTool(
        swiggyProvider,
        req.studentId!,
        'get_payment_options',
        { addressId }
      );
      const confirmationId = crypto.randomUUID();
      const expiresAt = Date.now() + 5 * 60 * 1000;
      db.prepare('DELETE FROM swiggy_order_confirmations WHERE expires_at <= ?').run(Date.now());
      db.prepare(
        `INSERT INTO swiggy_order_confirmations
          (id, student_id, address_id, cart_snapshot, payment_options_snapshot, expires_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        confirmationId,
        req.studentId!,
        addressId,
        JSON.stringify(cart),
        JSON.stringify(paymentOptions),
        expiresAt
      );
      res.json({ confirmationId, expiresAt, cart, paymentOptions });
    })
  );

  router.post(
    '/orders',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const input = OrderCreateSchema.parse(req.body);
      const confirmation = db
        .prepare(
          `SELECT address_id, cart_snapshot, payment_options_snapshot, expires_at
           FROM swiggy_order_confirmations WHERE id = ? AND student_id = ?`
        )
        .get(input.confirmationId, req.studentId!) as
        | {
            address_id: string;
            cart_snapshot: string;
            payment_options_snapshot: string;
            expires_at: number;
          }
        | undefined;
      if (
        !confirmation ||
        confirmation.address_id !== input.addressId ||
        confirmation.expires_at <= Date.now()
      ) {
        throw new HttpError(
          409,
          'ORDER_REVIEW_EXPIRED',
          'The reviewed cart has expired. Review your live cart and payment options again before ordering.'
        );
      }

      const cart = await callLiveTool(swiggyProvider, req.studentId!, 'get_food_cart', {
        addressId: input.addressId
      });
      if (!hasCartItems(cart) || JSON.stringify(cart) !== confirmation.cart_snapshot) {
        db.prepare('DELETE FROM swiggy_order_confirmations WHERE id = ?').run(input.confirmationId);
        throw new HttpError(
          409,
          'CART_CHANGED',
          'The live cart changed after review. Review the updated items and total before placing the order.'
        );
      }
      const paymentOptions = await callLiveTool(
        swiggyProvider,
        req.studentId!,
        'get_payment_options',
        { addressId: input.addressId }
      );
      if (
        JSON.stringify(paymentOptions) !== confirmation.payment_options_snapshot ||
        !hasPaymentMethod(paymentOptions, input.paymentMethod)
      ) {
        db.prepare('DELETE FROM swiggy_order_confirmations WHERE id = ?').run(input.confirmationId);
        throw new HttpError(
          409,
          'PAYMENT_OPTION_CHANGED',
          'The available payment options changed. Review them again before placing the order.'
        );
      }
      if (input.intentApp && input.paymentMethod !== 'UPI') {
        throw new HttpError(400, 'INVALID_PAYMENT_METHOD', 'intentApp is only valid for a UPI payment.');
      }
      if (input.generateUPIQR && input.paymentMethod !== 'UPI') {
        throw new HttpError(400, 'INVALID_PAYMENT_METHOD', 'QR checkout is only valid for UPI.');
      }

      db.prepare('DELETE FROM swiggy_order_confirmations WHERE id = ?').run(input.confirmationId);
      const order = await callLiveTool(swiggyProvider, req.studentId!, 'place_food_order', {
        addressId: input.addressId,
        paymentMethod: input.paymentMethod,
        intentApp: input.intentApp,
        generateUPIQR: input.generateUPIQR,
        noteToRestaurant: input.noteToRestaurant
      });
      const orderData = getPaymentData(order);
      if (!orderData) {
        throw new HttpError(
          502,
          'INVALID_SWIGGY_ORDER_RESPONSE',
          'Swiggy returned no machine-readable order result. Check your Swiggy app before attempting another order.'
        );
      }
      if (orderData.status === 'PENDING_PAYMENT') {
        const orderId = typeof orderData.orderId === 'string' ? orderData.orderId : '';
        const paasId = typeof orderData.paasId === 'string' ? orderData.paasId : '';
        const pollingInterval = typeof orderData.pollingIntervalInMs === 'number'
          ? orderData.pollingIntervalInMs
          : 0;
        const maxPollTime = typeof orderData.maxTimeToPollForInMs === 'number'
          ? orderData.maxTimeToPollForInMs
          : 0;
        if (
          !orderId ||
          !paasId ||
          typeof orderData.addressId !== 'string' ||
          pollingInterval <= 0 ||
          maxPollTime <= 0
        ) {
          throw new HttpError(
            502,
            'INVALID_SWIGGY_PAYMENT_RESPONSE',
            'Swiggy created a pending payment but omitted required payment-status details. Check your Swiggy app; do not place another order.'
          );
        }
        const now = Date.now();
        db.prepare(
          `INSERT INTO swiggy_pending_payments
            (order_id, student_id, payment_data, next_poll_at, expires_at, terminal_status, created_at)
           VALUES (?, ?, ?, ?, ?, NULL, ?)`
        ).run(
          orderId,
          req.studentId!,
          JSON.stringify(orderData),
          now + pollingInterval,
          now + maxPollTime,
          new Date(now).toISOString()
        );
      }
      res.status(orderData.status === 'PENDING_PAYMENT' ? 202 : 201).json({ order });
    })
  );

  router.post(
    '/orders/:id/payment-status',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const orderId = String(req.params.id);
      const pending = db
        .prepare(
          `SELECT payment_data, next_poll_at, expires_at, terminal_status
           FROM swiggy_pending_payments WHERE order_id = ? AND student_id = ?`
        )
        .get(orderId, req.studentId!) as
        | {
            payment_data: string;
            next_poll_at: number;
            expires_at: number;
            terminal_status: string | null;
          }
        | undefined;
      if (!pending) {
        throw new HttpError(404, 'PAYMENT_SESSION_NOT_FOUND', 'No pending Swiggy payment is available for this order.');
      }
      if (pending.terminal_status) {
        throw new HttpError(
          409,
          'PAYMENT_SESSION_TERMINAL',
          `This Swiggy payment has already reached a terminal state: ${pending.terminal_status}.`
        );
      }
      const now = Date.now();
      if (pending.expires_at <= now) {
        db.prepare(
          `UPDATE swiggy_pending_payments SET terminal_status = 'expired'
           WHERE order_id = ? AND student_id = ?`
        ).run(orderId, req.studentId!);
        throw new HttpError(
          409,
          'PAYMENT_SESSION_EXPIRED',
          'The Swiggy payment status window expired. Check your Swiggy app before taking any further action.'
        );
      }
      if (pending.next_poll_at > now) {
        throw new HttpError(
          429,
          'PAYMENT_POLL_TOO_EARLY',
          `Wait ${Math.ceil((pending.next_poll_at - now) / 1000)} seconds before checking this payment again.`
        );
      }

      const paymentData = JSON.parse(pending.payment_data) as Record<string, unknown>;
      const pollingInterval = Number(paymentData.pollingIntervalInMs);
      db.prepare(
        `UPDATE swiggy_pending_payments SET next_poll_at = ?
         WHERE order_id = ? AND student_id = ?`
      ).run(now + pollingInterval, orderId, req.studentId!);
      const checkArgs: Record<string, unknown> = {
        paasId: paymentData.paasId,
        orderId: paymentData.orderId,
        addressId: paymentData.addressId,
        cartId: paymentData.cartId
      };
      if (typeof paymentData.lat === 'number') checkArgs.lat = paymentData.lat;
      if (typeof paymentData.lng === 'number') checkArgs.lng = paymentData.lng;
      const rawStatus = await callLiveTool(
        swiggyProvider,
        req.studentId!,
        'check_payment_status',
        checkArgs
      );
      const paymentStatus = getPaymentData(rawStatus);
      if (!paymentStatus || paymentStatus.terminal !== true) {
        res.json({ paymentStatus: rawStatus, confirmedOrder: null });
        return;
      }

      if (paymentStatus.isTerminalSuccess !== true) {
        const terminalStatus = typeof paymentStatus.status === 'string'
          ? paymentStatus.status
          : 'payment_failed';
        db.prepare(
          `UPDATE swiggy_pending_payments SET terminal_status = ?
           WHERE order_id = ? AND student_id = ?`
        ).run(terminalStatus, orderId, req.studentId!);
        res.json({ paymentStatus: rawStatus, confirmedOrder: null });
        return;
      }

      if (paymentStatus.confirmed === true) {
        db.prepare(
          `UPDATE swiggy_pending_payments SET terminal_status = 'confirmed'
           WHERE order_id = ? AND student_id = ?`
        ).run(orderId, req.studentId!);
        res.json({ paymentStatus: rawStatus, confirmedOrder: paymentStatus });
        return;
      }

      const confirmArgs: Record<string, unknown> = {
        orderId: paymentData.orderId,
        addressId: paymentData.addressId
      };
      if (typeof paymentData.cartId === 'string') confirmArgs.cartId = paymentData.cartId;
      if (typeof paymentData.lat === 'number') confirmArgs.lat = paymentData.lat;
      if (typeof paymentData.lng === 'number') confirmArgs.lng = paymentData.lng;
      const rawConfirmation = await callLiveTool(
        swiggyProvider,
        req.studentId!,
        'confirm_order',
        confirmArgs
      );
      const confirmation = getPaymentData(rawConfirmation);
      if (confirmation?.result === 'success') {
        db.prepare(
          `UPDATE swiggy_pending_payments SET terminal_status = 'confirmed'
           WHERE order_id = ? AND student_id = ?`
        ).run(orderId, req.studentId!);
      } else if (confirmation?.result === 'failed') {
        db.prepare(
          `UPDATE swiggy_pending_payments SET terminal_status = 'failed'
           WHERE order_id = ? AND student_id = ?`
        ).run(orderId, req.studentId!);
      }
      res.json({ paymentStatus: rawStatus, confirmedOrder: rawConfirmation });
    })
  );

  router.get('/orders/pending-payment', requireSession, (req: AuthenticatedRequest, res) => {
    const payments = db
      .prepare(
        `SELECT payment_data, next_poll_at, expires_at
         FROM swiggy_pending_payments
         WHERE student_id = ? AND terminal_status IS NULL
         ORDER BY created_at DESC`
      )
      .all(req.studentId!) as Array<{
      payment_data: string;
      next_poll_at: number;
      expires_at: number;
    }>;
    res.json({
      payments: payments.map((payment) => ({
        ...JSON.parse(payment.payment_data) as Record<string, unknown>,
        nextPollAt: payment.next_poll_at,
        expiresAt: payment.expires_at
      }))
    });
  });

  router.get(
    '/orders',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const addressId = typeof req.query.addressId === 'string' ? req.query.addressId : '';
      if (!addressId) {
        throw new HttpError(400, 'ADDRESS_REQUIRED', 'Select a saved Swiggy delivery address first.');
      }
      const orders = await callLiveTool(swiggyProvider, req.studentId!, 'get_food_orders', {
        addressId
      });
      res.json({ orders });
    })
  );

  router.get(
    '/orders/:id',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const order = await callLiveTool(swiggyProvider, req.studentId!, 'track_food_order', {
        orderId: String(req.params.id)
      });
      res.json({ order });
    })
  );

  // Generic access is limited to the documented Food tools; order placement uses the reviewed flow above.
  router.post(
    '/swiggy/tools',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const input = SwiggyToolCallSchema.parse(req.body);
      if (
        input.name === 'place_food_order' ||
        input.name === 'check_payment_status' ||
        input.name === 'confirm_order'
      ) {
        throw new HttpError(
          400,
          'ORDER_CONFIRMATION_REQUIRED',
          'Use the reviewed checkout and payment flow. Order placement requires a fresh cart review and explicit user confirmation.'
        );
      }
      const result = await callLiveTool(
        swiggyProvider,
        req.studentId!,
        input.name,
        input.arguments
      );
      res.json({ result });
    })
  );

  // Swiggy OAuth 2.1 / PKCE
  router.get('/swiggy/status', (req: AuthenticatedRequest, res) => {
    res.json({ status: swiggyProvider.getStatus(req.studentId) });
  });

  router.post(
    '/swiggy/oauth/start',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const status = swiggyProvider.getStatus(req.studentId);
      if (!status.configured) {
        throw new HttpError(
          503,
          'SWIGGY_MCP_UNAVAILABLE',
          status.message ?? 'Swiggy production integration is not configured.'
        );
      }
      try {
        const result = await swiggyProvider.createPkceAuthorizationUrl(req.studentId!);
        res.json(result);
      } catch (error) {
        throw new HttpError(
          502,
          'SWIGGY_OAUTH_START_FAILED',
          error instanceof Error ? error.message : 'Swiggy OAuth authorization could not be started.'
        );
      }
    })
  );

  router.get(
    '/swiggy/oauth/callback',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      const code = typeof req.query.code === 'string' ? req.query.code : '';
      const state = typeof req.query.state === 'string' ? req.query.state : '';
      const oauthError = typeof req.query.error_description === 'string'
        ? req.query.error_description
        : typeof req.query.error === 'string'
          ? req.query.error
          : '';
      if (oauthError) {
        throw new HttpError(401, 'SWIGGY_OAUTH_DENIED', `Swiggy authorization was not completed: ${oauthError}`);
      }
      if (!code || !state) {
        throw new HttpError(400, 'INVALID_OAUTH_CALLBACK', 'Missing OAuth code or state parameter.');
      }
      try {
        await swiggyProvider.exchangeAuthorizationCode(req.studentId!, state, code);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Swiggy OAuth token exchange failed.';
        const invalidState = /invalid, expired, or mismatched/i.test(message);
        throw new HttpError(
          invalidState ? 400 : 502,
          invalidState ? 'INVALID_OAUTH_STATE' : 'SWIGGY_OAUTH_EXCHANGE_FAILED',
          message
        );
      }
      res.redirect('/profile?swiggy=connected');
    })
  );

  router.post(
    '/swiggy/disconnect',
    requireSession,
    asyncRoute(async (rawReq, res) => {
      const req = rawReq as AuthenticatedRequest;
      try {
        await swiggyProvider.disconnect(req.studentId!);
        res.json({ status: swiggyProvider.getStatus(req.studentId) });
      } catch (error) {
        throw new HttpError(
          502,
          'SWIGGY_LOGOUT_FAILED',
          error instanceof Error ? error.message : 'Swiggy logout could not be completed.'
        );
      }
    })
  );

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
      orders: 0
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
      orders: [],
      swiggyOrdersStoredLocally: false,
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
