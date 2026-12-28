export type FoodType = "veg" | "non-veg";

export type MealManualOverride = "auto" | "enabled" | "disabled";

export interface AdminCategory {
  id: string;
  name: string;
  categoryNumber?: number;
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
  manualOverride: MealManualOverride;
  createdAt: string;
  updatedAt: string;
}

export interface MealAvailabilityView {
  id: string;
  name: string;
  meal_name: string;
  startTime: string;
  endTime: string;
  start_time: string;
  end_time: string;
  formattedWindow: string;
  formatted_window: string;
  isActive: boolean;
  is_enabled: boolean;
  manualOverride: MealManualOverride;
  manual_override: MealManualOverride;
  isOpenNow: boolean;
  is_available_now: boolean;
  crossesMidnight: boolean;
  nextOpenTime: string;
  next_open_time: string;
  nextCloseTime: string;
  next_close_time: string;
  statusMessage: string;
  status_message: string;
  productCount?: number;
  createdAt: string;
  updatedAt: string;
  created_at: string;
  updated_at: string;
}

export interface AdminFoodItem {
  id: string;
  productNumber?: string;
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
  isActive?: boolean;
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
  createdAt?: string;
  customerEmail?: string;
  deliveryAddress?: string;
}

export type CustomerCategory =
  | "new"
  | "regular"
  | "vip"
  | "inactive"
  | "blocked";

export type CustomerAccountStatus = "active" | "blocked";

export interface CustomerCategoryRules {
  regularMinOrders: number;
  vipMinOrders: number;
  vipMinSpent: number;
  inactiveDays: number;
}

export interface CustomerProfileRecord {
  id: string;
  phoneKey: string;
  name: string;
  phone: string;
  email: string;
  addresses: string[];
  accountStatus: CustomerAccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPaymentRecord {
  orderId: string;
  paymentMethod: string;
  amount: number;
  status: OrderStatus;
  date: string;
}

export interface CustomerSummary {
  id: string;
  name: string;
  phone: string;
  email: string;
  deliveryAddress: string;
  addresses: string[];
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string;
  lastOrderTimestamp: string | null;
  category: CustomerCategory;
  categoryLabel: string;
  accountStatus: CustomerAccountStatus;
  orders: AdminOrderSummary[];
  paymentHistory: CustomerPaymentRecord[];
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

export type CouponDiscountType = "percentage" | "flat";

export interface AdminCoupon {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: CouponDiscountType;
  discountPercent: number;
  maxDiscount: number;
  minOrder: number;
  badgeText: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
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
