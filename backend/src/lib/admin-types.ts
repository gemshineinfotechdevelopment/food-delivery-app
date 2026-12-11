export interface AdminCategory {
  id: string;
  name: string;
  subtitle: string;
  imageUrl: string;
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
  category: string;
  isVeg: boolean;
  imageUrl: string;
  prepTime: string;
  badge?: string;
  isAvailable: boolean;
  isPopular: boolean;
  isBestSeller: boolean;
  isRecommended: boolean;
  createdAt: string;
}

export interface AdminOrderSummary {
  id: string;
  customerName: string;
  customerPhone: string;
  itemsSummary: string;
  totalAmount: number;
  status: 'placed' | 'confirmed' | 'preparing' | 'outForDelivery' | 'delivered';
  paymentMethod: string;
  orderDate: string;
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
  foods: AdminFoodItem[];
  orders: AdminOrderSummary[];
  settings: AdminSettings;
}
