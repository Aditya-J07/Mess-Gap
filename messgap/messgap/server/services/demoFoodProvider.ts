import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import type {
  CartItemRecord,
  CartSummary,
  FoodDiscoveryFilter,
  FoodItemSummary,
  FoodProvider,
  OrderRecord,
  RestaurantDetail,
  RestaurantSummary
} from './foodProvider.js';

interface RestaurantRow {
  id: string;
  name: string;
  cuisine: string;
  area: string;
  distance_km: number;
  delivery_mins: number;
  rating: number;
  is_pure_veg: number;
  offer_text: string;
  image_url: string;
  avg_cost_for_one: number;
  tags_json: string;
}

interface FoodItemRow {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_rating: number;
  delivery_mins: number;
  offer_text: string;
  name: string;
  description: string;
  price_inr: number;
  is_veg: number;
  meal_types_json: string;
  cuisine: string;
  image_url: string;
  is_available: number;
  tags_json: string;
}

function safeParseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapRestaurant(row: RestaurantRow): RestaurantSummary {
  return {
    id: row.id,
    name: row.name,
    cuisine: row.cuisine,
    area: row.area,
    distanceKm: row.distance_km,
    deliveryMins: row.delivery_mins,
    rating: row.rating,
    isPureVeg: row.is_pure_veg === 1,
    offerText: row.offer_text,
    imageUrl: row.image_url,
    avgCostForOne: row.avg_cost_for_one,
    tags: safeParseArray(row.tags_json),
    isSimulated: true
  };
}

function mapFoodItem(row: FoodItemRow): FoodItemSummary {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name,
    restaurantRating: row.restaurant_rating,
    deliveryMins: row.delivery_mins,
    offerText: row.offer_text,
    name: row.name,
    description: row.description,
    priceInr: row.price_inr,
    isVeg: row.is_veg === 1,
    mealTypes: safeParseArray(row.meal_types_json),
    cuisine: row.cuisine,
    imageUrl: row.image_url,
    isAvailable: row.is_available === 1,
    tags: safeParseArray(row.tags_json),
    isSimulated: true
  };
}

export class DemoFoodProvider implements FoodProvider {
  readonly providerName = 'demo' as const;

  constructor(private readonly db: Database.Database) {}

  async discoverFood(filter: FoodDiscoveryFilter): Promise<{
    restaurants: RestaurantSummary[];
    items: FoodItemSummary[];
    isSimulated: boolean;
  }> {
    const restaurantRows = this.db
      .prepare('SELECT * FROM demo_restaurants ORDER BY rating DESC')
      .all() as RestaurantRow[];

    const itemRows = this.db
      .prepare(
        `
        SELECT
          f.*,
          r.name AS restaurant_name,
          r.rating AS restaurant_rating,
          r.delivery_mins AS delivery_mins,
          r.offer_text AS offer_text
        FROM demo_food_items f
        JOIN demo_restaurants r ON r.id = f.restaurant_id
        WHERE f.is_available = 1
        ORDER BY f.price_inr ASC
        `
      )
      .all() as FoodItemRow[];

    let items = itemRows.map(mapFoodItem);

    if (typeof filter.budgetInr === 'number' && filter.budgetInr > 0) {
      items = items.filter((item) => item.priceInr <= filter.budgetInr!);
    }

    if (filter.cuisine && filter.cuisine !== 'All') {
      const target = filter.cuisine.toLowerCase();
      items = items.filter((item) => item.cuisine.toLowerCase() === target);
    }

    if (filter.dietary && filter.dietary !== 'All') {
      if (filter.dietary === 'Veg' || filter.dietary === 'Vegan' || filter.dietary === 'Jain') {
        items = items.filter((item) => item.isVeg);
      } else if (filter.dietary === 'Non-Veg') {
        items = items.filter((item) => !item.isVeg);
      }
    }

    if (filter.mealType && filter.mealType !== 'All') {
      const targetMeal = filter.mealType.toLowerCase();
      items = items.filter((item) =>
        item.mealTypes.some((m) => m.toLowerCase() === targetMeal)
      );
    }

    if (filter.query && filter.query.trim().length > 0) {
      const q = filter.query.trim().toLowerCase();
      items = items.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.restaurantName.toLowerCase().includes(q) ||
          item.cuisine.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
      );
    }

    const matchingRestaurantIds = new Set(items.map((i) => i.restaurantId));
    const restaurants = restaurantRows
      .map(mapRestaurant)
      .filter((r) => matchingRestaurantIds.size === 0 || matchingRestaurantIds.has(r.id));

    return {
      restaurants,
      items,
      isSimulated: true
    };
  }

  async getRestaurantDetails(restaurantId: string): Promise<RestaurantDetail | null> {
    const restRow = this.db
      .prepare('SELECT * FROM demo_restaurants WHERE id = ?')
      .get(restaurantId) as RestaurantRow | undefined;

    if (!restRow) {
      return null;
    }

    const itemRows = this.db
      .prepare(
        `
        SELECT
          f.*,
          r.name AS restaurant_name,
          r.rating AS restaurant_rating,
          r.delivery_mins AS delivery_mins,
          r.offer_text AS offer_text
        FROM demo_food_items f
        JOIN demo_restaurants r ON r.id = f.restaurant_id
        WHERE f.restaurant_id = ? AND f.is_available = 1
        ORDER BY f.price_inr ASC
        `
      )
      .all(restaurantId) as FoodItemRow[];

    return {
      restaurant: mapRestaurant(restRow),
      items: itemRows.map(mapFoodItem)
    };
  }

  getOrCreateCart(studentId: string): CartSummary {
    let cartRow = this.db
      .prepare('SELECT * FROM carts WHERE student_id = ?')
      .get(studentId) as
      | {
          id: string;
          student_id: string;
          provider: 'demo' | 'swiggy';
          restaurant_id: string | null;
          restaurant_name: string | null;
          coupon_code: string | null;
          discount_inr: number;
          updated_at: string;
        }
      | undefined;

    if (!cartRow) {
      const id = `cart-${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      this.db
        .prepare(
          `INSERT INTO carts (id, student_id, provider, restaurant_id, restaurant_name, coupon_code, discount_inr, updated_at)
           VALUES (?, ?, 'demo', NULL, NULL, NULL, 0, ?)`
        )
        .run(id, studentId, now);
      cartRow = {
        id,
        student_id: studentId,
        provider: 'demo',
        restaurant_id: null,
        restaurant_name: null,
        coupon_code: null,
        discount_inr: 0,
        updated_at: now
      };
    }

    const itemRows = this.db
      .prepare('SELECT * FROM cart_items WHERE cart_id = ? ORDER BY rowid ASC')
      .all(cartRow.id) as Array<{
      id: string;
      food_item_id: string;
      name: string;
      price_inr: number;
      quantity: number;
      is_veg: number;
      image_url: string;
    }>;

    const items: CartItemRecord[] = itemRows.map((r) => ({
      id: r.id,
      foodItemId: r.food_item_id,
      name: r.name,
      priceInr: r.price_inr,
      quantity: r.quantity,
      isVeg: r.is_veg === 1,
      imageUrl: r.image_url
    }));

    const subtotalInr = items.reduce((sum, i) => sum + i.priceInr * i.quantity, 0);
    const deliveryFeeInr = items.length > 0 ? (subtotalInr >= 149 ? 15 : 25) : 0;
    const discountInr = Math.min(cartRow.discount_inr, subtotalInr);
    const totalInr = Math.max(0, subtotalInr + deliveryFeeInr - discountInr);

    return {
      id: cartRow.id,
      provider: cartRow.provider,
      restaurantId: cartRow.restaurant_id,
      restaurantName: cartRow.restaurant_name,
      couponCode: cartRow.coupon_code,
      discountInr,
      subtotalInr,
      deliveryFeeInr,
      totalInr,
      items,
      isSimulated: true
    };
  }

  addToCart(studentId: string, foodItemId: string, quantity = 1): CartSummary {
    const food = this.db
      .prepare(
        `SELECT f.*, r.name as restaurant_name
         FROM demo_food_items f
         JOIN demo_restaurants r ON r.id = f.restaurant_id
         WHERE f.id = ?`
      )
      .get(foodItemId) as
      | {
          id: string;
          restaurant_id: string;
          restaurant_name: string;
          name: string;
          price_inr: number;
          is_veg: number;
          image_url: string;
        }
      | undefined;

    if (!food) {
      throw new Error('Food item not found');
    }

    const cart = this.getOrCreateCart(studentId);
    const now = new Date().toISOString();

    const tx = this.db.transaction(() => {
      // Single-restaurant cart rule: if switching restaurants, reset cart items
      if (cart.restaurantId && cart.restaurantId !== food.restaurant_id) {
        this.db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cart.id);
        this.db
          .prepare(
            `UPDATE carts SET restaurant_id = ?, restaurant_name = ?, coupon_code = NULL, discount_inr = 0, updated_at = ? WHERE id = ?`
          )
          .run(food.restaurant_id, food.restaurant_name, now, cart.id);
      } else if (!cart.restaurantId) {
        this.db
          .prepare(
            `UPDATE carts SET restaurant_id = ?, restaurant_name = ?, updated_at = ? WHERE id = ?`
          )
          .run(food.restaurant_id, food.restaurant_name, now, cart.id);
      }

      const existingItem = this.db
        .prepare('SELECT id, quantity FROM cart_items WHERE cart_id = ? AND food_item_id = ?')
        .get(cart.id, food.id) as { id: string; quantity: number } | undefined;

      if (existingItem) {
        const nextQty = Math.min(20, existingItem.quantity + quantity);
        this.db
          .prepare('UPDATE cart_items SET quantity = ? WHERE id = ?')
          .run(nextQty, existingItem.id);
      } else {
        this.db
          .prepare(
            `INSERT INTO cart_items (id, cart_id, food_item_id, name, price_inr, quantity, is_veg, image_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            `citem-${crypto.randomUUID()}`,
            cart.id,
            food.id,
            food.name,
            food.price_inr,
            Math.min(20, Math.max(1, quantity)),
            food.is_veg,
            food.image_url
          );
      }
    });

    tx();
    return this.getOrCreateCart(studentId);
  }

  updateCartItemQuantity(studentId: string, cartItemId: string, quantity: number): CartSummary {
    const cart = this.getOrCreateCart(studentId);
    const now = new Date().toISOString();

    if (quantity <= 0) {
      this.db
        .prepare('DELETE FROM cart_items WHERE id = ? AND cart_id = ?')
        .run(cartItemId, cart.id);
    } else {
      this.db
        .prepare('UPDATE cart_items SET quantity = ? WHERE id = ? AND cart_id = ?')
        .run(Math.min(20, quantity), cartItemId, cart.id);
    }

    const remaining = this.db
      .prepare('SELECT COUNT(*) as cnt FROM cart_items WHERE cart_id = ?')
      .get(cart.id) as { cnt: number };

    if (remaining.cnt === 0) {
      this.db
        .prepare(
          `UPDATE carts SET restaurant_id = NULL, restaurant_name = NULL, coupon_code = NULL, discount_inr = 0, updated_at = ? WHERE id = ?`
        )
        .run(now, cart.id);
    } else {
      this.db.prepare('UPDATE carts SET updated_at = ? WHERE id = ?').run(now, cart.id);
    }

    return this.getOrCreateCart(studentId);
  }

  applyDemoCoupon(studentId: string, couponCode: string | null): CartSummary {
    const cart = this.getOrCreateCart(studentId);
    const now = new Date().toISOString();
    const normalized = couponCode?.trim().toUpperCase() || null;

    let discountInr = 0;
    if (normalized === 'MESSGAP25' && cart.subtotalInr >= 100) {
      discountInr = 25;
    } else if (normalized === 'HOSTEL20' && cart.subtotalInr >= 120) {
      discountInr = 20;
    }

    this.db
      .prepare('UPDATE carts SET coupon_code = ?, discount_inr = ?, updated_at = ? WHERE id = ?')
      .run(discountInr > 0 ? normalized : null, discountInr, now, cart.id);

    return this.getOrCreateCart(studentId);
  }

  clearCart(studentId: string): CartSummary {
    const cart = this.getOrCreateCart(studentId);
    const now = new Date().toISOString();
    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cart.id);
      this.db
        .prepare(
          `UPDATE carts SET restaurant_id = NULL, restaurant_name = NULL, coupon_code = NULL, discount_inr = 0, updated_at = ? WHERE id = ?`
        )
        .run(now, cart.id);
    });
    tx();
    return this.getOrCreateCart(studentId);
  }

  placeDemoOrder(
    studentId: string,
    params: {
      deliveryAddress: string;
      paymentMethod: string;
      skipId?: string | null;
      confirmedByUser: boolean;
    }
  ): OrderRecord {
    if (!params.confirmedByUser) {
      throw new Error('Explicit student confirmation is required before placing an order.');
    }

    const cart = this.getOrCreateCart(studentId);
    if (cart.items.length === 0 || !cart.restaurantId || !cart.restaurantName) {
      throw new Error('Cart is empty');
    }

    const orderId = `ord-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const now = new Date().toISOString();

    const tx = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO demo_orders (
            id, student_id, provider, external_order_id, restaurant_id, restaurant_name,
            subtotal_inr, delivery_fee_inr, discount_inr, total_inr, status,
            delivery_address, payment_method, is_simulated, skip_id, created_at, updated_at
          ) VALUES (?, ?, 'demo', NULL, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?, ?, 1, ?, ?, ?)`
        )
        .run(
          orderId,
          studentId,
          cart.restaurantId,
          cart.restaurantName,
          cart.subtotalInr,
          cart.deliveryFeeInr,
          cart.discountInr,
          cart.totalInr,
          params.deliveryAddress,
          params.paymentMethod,
          params.skipId || null,
          now,
          now
        );

      const insertOrderItem = this.db.prepare(`
        INSERT INTO demo_order_items (id, order_id, food_item_id, name, price_inr, quantity, is_veg)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      for (const item of cart.items) {
        insertOrderItem.run(
          `oitem-${crypto.randomUUID()}`,
          orderId,
          item.foodItemId,
          item.name,
          item.priceInr,
          item.quantity,
          item.isVeg ? 1 : 0
        );
      }

      this.db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cart.id);
      this.db
        .prepare(
          `UPDATE carts SET restaurant_id = NULL, restaurant_name = NULL, coupon_code = NULL, discount_inr = 0, updated_at = ? WHERE id = ?`
        )
        .run(now, cart.id);
    });

    tx();
    const created = this.getOrderById(studentId, orderId);
    if (!created) {
      throw new Error('Failed to retrieve created order');
    }
    return created;
  }

  getOrderById(studentId: string, orderId: string): OrderRecord | null {
    const row = this.db
      .prepare('SELECT * FROM demo_orders WHERE id = ? AND student_id = ?')
      .get(orderId, studentId) as
      | {
          id: string;
          provider: 'demo' | 'swiggy';
          external_order_id: string | null;
          restaurant_id: string;
          restaurant_name: string;
          subtotal_inr: number;
          delivery_fee_inr: number;
          discount_inr: number;
          total_inr: number;
          status: OrderRecord['status'];
          delivery_address: string;
          payment_method: string;
          is_simulated: number;
          skip_id: string | null;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    if (!row) {
      return null;
    }

    const items = this.db
      .prepare('SELECT * FROM demo_order_items WHERE order_id = ?')
      .all(orderId) as Array<{
      id: string;
      food_item_id: string;
      name: string;
      price_inr: number;
      quantity: number;
      is_veg: number;
    }>;

    return {
      id: row.id,
      provider: row.provider,
      externalOrderId: row.external_order_id,
      restaurantId: row.restaurant_id,
      restaurantName: row.restaurant_name,
      subtotalInr: row.subtotal_inr,
      deliveryFeeInr: row.delivery_fee_inr,
      discountInr: row.discount_inr,
      totalInr: row.total_inr,
      status: row.status,
      deliveryAddress: row.delivery_address,
      paymentMethod: row.payment_method,
      isSimulated: row.is_simulated === 1,
      skipId: row.skip_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      items: items.map((i) => ({
        id: i.id,
        foodItemId: i.food_item_id,
        name: i.name,
        priceInr: i.price_inr,
        quantity: i.quantity,
        isVeg: i.is_veg === 1
      }))
    };
  }

  listOrders(studentId: string): OrderRecord[] {
    const rows = this.db
      .prepare('SELECT id FROM demo_orders WHERE student_id = ? ORDER BY created_at DESC')
      .all(studentId) as Array<{ id: string }>;

    return rows
      .map((r) => this.getOrderById(studentId, r.id))
      .filter((o): o is OrderRecord => o !== null);
  }

  advanceOrderStatus(
    studentId: string,
    orderId: string,
    nextStatus?: OrderRecord['status']
  ): OrderRecord | null {
    const order = this.getOrderById(studentId, orderId);
    if (!order) return null;

    const progression: OrderRecord['status'][] = [
      'CONFIRMED',
      'PREPARING',
      'OUT_FOR_DELIVERY',
      'DELIVERED'
    ];
    const currentIdx = progression.indexOf(order.status);
    const targetStatus =
      nextStatus ||
      (currentIdx >= 0 && currentIdx < progression.length - 1
        ? progression[currentIdx + 1]
        : order.status);

    this.db
      .prepare('UPDATE demo_orders SET status = ?, updated_at = ? WHERE id = ? AND student_id = ?')
      .run(targetStatus, new Date().toISOString(), orderId, studentId);

    return this.getOrderById(studentId, orderId);
  }
}
