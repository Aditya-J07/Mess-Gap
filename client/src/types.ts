export type MealType = 'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner';
export type SkipReason =
  | 'taste'
  | 'repetition'
  | 'preference'
  | 'quality'
  | 'timing'
  | 'budget'
  | 'other';

export interface StudentProfile {
  id: string;
  name: string;
  college: string;
  hostelType: 'Hostel' | 'PG' | 'Flat' | 'Other';
  location: string;
  defaultBudgetInr: number;
  dietaryPreference: 'Veg' | 'Non-Veg' | 'Eggetarian' | 'Vegan' | 'Jain';
  isDemoProfile: boolean;
  createdAt: string;
  updatedAt: string;
  preferences: {
    cuisines: string[];
    spiceLevel: 'Mild' | 'Medium' | 'Spicy';
  };
}

export interface MessMenuItem {
  id: string;
  messMenuId: string;
  name: string;
  category: string;
  isVeg: boolean;
  caloriesEst: number | null;
}

export interface MessMenu {
  id: string;
  dayOfWeek: string;
  mealType: MealType;
  title: string;
  timingLabel: string;
  items: MessMenuItem[];
}

export interface MealSkip {
  id: string;
  messMenuId: string | null;
  mealType: MealType;
  mealDate: string;
  reason: SkipReason;
  notes: string;
  budgetInr: number;
  createdAt: string;
}

export interface SwiggyAddress {
  id: string;
  addressLine: string;
  phoneNumber: string;
  addressCategory?: string;
  addressTag?: string;
}

export interface SwiggyAddresses {
  addresses: SwiggyAddress[];
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
  resolution?: {
    defaultAddressId?: string;
    resolutionSource: string;
    needsUserClarification: boolean;
    candidateAddressIds: string[];
  };
}

export interface SwiggyCartItem {
  menu_item_id: string;
  name: string;
  imageUrl?: string;
  quantity: number;
  is_veg?: boolean | string | number;
  subtotal?: number;
  total?: number;
  final_price?: number;
  in_stock?: boolean;
  variants?: Array<Record<string, unknown>>;
  addons?: Array<Record<string, unknown>>;
  valid_addons?: Array<Record<string, unknown>>;
}

export interface SwiggyFoodCart {
  addressId?: string;
  data?: {
    cart_id?: string;
    restaurant?: { id?: string; name?: string; area?: string } | null;
    items?: SwiggyCartItem[];
    item_count?: number;
    pricing?: {
      item_total?: number;
      delivery_charge?: number;
      taxes_and_charges?: number;
      to_pay?: number;
    };
    offers?: {
      coupon_applied?: string | null;
      coupon_discount?: number;
    };
  };
  availablePaymentMethods?: string[];
  paymentOptions?: Record<string, unknown> | null;
  gpoError?: string;
}

export interface SwiggyRestaurant {
  id?: string;
  name: string;
  cuisines?: string[];
  avgRating?: number;
  costForTwo?: string;
  areaName?: string;
  distanceKm?: number;
  deliveryTimeMinutes?: number;
  veg?: boolean;
  offer?: string;
  imageUrl?: string;
  availabilityStatus?: string;
}

export interface SwiggyDish {
  menu_item_id?: string;
  id?: string;
  name: string;
  price?: number;
  isVeg?: boolean;
  description?: string;
  imageUrl?: string;
  category?: string;
  inStock?: boolean | number;
  restaurantId?: string;
  restaurant_id?: string;
  restaurantName?: string;
  restaurant_name?: string;
  restaurantRating?: number;
  deliveryTimeMinutes?: number;
  hasVariants?: boolean;
  hasAddons?: boolean;
  variations?: Array<Record<string, unknown>>;
  variantsV2?: Array<Record<string, unknown>>;
  addons?: Array<Record<string, unknown>>;
}

export interface SwiggyOrderSummary {
  orderId: string;
  title?: string;
  subtitle?: string;
  etaText?: string;
  orderStatus?: string;
  progressPercentage?: string;
  trackUrl?: string;
}

export interface SwiggyStatus {
  enabled: boolean;
  configured: boolean;
  authenticated: boolean;
  endpoint: string;
  oauthBaseUrl: string;
  modeLabel:
    | 'Live Swiggy MCP'
    | 'Swiggy MCP configured; account not connected'
    | 'Swiggy MCP unavailable';
  message: string | null;
  documentedTools: string[];
}
