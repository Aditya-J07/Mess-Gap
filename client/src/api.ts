import type {
  MealSkip,
  MealType,
  MessMenu,
  MessMenuItem,
  SkipReason,
  StudentProfile,
  SwiggyStatus,
  SwiggyAddresses,
  SwiggyFoodCart,
  SwiggyDish,
  SwiggyRestaurant,
  SwiggyOrderSummary
} from './types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string };
      if (body.message) message = body.message;
    } catch {
      // ignore non-json
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const api = {
  bootstrapSession: () =>
    request<{ isNew: boolean; profile: StudentProfile; swiggyStatus: SwiggyStatus }>(
      '/api/session/bootstrap',
      { method: 'POST' }
    ),

  completeOnboarding: (payload: {
    name: string;
    college: string;
    hostelType: 'Hostel' | 'PG' | 'Flat' | 'Other';
    location: string;
    defaultBudgetInr: number;
    dietaryPreference: 'Veg' | 'Non-Veg' | 'Eggetarian' | 'Vegan' | 'Jain';
    cuisines: string[];
    spiceLevel: 'Mild' | 'Medium' | 'Spicy';
    analyticsConsent: boolean;
    feedbackConsent: boolean;
  }) =>
    request<{ profile: StudentProfile }>('/api/session/onboarding', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateProfile: (payload: Partial<{
    name: string;
    college: string;
    hostelType: 'Hostel' | 'PG' | 'Flat' | 'Other';
    location: string;
    defaultBudgetInr: number;
    dietaryPreference: 'Veg' | 'Non-Veg' | 'Eggetarian' | 'Vegan' | 'Jain';
    cuisines: string[];
    spiceLevel: 'Mild' | 'Medium' | 'Spicy';
  }>) =>
    request<{ profile: StudentProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  getMessMenus: (day?: string) =>
    request<{ menus: MessMenu[] }>(
      day ? `/api/mess-menu?day=${encodeURIComponent(day)}` : '/api/mess-menu'
    ),

  addMessMenuItem: (payload: {
    dayOfWeek: string;
    mealType: MealType;
    name: string;
    category: string;
    isVeg: boolean;
    caloriesEst?: number | null;
  }) =>
    request<{ item: MessMenuItem }>('/api/mess-menu/items', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateMessMenuItem: (
    itemId: string,
    payload: Partial<{
      name: string;
      category: string;
      isVeg: boolean;
      caloriesEst: number | null;
    }>
  ) =>
    request<{ item: MessMenuItem }>(`/api/mess-menu/items/${encodeURIComponent(itemId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  deleteMessMenuItem: (itemId: string) =>
    request<{ deleted: boolean }>(`/api/mess-menu/items/${encodeURIComponent(itemId)}`, {
      method: 'DELETE'
    }),

  createSkip: (payload: {
    messMenuId?: string | null;
    mealType: MealType;
    reason: SkipReason;
    notes?: string;
    budgetInr: number;
  }) =>
    request<{ skip: MealSkip }>('/api/skips', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  getSkips: () => request<{ skips: MealSkip[] }>('/api/skips'),

  getSwiggyAddresses: (page = 1) =>
    request<{ addresses: SwiggyAddresses }>(`/api/swiggy/addresses?page=${page}`),

  discoverFood: (params: { query: string; addressId: string }) => {
    const sp = new URLSearchParams();
    sp.set('q', params.query);
    sp.set('addressId', params.addressId);
    return request<{
      restaurants: { restaurants?: SwiggyRestaurant[]; [key: string]: unknown };
      dishes: { items?: SwiggyDish[]; [key: string]: unknown };
    }>(`/api/food/discover?${sp.toString()}`);
  },

  getRestaurantDetails: (id: string, addressId: string) =>
    request<{ menu: Record<string, unknown> }>(
      `/api/food/restaurants/${encodeURIComponent(id)}?addressId=${encodeURIComponent(addressId)}`
    ),

  getCart: (addressId: string) =>
    request<{ cart: SwiggyFoodCart }>(`/api/cart?addressId=${encodeURIComponent(addressId)}`),

  addToCart: (payload: {
    addressId: string;
    restaurantId: string;
    restaurantName?: string;
    cartItems: Array<Record<string, unknown>>;
  }) =>
    request<{ cart: SwiggyFoodCart }>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateCart: (payload: {
    addressId: string;
    restaurantId: string;
    restaurantName?: string;
    cartItems: Array<Record<string, unknown>>;
  }) =>
    request<{ cart: SwiggyFoodCart }>('/api/cart/items', {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  applyCoupon: (addressId: string, couponCode: string, cartId?: string) =>
    request<{ cart: SwiggyFoodCart }>('/api/cart/coupon', {
      method: 'POST',
      body: JSON.stringify({ addressId, couponCode, cartId })
    }),

  clearCart: () => request<{ cleared: boolean }>('/api/cart', { method: 'DELETE' }),

  prepareOrder: (addressId: string) =>
    request<{
      confirmationId: string;
      expiresAt: number;
      cart: SwiggyFoodCart;
      paymentOptions: Record<string, unknown>;
    }>('/api/orders/prepare', {
      method: 'POST',
      body: JSON.stringify({ addressId })
    }),

  placeOrder: (payload: {
    addressId: string;
    confirmationId: string;
    paymentMethod: string;
    intentApp?: string;
    generateUPIQR?: boolean;
    noteToRestaurant?: string;
    confirmedByUser: true;
  }) =>
    request<{ order: Record<string, unknown> }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  checkPaymentStatus: (orderId: string) =>
    request<{
      paymentStatus: Record<string, unknown>;
      confirmedOrder: Record<string, unknown> | null;
    }>(`/api/orders/${encodeURIComponent(orderId)}/payment-status`, {
      method: 'POST'
    }),

  getPendingPayments: () =>
    request<{ payments: Array<Record<string, unknown>> }>('/api/orders/pending-payment'),

  getOrders: (addressId: string) =>
    request<{ orders: { orders?: Array<Record<string, unknown>>; [key: string]: unknown } }>(
      `/api/orders?addressId=${encodeURIComponent(addressId)}`
    ),

  getOrder: (id: string) =>
    request<{ order: { orders?: SwiggyOrderSummary[]; [key: string]: unknown } }>(
      `/api/orders/${encodeURIComponent(id)}`
    ),

  callSwiggyTool: (name: string, args: Record<string, unknown> = {}) =>
    request<{ result: unknown }>('/api/swiggy/tools', {
      method: 'POST',
      body: JSON.stringify({ name, arguments: args })
    }),

  getSwiggyStatus: () => request<{ status: SwiggyStatus }>('/api/swiggy/status'),

  startSwiggyOAuth: () =>
    request<{ authorizeUrl: string }>('/api/swiggy/oauth/start', { method: 'POST' }),

  disconnectSwiggy: () =>
    request<{ status: SwiggyStatus }>('/api/swiggy/disconnect', { method: 'POST' }),

  getPrivacySummary: () =>
    request<{
      consent: { analyticsConsent: boolean; feedbackConsent: boolean; updatedAt: string | null };
      counts: { menus: number; skips: number; orders: number };
    }>('/api/privacy/summary'),

  updateConsent: (payload: { analyticsConsent: boolean; feedbackConsent: boolean }) =>
    request<{ consent: { analyticsConsent: boolean; feedbackConsent: boolean; updatedAt: string } }>(
      '/api/privacy/consent',
      {
        method: 'PUT',
        body: JSON.stringify(payload)
      }
    ),

  submitPrivateFeedback: (payload: { mealRating: number; privateNote: string }) =>
    request<{ saved: boolean; privateOnly: boolean }>('/api/privacy/feedback', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  deleteAccount: () => request<{ deleted: boolean }>('/api/privacy/account', { method: 'DELETE' })
};
