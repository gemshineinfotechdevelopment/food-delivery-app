import fs from "node:fs";
import path from "node:path";

import type {
  AdminCategory,
  AdminDatabase,
  AdminFoodItem,
  AdminMealTime,
  AdminOrderSummary,
  AdminSettings,
  FoodType,
  OrderStatus,
  SalesReportData,
  TopSellingDish,
} from "./admin-types";

export function parseFoodType(value: unknown): FoodType | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === "veg" || normalized === "non-veg") {
    return normalized;
  }
  return null;
}

const DEFAULT_MEAL_TIME_WINDOWS: Record<
  string,
  { startTime: string; endTime: string }
> = {
  breakfast: { startTime: "08:00", endTime: "11:30" },
  lunch: { startTime: "11:30", endTime: "15:30" },
  evening_snacks: { startTime: "15:30", endTime: "19:00" },
  dinner: { startTime: "19:00", endTime: "23:30" },
};

const DEFAULT_CATEGORY_MEAL_TIMES: Record<string, string[]> = {
  south_indian: ["breakfast", "dinner"],
  biryani: ["lunch", "dinner"],
  rice: ["lunch", "dinner"],
  chicken_fried_rice: ["lunch", "dinner"],
  north_indian: ["lunch", "dinner"],
  snacks: ["evening_snacks"],
  chicken: ["lunch", "dinner"],
  mutton: ["lunch", "dinner"],
  fish: ["lunch", "dinner"],
  desserts: ["evening_snacks", "dinner"],
  beverages: ["breakfast", "lunch", "evening_snacks", "dinner"],
};

export function parseTimeToMinutes(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match) return null;
  return Number.parseInt(match[1], 10) * 60 + Number.parseInt(match[2], 10);
}

export function formatTime12h(value: string): string {
  const mins = parseTimeToMinutes(value);
  if (mins === null) return value;
  const hour24 = Math.floor(mins / 60);
  const minute = mins % 60;
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
}

export function isMealTimeOpenNow(
  mealTime: Pick<AdminMealTime, "startTime" | "endTime" | "isActive">,
  now: Date = new Date(),
): boolean {
  if (!mealTime.isActive) return false;
  const start = parseTimeToMinutes(mealTime.startTime);
  const end = parseTimeToMinutes(mealTime.endTime);
  if (start === null || end === null || start === end) return false;
  const current = now.getHours() * 60 + now.getMinutes();
  if (start < end) {
    return current >= start && current < end;
  }
  return current >= start || current < end;
}

const INITIAL_DATABASE: AdminDatabase = {
  categories: [
    {
      id: "south_indian",
      name: "South Indian",
      subtitle: "Idly, Dosa & Chettinad classics",
      imageUrl:
        "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=400&q=80",
      mealTimeIds: ["breakfast", "dinner"],
      mealTimes: ["Breakfast", "Dinner"],
      isActive: true,
      createdAt: "2026-12-01T10:00:00.000Z",
    },
    {
      id: "north_indian",
      name: "North Indian",
      subtitle: "Paneer, Dal Makhani & Naan",
      imageUrl:
        "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=400&q=80",
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      isActive: true,
      createdAt: "2026-12-01T10:05:00.000Z",
    },
    {
      id: "biryani",
      name: "Biryani",
      subtitle: "Veg, Chicken & Mutton dum biryani",
      imageUrl:
        "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=400&q=80",
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      isActive: true,
      createdAt: "2026-12-01T10:10:00.000Z",
    },
    {
      id: "rice",
      name: "Rice",
      subtitle: "Pulao, Egg & Fried Rice bowls",
      imageUrl:
        "https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=400&q=80",
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      isActive: true,
      createdAt: "2026-12-01T10:15:00.000Z",
    },
    {
      id: "snacks",
      name: "Snacks",
      subtitle: "Samosas, fries & quick bites",
      imageUrl:
        "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&q=80",
      mealTimeIds: ["evening_snacks"],
      mealTimes: ["Evening Snacks"],
      isActive: true,
      createdAt: "2026-12-01T10:20:00.000Z",
    },
    {
      id: "chicken",
      name: "Chicken",
      subtitle: "Butter Chicken & pepper roasts",
      imageUrl:
        "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=400&q=80",
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      isActive: true,
      createdAt: "2026-12-01T10:25:00.000Z",
    },
    {
      id: "mutton",
      name: "Mutton",
      subtitle: "Slow-cooked mutton & rogan josh",
      imageUrl:
        "https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=400&q=80",
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      isActive: true,
      createdAt: "2026-12-01T10:30:00.000Z",
    },
    {
      id: "fish",
      name: "Fish",
      subtitle: "Coastal fish curry & fry",
      imageUrl:
        "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=400&q=80",
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      isActive: true,
      createdAt: "2026-12-01T10:35:00.000Z",
    },
    {
      id: "desserts",
      name: "Desserts",
      subtitle: "Molten cakes & sweet classics",
      imageUrl:
        "https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=400&q=80",
      mealTimeIds: ["evening_snacks", "dinner"],
      mealTimes: ["Evening Snacks", "Dinner"],
      isActive: true,
      createdAt: "2026-12-01T10:40:00.000Z",
    },
    {
      id: "beverages",
      name: "Beverages",
      subtitle: "Fresh lassi, cold brew & coolers",
      imageUrl:
        "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=400&q=80",
      mealTimeIds: ["breakfast", "lunch", "evening_snacks", "dinner"],
      mealTimes: ["Breakfast", "Lunch", "Evening Snacks", "Dinner"],
      isActive: true,
      createdAt: "2026-12-01T10:45:00.000Z",
    },
  ],
  mealTimes: [
    {
      id: "breakfast",
      name: "Breakfast",
      startTime: "08:00",
      endTime: "11:30",
      isActive: true,
      createdAt: "2026-12-01T08:00:00.000Z",
    },
    {
      id: "lunch",
      name: "Lunch",
      startTime: "11:30",
      endTime: "15:30",
      isActive: true,
      createdAt: "2026-12-01T08:05:00.000Z",
    },
    {
      id: "dinner",
      name: "Dinner",
      startTime: "19:00",
      endTime: "23:30",
      isActive: true,
      createdAt: "2026-12-01T08:10:00.000Z",
    },
    {
      id: "evening_snacks",
      name: "Evening Snacks",
      startTime: "15:30",
      endTime: "19:00",
      isActive: true,
      createdAt: "2026-12-01T08:15:00.000Z",
    },
  ],
  foods: [
    {
      id: "f1",
      name: "Chicken Biryani",
      description:
        "Long-grain saffron basmati rice slow-cooked on dum with spiced chicken, caramelized onions, and cooling mint raita.",
      price: 329,
      originalPrice: 379,
      rating: 4.9,
      category_id: "biryani",
      category: "Biryani",
      food_type: "non-veg",
      isVeg: false,
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      imageUrl:
        "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80",
      prepTime: "25 mins",
      badge: "Bestseller",
      isAvailable: true,
      isPopular: true,
      isBestSeller: true,
      isRecommended: false,
      createdAt: "2026-12-10T18:20:00.000Z",
    },
    {
      id: "f22",
      name: "Veg Biryani",
      description:
        "Aromatic basmati rice layered with spiced seasonal vegetables, paneer cubes, saffron, and mint raita.",
      price: 249,
      originalPrice: 289,
      rating: 4.8,
      category_id: "biryani",
      category: "Biryani",
      food_type: "veg",
      isVeg: true,
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      imageUrl:
        "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80",
      prepTime: "22 mins",
      badge: "Pure Veg",
      isAvailable: true,
      isPopular: true,
      isBestSeller: false,
      isRecommended: true,
      createdAt: "2026-12-10T18:15:00.000Z",
    },
    {
      id: "f18",
      name: "Mutton Biryani",
      description:
        "Awadhi-style fragrant dum biryani with tender slow-cooked spiced mutton, kewra essence, and crispy birista.",
      price: 389,
      originalPrice: 439,
      rating: 4.9,
      category_id: "biryani",
      category: "Biryani",
      food_type: "non-veg",
      isVeg: false,
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      imageUrl:
        "https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=800&q=80",
      prepTime: "28 mins",
      badge: "Chef Special",
      isAvailable: true,
      isPopular: false,
      isBestSeller: true,
      isRecommended: true,
      createdAt: "2026-12-10T18:12:00.000Z",
    },
    {
      id: "f13",
      name: "Egg Fried Rice",
      description:
        "Fragrant basmati rice wok-tossed on high flame with farm-fresh eggs, spring onions, garlic, and soy-pepper glaze.",
      price: 209,
      originalPrice: 239,
      rating: 4.8,
      category_id: "rice",
      category: "Rice",
      food_type: "non-veg",
      isVeg: false,
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      imageUrl:
        "https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80",
      prepTime: "15 mins",
      badge: "Wok Hit",
      isAvailable: true,
      isPopular: true,
      isBestSeller: false,
      isRecommended: false,
      createdAt: "2026-12-10T18:00:00.000Z",
    },
    {
      id: "f3",
      name: "Dosa",
      description:
        "Golden fermented rice-lentil crepe roasted with pure ghee, stuffed with spiced potato masala, coconut chutney, and sambar.",
      price: 149,
      rating: 4.7,
      category_id: "south_indian",
      category: "South Indian",
      food_type: "veg",
      isVeg: true,
      mealTimeIds: ["breakfast", "dinner"],
      mealTimes: ["Breakfast", "Dinner"],
      imageUrl:
        "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=800&q=80",
      prepTime: "15 mins",
      badge: "Morning Hit",
      isAvailable: true,
      isPopular: true,
      isBestSeller: true,
      isRecommended: false,
      createdAt: "2026-12-09T08:00:00.000Z",
    },
    {
      id: "f15",
      name: "Idly",
      description:
        "Steamed fluffy rice cakes served warm with hot drumstick sambar and three signature freshly ground chutneys.",
      price: 99,
      rating: 4.8,
      category_id: "south_indian",
      category: "South Indian",
      food_type: "veg",
      isVeg: true,
      mealTimeIds: ["breakfast"],
      mealTimes: ["Breakfast"],
      imageUrl:
        "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80",
      prepTime: "12 mins",
      isAvailable: true,
      isPopular: true,
      isBestSeller: false,
      isRecommended: false,
      createdAt: "2026-12-08T09:45:00.000Z",
    },
    {
      id: "f4",
      name: "Butter Chicken & Garlic Naan",
      description:
        "Smoky tandoori chicken simmered in velvety tomato-butter fenugreek gravy, paired with two blistered garlic naans.",
      price: 349,
      originalPrice: 399,
      rating: 4.9,
      category_id: "chicken",
      category: "Chicken",
      food_type: "non-veg",
      isVeg: false,
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      imageUrl:
        "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80",
      prepTime: "25 mins",
      badge: "Must Try",
      isAvailable: true,
      isPopular: false,
      isBestSeller: true,
      isRecommended: true,
      createdAt: "2026-12-07T13:15:00.000Z",
    },
    {
      id: "f2",
      name: "Paneer Tikka Makhani Bowl",
      description:
        "Char-grilled cottage cheese cubes glazed in creamy tomato makhani gravy, served over fragrant jeera rice with kachumber.",
      price: 269,
      originalPrice: 310,
      rating: 4.8,
      category_id: "north_indian",
      category: "North Indian",
      food_type: "veg",
      isVeg: true,
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      imageUrl:
        "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80",
      prepTime: "20 mins",
      badge: "Chef Special",
      isAvailable: true,
      isPopular: true,
      isBestSeller: false,
      isRecommended: true,
      createdAt: "2026-12-06T12:00:00.000Z",
    },
    {
      id: "f8",
      name: "Punjabi Samosa Platter",
      description:
        "Crisp flaky pastry pockets stuffed with spiced potatoes and green peas, served with sweet tamarind and mint chutneys.",
      price: 119,
      rating: 4.8,
      category_id: "snacks",
      category: "Snacks",
      food_type: "veg",
      isVeg: true,
      mealTimeIds: ["evening_snacks"],
      mealTimes: ["Evening Snacks"],
      imageUrl:
        "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80",
      prepTime: "12 mins",
      isAvailable: true,
      isPopular: true,
      isBestSeller: false,
      isRecommended: false,
      createdAt: "2026-12-05T16:00:00.000Z",
    },
    {
      id: "f20",
      name: "Malabar Fish Curry & Rice",
      description:
        "Fresh seer fish simmered in roasted coconut, curry leaf, and tamarind gravy served with steamed matta rice.",
      price: 339,
      rating: 4.8,
      category_id: "fish",
      category: "Fish",
      food_type: "non-veg",
      isVeg: false,
      mealTimeIds: ["lunch", "dinner"],
      mealTimes: ["Lunch", "Dinner"],
      imageUrl:
        "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80",
      prepTime: "24 mins",
      isAvailable: true,
      isPopular: false,
      isBestSeller: false,
      isRecommended: true,
      createdAt: "2026-12-04T15:00:00.000Z",
    },
    {
      id: "f9",
      name: "Signature Mango Lassi",
      description:
        "Rich Alphonso mango blended with chilled creamy yogurt, roasted pistachios, and aromatic green cardamom.",
      price: 129,
      rating: 4.9,
      category_id: "beverages",
      category: "Beverages",
      food_type: "veg",
      isVeg: true,
      mealTimeIds: ["lunch", "evening_snacks", "dinner"],
      mealTimes: ["Lunch", "Evening Snacks", "Dinner"],
      imageUrl:
        "https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=800&q=80",
      prepTime: "8 mins",
      isAvailable: true,
      isPopular: false,
      isBestSeller: true,
      isRecommended: true,
      createdAt: "2026-12-03T14:20:00.000Z",
    },
    {
      id: "f11",
      name: "Belgian Choco Lava Cake",
      description:
        "Warm dark cocoa sponge revealing a molten Belgian chocolate ganache core, served with vanilla bean drizzle.",
      price: 179,
      originalPrice: 209,
      rating: 4.9,
      category_id: "desserts",
      category: "Desserts",
      food_type: "veg",
      isVeg: true,
      mealTimeIds: ["evening_snacks", "dinner"],
      mealTimes: ["Evening Snacks", "Dinner"],
      imageUrl:
        "https://images.unsplash.com/photo-1624353365286-3f8d62daad51?auto=format&fit=crop&w=800&q=80",
      prepTime: "12 mins",
      badge: "Sweet Pick",
      isAvailable: true,
      isPopular: false,
      isBestSeller: true,
      isRecommended: true,
      createdAt: "2026-12-02T18:10:00.000Z",
    },
  ],
  orders: [
    {
      id: "SC-10428",
      customerName: "Aarav Sharma",
      customerPhone: "+91 98765 43210",
      itemsSummary: "Hyderabadi Dum Biryani × 1, Signature Mango Lassi × 1",
      totalAmount: 389.3,
      status: "preparing",
      paymentMethod: "Online Payment (UPI)",
      orderDate: "Today, 1:15 PM",
    },
    {
      id: "SC-10391",
      customerName: "Priya Nair",
      customerPhone: "+91 98220 11445",
      itemsSummary: "Paneer Tikka Makhani Bowl × 2, Belgian Choco Lava Cake × 1",
      totalAmount: 602.85,
      status: "delivered",
      paymentMethod: "Cash on Delivery",
      orderDate: "Yesterday, 8:20 PM",
    },
    {
      id: "SC-10312",
      customerName: "Rohan Verma",
      customerPhone: "+91 99001 77654",
      itemsSummary: "Crispy Ghee Masala Dosa × 2, Classic Chicken Fried Rice × 1",
      totalAmount: 553.35,
      status: "delivered",
      paymentMethod: "Online Payment (Card)",
      orderDate: "09 Dec 2026, 9:10 AM",
    },
  ],
  settings: {
    restaurantName: "SpiceCraft Kitchen",
    tagline: "Artisanal Flavors • Delivered Fresh",
    supportPhone: "+91 80 4123 9876",
    supportEmail: "care@spicecraftkitchen.in",
    about:
      "SpiceCraft Kitchen is a single-kitchen culinary studio crafting freshly prepared Indian and contemporary comfort food using hand-ground spices and farm-fresh produce.",
    deliveryTime: "25-30 mins",
    freeDeliveryMinOrder: 299,
    deliveryFee: 30,
    taxPercent: 5,
    acceptingOrders: true,
    autoConfirmOrders: true,
    showUnavailableItems: false,
  },
};

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "admin-db.json");

let memoryFallback: AdminDatabase = structuredClone(INITIAL_DATABASE);

function slugifyCategory(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function normalizeFoodItem(
  raw: Partial<AdminFoodItem> & { categoryId?: string },
  categories: AdminCategory[],
  mealTimesCatalog: AdminMealTime[],
): AdminFoodItem {
  const foodType: FoodType =
    parseFoodType(raw.food_type) ?? (raw.isVeg === false ? "non-veg" : "veg");
  const rawCategoryId =
    typeof raw.category_id === "string"
      ? raw.category_id.trim()
      : typeof raw.categoryId === "string"
        ? raw.categoryId.trim()
        : "";
  const rawCategoryName =
    typeof raw.category === "string" ? raw.category.trim() : "";

  const matchedCategory =
    categories.find((c) => rawCategoryId && c.id === rawCategoryId) ??
    categories.find(
      (c) =>
        rawCategoryName &&
        c.name.toLowerCase() === rawCategoryName.toLowerCase(),
    );

  const categoryId =
    matchedCategory?.id ?? (rawCategoryId || slugifyCategory(rawCategoryName) || "general");
  const categoryName = matchedCategory?.name ?? (rawCategoryName || "General");

  const resolvedMealTimes = resolveMealTimeList(
    Array.isArray(raw.mealTimeIds) ? raw.mealTimeIds : undefined,
    Array.isArray(raw.mealTimes) ? raw.mealTimes : undefined,
    mealTimesCatalog,
  );

  const fallbackMealTimes =
    resolvedMealTimes.length > 0
      ? resolvedMealTimes
      : mealTimesCatalog.filter((mt) => mt.id === "lunch" || mt.id === "dinner");
  const finalMealTimes =
    fallbackMealTimes.length > 0
      ? fallbackMealTimes
      : mealTimesCatalog.slice(0, 1);

  return {
    id: raw.id ?? `f_${Date.now()}`,
    name: typeof raw.name === "string" ? raw.name.trim() : "Untitled Dish",
    description:
      typeof raw.description === "string" ? raw.description.trim() : "",
    price: typeof raw.price === "number" && raw.price > 0 ? raw.price : 100,
    originalPrice:
      typeof raw.originalPrice === "number" ? raw.originalPrice : undefined,
    rating: typeof raw.rating === "number" ? raw.rating : 4.8,
    category_id: categoryId,
    category: categoryName,
    food_type: foodType,
    isVeg: foodType === "veg",
    mealTimeIds: finalMealTimes.map((mt) => mt.id),
    mealTimes: finalMealTimes.map((mt) => mt.name),
    imageUrl:
      typeof raw.imageUrl === "string"
        ? raw.imageUrl
        : "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80",
    prepTime:
      typeof raw.prepTime === "string" && raw.prepTime.trim()
        ? raw.prepTime.trim()
        : "20 mins",
    badge: typeof raw.badge === "string" && raw.badge.trim() ? raw.badge.trim() : undefined,
    isAvailable: typeof raw.isAvailable === "boolean" ? raw.isAvailable : true,
    isPopular: Boolean(raw.isPopular),
    isBestSeller: Boolean(raw.isBestSeller),
    isRecommended: Boolean(raw.isRecommended),
    createdAt:
      typeof raw.createdAt === "string"
        ? raw.createdAt
        : new Date().toISOString(),
  };
}

function resolveMealTimeList(
  ids: unknown[] | undefined,
  names: unknown[] | undefined,
  catalog: AdminMealTime[],
): AdminMealTime[] {
  const result: AdminMealTime[] = [];
  const seen = new Set<string>();

  for (const rawId of ids ?? []) {
    if (typeof rawId !== "string") continue;
    const match = catalog.find((mt) => mt.id === rawId.trim());
    if (match && !seen.has(match.id)) {
      seen.add(match.id);
      result.push(match);
    }
  }

  for (const rawName of names ?? []) {
    if (typeof rawName !== "string") continue;
    const normalized = rawName.trim().toLowerCase();
    const match = catalog.find((mt) => mt.name.toLowerCase() === normalized);
    if (match && !seen.has(match.id)) {
      seen.add(match.id);
      result.push(match);
    }
  }

  return result;
}

function normalizeMealTime(raw: Partial<AdminMealTime>): AdminMealTime {
  const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : `mt_${Date.now()}`;
  const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "Meal Time";
  const key = slugifyCategory(id) || slugifyCategory(name);
  const fallbackWindow =
    DEFAULT_MEAL_TIME_WINDOWS[id] ??
    DEFAULT_MEAL_TIME_WINDOWS[key] ??
    { startTime: "08:00", endTime: "23:00" };
  const startTime =
    parseTimeToMinutes(raw.startTime) !== null
      ? raw.startTime!.trim()
      : fallbackWindow.startTime;
  const endTime =
    parseTimeToMinutes(raw.endTime) !== null
      ? raw.endTime!.trim()
      : fallbackWindow.endTime;

  return {
    id,
    name,
    startTime,
    endTime,
    isActive: typeof raw.isActive === "boolean" ? raw.isActive : true,
    createdAt:
      typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString(),
  };
}

function normalizeCategory(
  raw: Partial<AdminCategory>,
  mealTimesCatalog: AdminMealTime[],
): AdminCategory {
  const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : `cat_${Date.now()}`;
  const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "General";
  const slug = slugifyCategory(name);
  const resolved = resolveMealTimeList(
    Array.isArray(raw.mealTimeIds) ? raw.mealTimeIds : undefined,
    Array.isArray(raw.mealTimes) ? raw.mealTimes : undefined,
    mealTimesCatalog,
  );
  const fallbackIds =
    DEFAULT_CATEGORY_MEAL_TIMES[id] ??
    DEFAULT_CATEGORY_MEAL_TIMES[slug] ??
    ["lunch", "dinner"];
  const fallbackResolved = resolveMealTimeList(
    fallbackIds,
    undefined,
    mealTimesCatalog,
  );
  const finalMealTimes =
    resolved.length > 0
      ? resolved
      : fallbackResolved.length > 0
        ? fallbackResolved
        : mealTimesCatalog.slice(0, 1);

  return {
    id,
    name,
    subtitle: typeof raw.subtitle === "string" ? raw.subtitle.trim() : "",
    imageUrl: typeof raw.imageUrl === "string" ? raw.imageUrl.trim() : "",
    mealTimeIds: finalMealTimes.map((mt) => mt.id),
    mealTimes: finalMealTimes.map((mt) => mt.name),
    isActive: typeof raw.isActive === "boolean" ? raw.isActive : true,
    createdAt:
      typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString(),
  };
}

function readDb(): AdminDatabase {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(INITIAL_DATABASE, null, 2));
      return structuredClone(INITIAL_DATABASE);
    }
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<AdminDatabase>;
    const mealTimes =
      Array.isArray(parsed.mealTimes) && parsed.mealTimes.length > 0
        ? parsed.mealTimes.map((mt) => normalizeMealTime(mt))
        : structuredClone(INITIAL_DATABASE.mealTimes);
    const categories = Array.isArray(parsed.categories)
      ? parsed.categories.map((cat) => normalizeCategory(cat, mealTimes))
      : structuredClone(INITIAL_DATABASE.categories);
    const foods = Array.isArray(parsed.foods)
      ? parsed.foods.map((item) => normalizeFoodItem(item, categories, mealTimes))
      : structuredClone(INITIAL_DATABASE.foods);

    return {
      categories,
      mealTimes,
      foods,
      orders: Array.isArray(parsed.orders)
        ? parsed.orders
        : structuredClone(INITIAL_DATABASE.orders),
      settings: parsed.settings
        ? { ...INITIAL_DATABASE.settings, ...parsed.settings }
        : structuredClone(INITIAL_DATABASE.settings),
    };
  } catch {
    return memoryFallback;
  }
}

function writeDb(nextDb: AdminDatabase): void {
  memoryFallback = nextDb;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(nextDb, null, 2));
  } catch {
    // Keep memory fallback if filesystem write is unavailable
  }
}

export function getOverviewData() {
  const db = readDb();
  const totalRevenue = db.orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const activeOrders = db.orders.filter((o) => o.status !== "delivered").length;
  const availableFoods = db.foods.filter((f) => f.isAvailable).length;
  const activeCategories = db.categories.filter((c) => c.isActive).length;

  const categoryBreakdown = db.categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    isActive: cat.isActive,
    foodCount: db.foods.filter(
      (f) =>
        f.category_id === cat.id ||
        f.category.toLowerCase() === cat.name.toLowerCase(),
    ).length,
  }));

  return {
    metrics: {
      totalRevenue: Math.round(totalRevenue),
      totalOrders: db.orders.length,
      activeOrders,
      totalFoods: db.foods.length,
      availableFoods,
      totalCategories: db.categories.length,
      activeCategories,
    },
    categoryBreakdown,
    recentOrders: db.orders,
    recentFoods: [...db.foods]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5),
    settings: db.settings,
  };
}

export function listCategories(): AdminCategory[] {
  return readDb().categories;
}

export function createCategory(
  input: Omit<AdminCategory, "id" | "createdAt" | "mealTimeIds" | "mealTimes"> & {
    mealTimeIds?: string[];
    mealTimes?: string[];
  },
): AdminCategory {
  const db = readDb();
  const slug = slugifyCategory(input.name);
  const resolvedMealTimes = resolveMealTimeList(
    input.mealTimeIds,
    input.mealTimes,
    db.mealTimes,
  );
  const fallbackResolved = resolveMealTimeList(
    DEFAULT_CATEGORY_MEAL_TIMES[slug] ?? ["lunch", "dinner"],
    undefined,
    db.mealTimes,
  );
  const finalMealTimes =
    resolvedMealTimes.length > 0
      ? resolvedMealTimes
      : fallbackResolved.length > 0
        ? fallbackResolved
        : db.mealTimes.slice(0, 1);

  const category: AdminCategory = {
    id: `${slug || "cat"}_${Date.now()}`,
    name: input.name.trim(),
    subtitle: input.subtitle.trim(),
    imageUrl: input.imageUrl.trim(),
    mealTimeIds: finalMealTimes.map((mt) => mt.id),
    mealTimes: finalMealTimes.map((mt) => mt.name),
    isActive: input.isActive,
    createdAt: new Date().toISOString(),
  };
  db.categories.push(category);
  writeDb(db);
  return category;
}

export function updateCategory(
  id: string,
  patch: Partial<
    Omit<AdminCategory, "id" | "createdAt" | "mealTimes"> & {
      mealTimes?: string[];
    }
  >,
): AdminCategory | null {
  const db = readDb();
  const index = db.categories.findIndex((c) => c.id === id);
  if (index < 0) return null;
  const existing = db.categories[index];
  const hasMealTimePatch =
    patch.mealTimeIds !== undefined || patch.mealTimes !== undefined;
  const resolvedMealTimes = hasMealTimePatch
    ? resolveMealTimeList(patch.mealTimeIds, patch.mealTimes, db.mealTimes)
    : resolveMealTimeList(existing.mealTimeIds, existing.mealTimes, db.mealTimes);

  const updated: AdminCategory = {
    ...existing,
    ...patch,
    name: patch.name !== undefined ? patch.name.trim() : existing.name,
    subtitle:
      patch.subtitle !== undefined ? patch.subtitle.trim() : existing.subtitle,
    imageUrl:
      patch.imageUrl !== undefined ? patch.imageUrl.trim() : existing.imageUrl,
    mealTimeIds: resolvedMealTimes.map((mt) => mt.id),
    mealTimes: resolvedMealTimes.map((mt) => mt.name),
  };
  db.categories[index] = updated;
  if (patch.name !== undefined) {
    db.foods = db.foods.map((food) =>
      food.category_id === id ? { ...food, category: updated.name } : food,
    );
  }
  writeDb(db);
  return updated;
}

export function deleteCategory(id: string): boolean {
  const db = readDb();
  const next = db.categories.filter((c) => c.id !== id);
  if (next.length === db.categories.length) return false;
  db.categories = next;
  writeDb(db);
  return true;
}

export function resolveCategoryRef(input: {
  categoryId?: string;
  category?: string;
}): AdminCategory | null {
  const categories = readDb().categories;
  const byId = input.categoryId?.trim();
  if (byId) {
    const found = categories.find((c) => c.id === byId);
    if (found) return found;
  }
  const byName = input.category?.trim();
  if (byName) {
    const found = categories.find(
      (c) => c.name.toLowerCase() === byName.toLowerCase(),
    );
    if (found) return found;
  }
  return null;
}

export function listMealTimes(): AdminMealTime[] {
  return readDb().mealTimes;
}

export function createMealTime(input: {
  name: string;
  startTime?: string;
  endTime?: string;
  isActive?: boolean;
}): { mealTime?: AdminMealTime; error?: string; status?: number } {
  const db = readDb();
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    return { error: "Meal time name is required.", status: 400 };
  }

  const startTime = (input.startTime ?? "08:00").trim();
  const endTime = (input.endTime ?? "11:30").trim();
  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);
  if (startMins === null || endMins === null || startMins === endMins) {
    return {
      error: "Please enter valid and distinct start and end times (HH:MM).",
      status: 400,
    };
  }

  const duplicate = db.mealTimes.some(
    (mt) => mt.name.toLowerCase() === trimmedName.toLowerCase(),
  );
  if (duplicate) {
    return {
      error: `Meal time "${trimmedName}" already exists.`,
      status: 409,
    };
  }

  const slug = slugifyCategory(trimmedName);
  const mealTime: AdminMealTime = {
    id: `${slug || "meal_time"}_${Date.now()}`,
    name: trimmedName,
    startTime,
    endTime,
    isActive: input.isActive ?? true,
    createdAt: new Date().toISOString(),
  };
  db.mealTimes.push(mealTime);
  writeDb(db);
  return { mealTime };
}

export function updateMealTime(
  id: string,
  patch: {
    name?: string;
    startTime?: string;
    endTime?: string;
    isActive?: boolean;
  },
): { mealTime?: AdminMealTime; error?: string; status?: number } {
  const db = readDb();
  const index = db.mealTimes.findIndex((mt) => mt.id === id);
  if (index < 0) {
    return { error: "Meal time not found.", status: 404 };
  }

  const existing = db.mealTimes[index];
  const nextName =
    patch.name !== undefined ? patch.name.trim() : existing.name;
  if (!nextName) {
    return { error: "Meal time name cannot be empty.", status: 400 };
  }

  const nextStartTime =
    patch.startTime !== undefined ? patch.startTime.trim() : existing.startTime;
  const nextEndTime =
    patch.endTime !== undefined ? patch.endTime.trim() : existing.endTime;
  const startMins = parseTimeToMinutes(nextStartTime);
  const endMins = parseTimeToMinutes(nextEndTime);
  if (startMins === null || endMins === null || startMins === endMins) {
    return {
      error: "Please enter valid and distinct start and end times (HH:MM).",
      status: 400,
    };
  }

  const duplicate = db.mealTimes.some(
    (mt) =>
      mt.id !== id && mt.name.toLowerCase() === nextName.toLowerCase(),
  );
  if (duplicate) {
    return {
      error: `Meal time "${nextName}" already exists.`,
      status: 409,
    };
  }

  const updated: AdminMealTime = {
    ...existing,
    name: nextName,
    startTime: nextStartTime,
    endTime: nextEndTime,
    isActive:
      typeof patch.isActive === "boolean" ? patch.isActive : existing.isActive,
  };
  db.mealTimes[index] = updated;

  if (nextName !== existing.name) {
    db.foods = db.foods.map((food) => {
      if (!food.mealTimeIds.includes(id)) return food;
      const updatedNames = food.mealTimeIds
        .map((mtId) => db.mealTimes.find((mt) => mt.id === mtId)?.name)
        .filter((n): n is string => Boolean(n));
      return { ...food, mealTimes: updatedNames };
    });
    db.categories = db.categories.map((cat) => {
      if (!cat.mealTimeIds.includes(id)) return cat;
      const updatedNames = cat.mealTimeIds
        .map((mtId) => db.mealTimes.find((mt) => mt.id === mtId)?.name)
        .filter((n): n is string => Boolean(n));
      return { ...cat, mealTimes: updatedNames };
    });
  }

  writeDb(db);
  return { mealTime: updated };
}

export function deleteMealTime(id: string): boolean {
  const db = readDb();
  const next = db.mealTimes.filter((mt) => mt.id !== id);
  if (next.length === db.mealTimes.length) return false;
  db.mealTimes = next;
  db.foods = db.foods.map((food) => {
    if (!food.mealTimeIds.includes(id)) return food;
    const remainingIds = food.mealTimeIds.filter((mtId) => mtId !== id);
    const remainingNames = remainingIds
      .map((mtId) => next.find((mt) => mt.id === mtId)?.name)
      .filter((n): n is string => Boolean(n));
    return {
      ...food,
      mealTimeIds: remainingIds,
      mealTimes: remainingNames,
    };
  });
  db.categories = db.categories.map((cat) => {
    if (!cat.mealTimeIds.includes(id)) return cat;
    const remainingIds = cat.mealTimeIds.filter((mtId) => mtId !== id);
    const remainingNames = remainingIds
      .map((mtId) => next.find((mt) => mt.id === mtId)?.name)
      .filter((n): n is string => Boolean(n));
    return {
      ...cat,
      mealTimeIds: remainingIds,
      mealTimes: remainingNames,
    };
  });
  writeDb(db);
  return true;
}

export function resolveMealTimeRefs(input: {
  mealTimeIds?: unknown[];
  mealTimes?: unknown[];
}): AdminMealTime[] {
  const catalog = readDb().mealTimes;
  return resolveMealTimeList(input.mealTimeIds, input.mealTimes, catalog);
}

export interface FoodFilterOptions {
  categoryId?: string;
  category?: string;
  foodType?: FoodType;
  mealTimeId?: string;
  mealTime?: string;
  activeMealTimeOnly?: boolean;
  now?: Date;
  availableOnly?: boolean;
  search?: string;
}

export function listFoods(filters?: FoodFilterOptions): AdminFoodItem[] {
  const db = readDb();
  const normalizedCategoryId = filters?.categoryId?.trim();
  const normalizedCategoryName = filters?.category?.trim().toLowerCase();
  const normalizedMealTimeId = filters?.mealTimeId?.trim();
  const normalizedMealTimeName = filters?.mealTime?.trim().toLowerCase();
  const normalizedSearch = filters?.search?.trim().toLowerCase();
  const openMealTimeIds = filters?.activeMealTimeOnly
    ? new Set(
        db.mealTimes
          .filter((mt) => isMealTimeOpenNow(mt, filters.now))
          .map((mt) => mt.id),
      )
    : null;

  return [...db.foods]
    .filter((food) => {
      if (filters?.foodType && food.food_type !== filters.foodType) {
        return false;
      }
      if (
        normalizedCategoryId &&
        normalizedCategoryId.toLowerCase() !== "all" &&
        food.category_id !== normalizedCategoryId &&
        food.category.toLowerCase() !== normalizedCategoryId.toLowerCase()
      ) {
        return false;
      }
      if (
        normalizedCategoryName &&
        normalizedCategoryName !== "all" &&
        food.category.toLowerCase() !== normalizedCategoryName &&
        food.category_id.toLowerCase() !== normalizedCategoryName
      ) {
        return false;
      }
      if (
        normalizedMealTimeId &&
        normalizedMealTimeId.toLowerCase() !== "all" &&
        !food.mealTimeIds.includes(normalizedMealTimeId)
      ) {
        return false;
      }
      if (
        normalizedMealTimeName &&
        normalizedMealTimeName !== "all" &&
        !food.mealTimes.some(
          (mt) => mt.toLowerCase() === normalizedMealTimeName,
        )
      ) {
        return false;
      }
      if (openMealTimeIds) {
        const isInOpenWindow = food.mealTimeIds.some((mtId) =>
          openMealTimeIds.has(mtId),
        );
        if (!isInOpenWindow) return false;
      }
      if (filters?.availableOnly && !food.isAvailable) {
        return false;
      }
      if (normalizedSearch) {
        const matches =
          food.name.toLowerCase().includes(normalizedSearch) ||
          food.description.toLowerCase().includes(normalizedSearch) ||
          food.category.toLowerCase().includes(normalizedSearch) ||
          food.mealTimes.some((mt) =>
            mt.toLowerCase().includes(normalizedSearch),
          );
        if (!matches) return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export interface CreateFoodInput {
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  category_id: string;
  food_type: FoodType;
  mealTimeIds: string[];
  imageUrl: string;
  prepTime: string;
  badge?: string;
  isAvailable: boolean;
  isPopular: boolean;
  isBestSeller: boolean;
  isRecommended: boolean;
}

export function createFood(input: CreateFoodInput): AdminFoodItem {
  const db = readDb();
  const matchedCat = db.categories.find((c) => c.id === input.category_id);
  const categoryName = matchedCat?.name ?? input.category_id;
  const resolvedMealTimes = resolveMealTimeList(
    input.mealTimeIds,
    undefined,
    db.mealTimes,
  );

  const food: AdminFoodItem = {
    id: `f_${Date.now()}`,
    name: input.name.trim(),
    description: input.description.trim(),
    price: input.price,
    originalPrice: input.originalPrice,
    rating: 4.8,
    category_id: input.category_id,
    category: categoryName,
    food_type: input.food_type,
    isVeg: input.food_type === "veg",
    mealTimeIds: resolvedMealTimes.map((mt) => mt.id),
    mealTimes: resolvedMealTimes.map((mt) => mt.name),
    imageUrl: input.imageUrl.trim(),
    prepTime: input.prepTime.trim() || "20 mins",
    badge: input.badge?.trim() ? input.badge.trim() : undefined,
    isAvailable: input.isAvailable,
    isPopular: input.isPopular,
    isBestSeller: input.isBestSeller,
    isRecommended: input.isRecommended,
    createdAt: new Date().toISOString(),
  };
  db.foods.unshift(food);
  writeDb(db);
  return food;
}

export interface UpdateFoodPatch {
  name?: string;
  description?: string;
  price?: number;
  originalPrice?: number | null;
  category_id?: string;
  food_type?: FoodType;
  mealTimeIds?: string[];
  imageUrl?: string;
  prepTime?: string;
  badge?: string | null;
  isAvailable?: boolean;
  isPopular?: boolean;
  isBestSeller?: boolean;
  isRecommended?: boolean;
}

export function updateFood(
  id: string,
  patch: UpdateFoodPatch,
): AdminFoodItem | null {
  const db = readDb();
  const index = db.foods.findIndex((f) => f.id === id);
  if (index < 0) return null;
  const existing = db.foods[index];

  const nextCategoryId = patch.category_id ?? existing.category_id;
  const matchedCat = db.categories.find((c) => c.id === nextCategoryId);
  const nextCategoryName = matchedCat?.name ?? existing.category;
  const nextFoodType = patch.food_type ?? existing.food_type;
  const resolvedMealTimes =
    patch.mealTimeIds !== undefined
      ? resolveMealTimeList(patch.mealTimeIds, undefined, db.mealTimes)
      : resolveMealTimeList(existing.mealTimeIds, existing.mealTimes, db.mealTimes);

  const updated: AdminFoodItem = {
    ...existing,
    ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
    ...(patch.description !== undefined
      ? { description: patch.description.trim() }
      : {}),
    ...(patch.price !== undefined ? { price: patch.price } : {}),
    ...(patch.originalPrice !== undefined
      ? { originalPrice: patch.originalPrice ?? undefined }
      : {}),
    category_id: nextCategoryId,
    category: nextCategoryName,
    food_type: nextFoodType,
    isVeg: nextFoodType === "veg",
    mealTimeIds: resolvedMealTimes.map((mt) => mt.id),
    mealTimes: resolvedMealTimes.map((mt) => mt.name),
    ...(patch.imageUrl !== undefined
      ? { imageUrl: patch.imageUrl.trim() }
      : {}),
    ...(patch.prepTime !== undefined
      ? { prepTime: patch.prepTime.trim() || "20 mins" }
      : {}),
    ...(patch.badge !== undefined
      ? { badge: patch.badge?.trim() ? patch.badge.trim() : undefined }
      : {}),
    ...(typeof patch.isAvailable === "boolean"
      ? { isAvailable: patch.isAvailable }
      : {}),
    ...(typeof patch.isPopular === "boolean"
      ? { isPopular: patch.isPopular }
      : {}),
    ...(typeof patch.isBestSeller === "boolean"
      ? { isBestSeller: patch.isBestSeller }
      : {}),
    ...(typeof patch.isRecommended === "boolean"
      ? { isRecommended: patch.isRecommended }
      : {}),
  };
  db.foods[index] = updated;
  writeDb(db);
  return updated;
}

export function deleteFood(id: string): boolean {
  const db = readDb();
  const next = db.foods.filter((f) => f.id !== id);
  if (next.length === db.foods.length) return false;
  db.foods = next;
  writeDb(db);
  return true;
}

export function getSettings(): AdminSettings {
  return readDb().settings;
}

export function updateSettings(patch: Partial<AdminSettings>): AdminSettings {
  const db = readDb();
  db.settings = {
    ...db.settings,
    ...patch,
  };
  writeDb(db);
  return db.settings;
}

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  placed: "Order Placed",
  confirmed: "Confirmed",
  preparing: "Preparing",
  outForDelivery: "Out for Delivery",
  delivered: "Delivered",
};

const ORDER_STATUS_ORDER: OrderStatus[] = [
  "placed",
  "confirmed",
  "preparing",
  "outForDelivery",
  "delivered",
];

function parseOrderItems(itemsSummary: string): { name: string; quantity: number }[] {
  return itemsSummary
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/^(.+?)\s*(?:×|x)\s*(\d+)$/i);
      if (!match) {
        return { name: part, quantity: 1 };
      }
      return {
        name: match[1].trim(),
        quantity: Math.max(1, Number.parseInt(match[2], 10) || 1),
      };
    });
}

export function getSalesReportData(): SalesReportData {
  const db = readDb();
  const orders = db.orders;
  const totalOrders = orders.length;
  const totalRevenue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const deliveredList = orders.filter((o) => o.status === "delivered");
  const deliveredRevenue = deliveredList.reduce(
    (sum, o) => sum + o.totalAmount,
    0,
  );
  const pendingRevenue = Math.max(0, totalRevenue - deliveredRevenue);
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  const paymentMap = new Map<string, { count: number; revenue: number }>();
  for (const order of orders) {
    const key = order.paymentMethod || "Other";
    const prev = paymentMap.get(key) ?? { count: 0, revenue: 0 };
    paymentMap.set(key, {
      count: prev.count + 1,
      revenue: prev.revenue + order.totalAmount,
    });
  }

  const paymentBreakdown = Array.from(paymentMap.entries())
    .map(([paymentMethod, stats]) => ({
      paymentMethod,
      orderCount: stats.count,
      revenue: Math.round(stats.revenue * 100) / 100,
      averageOrderValue:
        stats.count > 0
          ? Math.round((stats.revenue / stats.count) * 100) / 100
          : 0,
      sharePercent:
        totalRevenue > 0 ? Math.round((stats.revenue / totalRevenue) * 100) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const statusBreakdown = ORDER_STATUS_ORDER.map((status) => {
    const matching = orders.filter((o) => o.status === status);
    const revenue = matching.reduce((sum, o) => sum + o.totalAmount, 0);
    return {
      status,
      label: ORDER_STATUS_LABELS[status],
      orderCount: matching.length,
      revenue: Math.round(revenue * 100) / 100,
      sharePercent:
        totalOrders > 0 ? Math.round((matching.length / totalOrders) * 100) : 0,
    };
  });

  const foodLookup = new Map(
    db.foods.map((food) => [food.name.toLowerCase(), food]),
  );
  const dishMap = new Map<string, TopSellingDish>();

  for (const order of orders) {
    const parsedItems = parseOrderItems(order.itemsSummary);
    const fallbackPerItem =
      parsedItems.length > 0 ? order.totalAmount / parsedItems.length : 0;

    for (const item of parsedItems) {
      const matchedFood = foodLookup.get(item.name.toLowerCase());
      const estimatedRevenue = matchedFood
        ? matchedFood.price * item.quantity
        : fallbackPerItem;
      const key = matchedFood?.name ?? item.name;
      const existing = dishMap.get(key);
      if (existing) {
        existing.unitsSold += item.quantity;
        existing.estimatedRevenue += estimatedRevenue;
      } else {
        dishMap.set(key, {
          name: key,
          category: matchedFood?.category ?? "Menu Item",
          unitsSold: item.quantity,
          estimatedRevenue,
        });
      }
    }
  }

  const topDishes = Array.from(dishMap.values())
    .map((dish) => ({
      ...dish,
      estimatedRevenue: Math.round(dish.estimatedRevenue),
    }))
    .sort((a, b) => b.unitsSold - a.unitsSold || b.estimatedRevenue - a.estimatedRevenue);

  return {
    summary: {
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      deliveredRevenue: Math.round(deliveredRevenue * 100) / 100,
      pendingRevenue: Math.round(pendingRevenue * 100) / 100,
      totalOrders,
      deliveredOrders: deliveredList.length,
      pendingOrders: totalOrders - deliveredList.length,
      averageOrderValue: Math.round(averageOrderValue * 100) / 100,
    },
    paymentBreakdown,
    statusBreakdown,
    topDishes,
    orders,
  };
}

export function listOrders(): AdminOrderSummary[] {
  return readDb().orders;
}

export function updateOrderStatus(
  id: string,
  status: OrderStatus,
): AdminOrderSummary | null {
  const db = readDb();
  const index = db.orders.findIndex((o) => o.id === id);
  if (index < 0) return null;
  const updated: AdminOrderSummary = {
    ...db.orders[index],
    status,
  };
  db.orders[index] = updated;
  writeDb(db);
  return updated;
}
