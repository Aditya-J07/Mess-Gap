import type {
  CartSummary,
  FoodItemSummary,
  MealSkip,
  MealType,
  MessMenu,
  MessMenuItem,
  OrderRecord,
  RestaurantSummary,
  SkipReason,
  StudentProfile,
  SwiggyStatus
} from './types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const requestUrl = url.startsWith('/api/') ? `/demo${url}` : url;
  const res = await fetch(requestUrl, {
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
    isDemo?: boolean;
  }) =>
    request<{ skip: MealSkip }>('/api/skips', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  getSkips: () => request<{ skips: MealSkip[] }>('/api/skips'),

  discoverFood: (params: {
    budget?: number;
    cuisine?: string;
    dietary?: string;
    mealType?: string;
    q?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params.budget) sp.set('budget', String(params.budget));
    if (params.cuisine && params.cuisine !== 'All') sp.set('cuisine', params.cuisine);
    if (params.dietary && params.dietary !== 'All') sp.set('dietary', params.dietary);
    if (params.mealType && params.mealType !== 'All') sp.set('mealType', params.mealType);
    if (params.q) sp.set('q', params.q);
    return request<{
      provider: string;
      swiggyStatus: SwiggyStatus;
      restaurants: RestaurantSummary[];
      items: FoodItemSummary[];
      isSimulated: boolean;
    }>(`/api/food/discover?${sp.toString()}`);
  },

  getRestaurantDetails: (id: string) =>
    request<{ restaurant: RestaurantSummary; items: FoodItemSummary[] }>(
      `/api/food/restaurants/${encodeURIComponent(id)}`
    ),

  getCart: () => request<{ cart: CartSummary }>('/api/cart'),

  addToCart: (foodItemId: string, quantity = 1) =>
    request<{ cart: CartSummary }>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({ foodItemId, quantity })
    }),

  updateCartItem: (itemId: string, quantity: number) =>
    request<{ cart: CartSummary }>(`/api/cart/items/${encodeURIComponent(itemId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity })
    }),

  applyCoupon: (couponCode: string | null) =>
    request<{ cart: CartSummary }>('/api/cart/coupon', {
      method: 'POST',
      body: JSON.stringify({ couponCode })
    }),

  clearCart: () => request<{ cart: CartSummary }>('/api/cart', { method: 'DELETE' }),

  placeOrder: (payload: {
    deliveryAddress: string;
    paymentMethod: 'Demo UPI' | 'Demo Cash on Delivery' | 'Demo Student Wallet';
    skipId?: string | null;
    confirmedByUser: true;
  }) =>
    request<{ order: OrderRecord }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  getOrders: () => request<{ orders: OrderRecord[] }>('/api/orders'),

  getOrder: (id: string) =>
    request<{ order: OrderRecord }>(`/api/orders/${encodeURIComponent(id)}`),

  advanceOrder: (id: string) =>
    request<{ order: OrderRecord }>(`/api/orders/${encodeURIComponent(id)}/advance`, {
      method: 'POST'
    }),

  getSwiggyStatus: () => request<{ status: SwiggyStatus }>('/api/swiggy/status'),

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
