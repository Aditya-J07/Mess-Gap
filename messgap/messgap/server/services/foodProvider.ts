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

export interface FoodDiscoveryFilter {
  budgetInr?: number;
  cuisine?: string;
  dietary?: string;
  mealType?: string;
  query?: string;
}

export interface RestaurantDetail {
  restaurant: RestaurantSummary;
  items: FoodItemSummary[];
}

export interface CartItemRecord {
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
  items: CartItemRecord[];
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

export interface FoodProvider {
  readonly providerName: 'demo' | 'swiggy';
  discoverFood(filter: FoodDiscoveryFilter): Promise<{
    restaurants: RestaurantSummary[];
    items: FoodItemSummary[];
    isSimulated: boolean;
  }>;
  getRestaurantDetails(restaurantId: string): Promise<RestaurantDetail | null>;
}
