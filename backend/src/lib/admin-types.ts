export type FoodType = "veg" | "non-veg";

export interface AdminCategory {
  id: string;
  name: string;
  subtitle: string;
  imageUrl: string;
  mealTimeIds: string[];
  mealTimes: string[];
  isActive: boolean;
  createdAt: string;
}

export interface AdminMealTime {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
  createdAt: string;
}

export interface AdminFoodItem {
  id: string;
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  rating: number;
  category_id: string;
  category: string;
  food_type: FoodType;
  isVeg: boolean;
  mealTimeIds: string[];
  mealTimes: string[];
  imageUrl: string;
  prepTime: string;
  badge?: string;
  isAvailable: boolean;
  isPopular: boolean;
  isBestSeller: boolean;
  isRecommended: boolean;
  createdAt: string;
}

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'preparing'
  | 'outForDelivery'
  | 'delivered';

export interface AdminOrderSummary {
  id: string;
  customerName: string;
  customerPhone: string;
  itemsSummary: string;
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: string;
  orderDate: string;
}

export interface PaymentSalesBreakdown {
  paymentMethod: string;
  orderCount: number;
  revenue: number;
  averageOrderValue: number;
  sharePercent: number;
}

export interface StatusSalesBreakdown {
  status: OrderStatus;
  label: string;
  orderCount: number;
  revenue: number;
  sharePercent: number;
}

export interface TopSellingDish {
  name: string;
  category: string;
  unitsSold: number;
  estimatedRevenue: number;
}

export interface SalesReportData {
  summary: {
    totalRevenue: number;
    deliveredRevenue: number;
    pendingRevenue: number;
    totalOrders: number;
    deliveredOrders: number;
    pendingOrders: number;
    averageOrderValue: number;
  };
  paymentBreakdown: PaymentSalesBreakdown[];
  statusBreakdown: StatusSalesBreakdown[];
  topDishes: TopSellingDish[];
  orders: AdminOrderSummary[];
}

export interface AdminSettings {
  restaurantName: string;
  tagline: string;
  supportPhone: string;
  supportEmail: string;
  about: string;
  deliveryTime: string;
  freeDeliveryMinOrder: number;
  deliveryFee: number;
  taxPercent: number;
  acceptingOrders: boolean;
  autoConfirmOrders: boolean;
  showUnavailableItems: boolean;
}

export interface AdminDatabase {
  categories: AdminCategory[];
  mealTimes: AdminMealTime[];
  foods: AdminFoodItem[];
  orders: AdminOrderSummary[];
  settings: AdminSettings;
}
