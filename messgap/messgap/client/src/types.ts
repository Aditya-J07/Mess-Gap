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
  isDemo: boolean;
  createdAt: string;
}

export interface RestaurantSummary {
  id: string;
  name: string;
  cuisine: string;
  area: string;
  distanceKm: number;
  deliveryMins: number;
  rating: number;
  isPureVeg: boolean;
  offerText: string;
  imageUrl: string;
  avgCostForOne: number;
  tags: string[];
  isSimulated: boolean;
}

export interface FoodItemSummary {
  id: string;
  restaurantId: string;
  restaurantName: string;
  restaurantRating: number;
  deliveryMins: number;
  offerText: string;
  name: string;
  description: string;
  priceInr: number;
  isVeg: boolean;
  mealTypes: string[];
  cuisine: string;
  imageUrl: string;
  isAvailable: boolean;
  tags: string[];
  isSimulated: boolean;
}

export interface CartItem {
  id: string;
  foodItemId: string;
  name: string;
  priceInr: number;
  quantity: number;
  isVeg: boolean;
  imageUrl: string;
}

export interface CartSummary {
  id: string;
  provider: 'demo' | 'swiggy';
  restaurantId: string | null;
  restaurantName: string | null;
  couponCode: string | null;
  discountInr: number;
  subtotalInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  items: CartItem[];
  isSimulated: boolean;
}

export interface OrderRecord {
  id: string;
  provider: 'demo' | 'swiggy';
  externalOrderId: string | null;
  restaurantId: string;
  restaurantName: string;
  subtotalInr: number;
  deliveryFeeInr: number;
  discountInr: number;
  totalInr: number;
  status: 'CONFIRMED' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';
  deliveryAddress: string;
  paymentMethod: string;
  isSimulated: boolean;
  skipId: string | null;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    id: string;
    foodItemId: string;
    name: string;
    priceInr: number;
    quantity: number;
    isVeg: boolean;
  }>;
}

export interface SwiggyStatus {
  enabled: boolean;
  authenticated: boolean;
  endpoint: string;
  oauthBaseUrl: string;
  modeLabel: 'Live Swiggy MCP' | 'Demo Mode (Simulated)';
  documentedTools: string[];
}
