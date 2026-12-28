import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type {
  AdminCategory,
  AdminDatabase,
  AdminFoodItem,
  AdminMealTime,
  AdminOrderSummary,
  AdminSettings,
  FoodType,
  MealManualOverride,
  OrderStatus,
  SalesReportData,
  TopSellingDish,
} from "./admin-types";
import {
  formatTime12h,
  isMealTimeOpenAt,
  parseManualOverride,
  parseTimeToMinutes,
  validateScheduleWindow,
} from "./meal-service";
import {
  assignCategoryProductNumbers,
  compareProductsByNumber,
  ensureUniqueCategoryNumbers,
  generateNextProductId,
  normalizeCategoryNumber,
  suggestNextCategoryNumber,
} from "./category-numbering";
import { seedSupabaseAdminUsers } from "./admin-users-store";
import { getSupabaseServerClient, isSupabaseConfigured } from "./supabase";

export { formatTime12h, parseManualOverride, parseTimeToMinutes };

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
  breakfast: { startTime: "07:00", endTime: "11:00" },
  lunch: { startTime: "12:00", endTime: "16:00" },
  evening_snacks: { startTime: "16:00", endTime: "19:00" },
  dinner: { startTime: "19:00", endTime: "23:00" },
};

const DEFAULT_CATEGORY_MEAL_TIMES: Record<string, string[]> = {
  idly: ["breakfast"],
  dosa: ["breakfast", "dinner"],
  biryani: ["lunch", "dinner"],
  rice: ["lunch", "dinner"],
  chicken_fried_rice: ["lunch", "dinner"],
  snacks: ["evening_snacks"],
  chicken: ["lunch", "dinner"],
  mutton: ["lunch", "dinner"],
  fish: ["lunch", "dinner"],
  desserts: ["evening_snacks", "dinner"],
  beverages: ["breakfast", "lunch", "evening_snacks", "dinner"],
};

function formatOrderTimestampIst(raw?: string | Date | null): string {
  const date =
    raw instanceof Date
      ? raw
      : typeof raw === "string" && raw.trim()
        ? new Date(raw)
        : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  return safeDate.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function normalizeOrderDateDisplay(
  rawOrderDate: unknown,
  createdAt?: unknown,
): string {
  const trimmed =
    typeof rawOrderDate === "string" ? rawOrderDate.trim() : "";
  if (trimmed && !/^just\s*now$/i.test(trimmed)) {
    return trimmed;
  }
  const rawCreatedAt =
    typeof createdAt === "string" ? createdAt.trim() : undefined;
  return formatOrderTimestampIst(rawCreatedAt);
}

export function isMealTimeOpenNow(
  mealTime: Pick<AdminMealTime, "startTime" | "endTime" | "isActive"> & {
    manualOverride?: MealManualOverride;
  },
  now: Date = new Date(),
  useLocalWallClock = false,
): boolean {
  return isMealTimeOpenAt(
    {
      ...mealTime,
      manualOverride: mealTime.manualOverride ?? "auto",
    },
    now,
    useLocalWallClock,
  );
}

const INITIAL_DATABASE: AdminDatabase = {
  categories: [
    {
      id: "idly",
      name: "Idly",
      subtitle: "Steamed fluffy rice cakes & chutneys",
      imageUrl:
        "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=400&q=80",
      mealTimeIds: ["breakfast"],
      mealTimes: ["Breakfast"],
      isActive: true,
      createdAt: "2026-12-01T10:00:00.000Z",
    },
    {
      id: "dosa",
      name: "Dosa",
      subtitle: "Crispy golden ghee roast & masala dosa",
      imageUrl:
        "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=400&q=80",
      mealTimeIds: ["breakfast", "dinner"],
      mealTimes: ["Breakfast", "Dinner"],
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
      startTime: "07:00",
      endTime: "11:00",
      isActive: true,
      manualOverride: "auto",
      createdAt: "2026-12-01T08:00:00.000Z",
      updatedAt: "2026-12-01T08:00:00.000Z",
    },
    {
      id: "lunch",
      name: "Lunch",
      startTime: "12:00",
      endTime: "16:00",
      isActive: true,
      manualOverride: "auto",
      createdAt: "2026-12-01T08:05:00.000Z",
      updatedAt: "2026-12-01T08:05:00.000Z",
    },
    {
      id: "dinner",
      name: "Dinner",
      startTime: "19:00",
      endTime: "23:00",
      isActive: true,
      manualOverride: "auto",
      createdAt: "2026-12-01T08:10:00.000Z",
      updatedAt: "2026-12-01T08:10:00.000Z",
    },
    {
      id: "evening_snacks",
      name: "Evening Snacks",
      startTime: "16:00",
      endTime: "19:00",
      isActive: true,
      manualOverride: "auto",
      createdAt: "2026-12-01T08:15:00.000Z",
      updatedAt: "2026-12-01T08:15:00.000Z",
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
      isBestSeller: false,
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
      isBestSeller: false,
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
      isBestSeller: false,
      isRecommended: true,
      createdAt: "2026-12-07T13:15:00.000Z",
    },
    {
      id: "f15",
      name: "Idly",
      description:
        "Steamed fluffy rice cakes served warm with hot drumstick sambar and three signature freshly ground chutneys.",
      price: 99,
      rating: 4.8,
      category_id: "idly",
      category: "Idly",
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
      id: "f3",
      name: "Dosa",
      description:
        "Golden fermented rice-lentil crepe roasted with pure ghee, stuffed with spiced potato masala, coconut chutney, and sambar.",
      price: 149,
      rating: 4.7,
      category_id: "dosa",
      category: "Dosa",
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
      isBestSeller: false,
      isRecommended: false,
      createdAt: "2026-12-09T08:00:00.000Z",
    },
    {
      id: "f2",
      name: "Paneer Tikka Makhani Bowl",
      description:
        "Char-grilled cottage cheese cubes glazed in creamy tomato makhani gravy, served over fragrant jeera rice with kachumber.",
      price: 269,
      originalPrice: 310,
      rating: 4.8,
      category_id: "rice",
      category: "Rice",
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
      isBestSeller: false,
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
      isBestSeller: false,
      isRecommended: true,
      createdAt: "2026-12-02T18:10:00.000Z",
    },
  ],
  orders: [
    {
      id: "10428",
      customerName: "Aarav Sharma",
      customerPhone: "+91 98765 43210",
      itemsSummary: "Hyderabadi Dum Biryani × 1, Signature Mango Lassi × 1",
      totalAmount: 389.3,
      status: "preparing",
      paymentMethod: "Online Payment (UPI)",
      orderDate: "Today, 1:15 PM",
    },
    {
      id: "10391",
      customerName: "Priya Nair",
      customerPhone: "+91 98220 11445",
      itemsSummary: "Paneer Tikka Makhani Bowl × 2, Belgian Choco Lava Cake × 1",
      totalAmount: 602.85,
      status: "delivered",
      paymentMethod: "Cash on Delivery",
      orderDate: "Yesterday, 8:20 PM",
    },
    {
      id: "10312",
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
    autoConfirmOrders: false,
    showUnavailableItems: false,
  },
};

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "spicecraft-data")
  : path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "admin-db.json");
const CATEGORY_NUMBERS_FILE = path.join(DATA_DIR, "category-numbers.json");

let memoryFallback: AdminDatabase = structuredClone(INITIAL_DATABASE);
let memoryCategoryNumbers: Record<string, number> = {};

function readCategoryNumbersMap(): Record<string, number> {
  try {
    if (!fs.existsSync(CATEGORY_NUMBERS_FILE)) {
      return { ...memoryCategoryNumbers };
    }
    const raw = fs.readFileSync(CATEGORY_NUMBERS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { ...memoryCategoryNumbers };
    }
    const next: Record<string, number> = {};
    for (const [key, val] of Object.entries(parsed)) {
      const num = normalizeCategoryNumber(val);
      if (num !== undefined) next[key] = num;
    }
    memoryCategoryNumbers = next;
    return { ...next };
  } catch {
    return { ...memoryCategoryNumbers };
  }
}

function writeCategoryNumberEntry(categoryId: string, num: number): void {
  const current = readCategoryNumbersMap();
  current[categoryId] = num;
  memoryCategoryNumbers = current;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(CATEGORY_NUMBERS_FILE, JSON.stringify(current, null, 2));
  } catch {
    // Keep memory fallback on read-only FS
  }
}

function slugifyCategory(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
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
    matchedCategory?.id ??
    (rawCategoryId || slugifyCategory(rawCategoryName) || "general");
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
    badge:
      typeof raw.badge === "string" && raw.badge.trim()
        ? raw.badge.trim()
        : undefined,
    isAvailable:
      typeof raw.isAvailable === "boolean"
        ? raw.isAvailable
        : typeof (raw as { isActive?: unknown }).isActive === "boolean"
          ? Boolean((raw as { isActive?: unknown }).isActive)
          : true,
    isActive:
      typeof (raw as { isActive?: unknown }).isActive === "boolean"
        ? Boolean((raw as { isActive?: unknown }).isActive)
        : typeof raw.isAvailable === "boolean"
          ? raw.isAvailable
          : true,
    isPopular: Boolean(raw.isPopular),
    isBestSeller: Boolean(raw.isBestSeller),
    isRecommended: Boolean(raw.isRecommended),
    createdAt:
      typeof raw.createdAt === "string"
        ? raw.createdAt
        : new Date().toISOString(),
  };
}

function normalizeMealTime(
  raw: Partial<AdminMealTime> & {
    manual_override?: string;
    updated_at?: string;
  },
): AdminMealTime {
  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : `mt_${Date.now()}`;
  const name =
    typeof raw.name === "string" && raw.name.trim()
      ? raw.name.trim()
      : "Meal Time";
  const key = slugifyCategory(id) || slugifyCategory(name);
  const fallbackWindow = DEFAULT_MEAL_TIME_WINDOWS[id] ??
    DEFAULT_MEAL_TIME_WINDOWS[key] ?? { startTime: "07:00", endTime: "23:00" };
  const startTime =
    parseTimeToMinutes(raw.startTime) !== null
      ? raw.startTime!.trim()
      : fallbackWindow.startTime;
  const endTime =
    parseTimeToMinutes(raw.endTime) !== null
      ? raw.endTime!.trim()
      : fallbackWindow.endTime;
  const isActive = typeof raw.isActive === "boolean" ? raw.isActive : true;
  const manualOverride = parseManualOverride(
    raw.manualOverride ?? raw.manual_override,
    isActive ? "auto" : "disabled",
  );
  const createdAt =
    typeof raw.createdAt === "string"
      ? raw.createdAt
      : new Date().toISOString();

  return {
    id,
    name,
    startTime,
    endTime,
    isActive,
    manualOverride,
    createdAt,
    updatedAt:
      typeof raw.updatedAt === "string"
        ? raw.updatedAt
        : typeof raw.updated_at === "string"
          ? raw.updated_at
          : createdAt,
  };
}

function normalizeCategory(
  raw: Partial<AdminCategory>,
  mealTimesCatalog: AdminMealTime[],
): AdminCategory {
  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : `cat_${Date.now()}`;
  const name =
    typeof raw.name === "string" && raw.name.trim()
      ? raw.name.trim()
      : "General";
  const slug = slugifyCategory(name);
  const resolved = resolveMealTimeList(
    Array.isArray(raw.mealTimeIds) ? raw.mealTimeIds : undefined,
    Array.isArray(raw.mealTimes) ? raw.mealTimes : undefined,
    mealTimesCatalog,
  );
  const fallbackIds = DEFAULT_CATEGORY_MEAL_TIMES[id] ??
    DEFAULT_CATEGORY_MEAL_TIMES[slug] ?? ["lunch", "dinner"];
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

  const categoryNumber = normalizeCategoryNumber(raw.categoryNumber);

  return {
    id,
    name,
    ...(categoryNumber !== undefined ? { categoryNumber } : {}),
    subtitle: typeof raw.subtitle === "string" ? raw.subtitle.trim() : "",
    imageUrl: typeof raw.imageUrl === "string" ? raw.imageUrl.trim() : "",
    mealTimeIds: finalMealTimes.map((mt) => mt.id),
    mealTimes: finalMealTimes.map((mt) => mt.name),
    isActive: typeof raw.isActive === "boolean" ? raw.isActive : true,
    createdAt:
      typeof raw.createdAt === "string"
        ? raw.createdAt
        : new Date().toISOString(),
  };
}

function readLocalDb(): AdminDatabase {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      const seededCategories = ensureUniqueCategoryNumbers(
        structuredClone(INITIAL_DATABASE.categories),
        readCategoryNumbersMap(),
      );
      const seededFoods = assignCategoryProductNumbers(
        structuredClone(INITIAL_DATABASE.foods),
        seededCategories,
      );
      const seeded: AdminDatabase = {
        ...structuredClone(INITIAL_DATABASE),
        categories: seededCategories,
        foods: seededFoods,
      };
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(seeded, null, 2));
      return seeded;
    }
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<AdminDatabase>;
    const mealTimes =
      Array.isArray(parsed.mealTimes) && parsed.mealTimes.length > 0
        ? parsed.mealTimes.map((mt) => normalizeMealTime(mt))
        : structuredClone(INITIAL_DATABASE.mealTimes);
    const categories = ensureUniqueCategoryNumbers(
      Array.isArray(parsed.categories)
        ? parsed.categories.map((cat) => normalizeCategory(cat, mealTimes))
        : structuredClone(INITIAL_DATABASE.categories),
      readCategoryNumbersMap(),
    );
    const rawFoods = Array.isArray(parsed.foods)
      ? parsed.foods.map((item) => normalizeFoodItem(item, categories, mealTimes))
      : structuredClone(INITIAL_DATABASE.foods);
    const foods = assignCategoryProductNumbers(rawFoods, categories);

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

const DB_CACHE_TTL_MS = 10_000;
const SCHEMA_READY_TTL_MS = 60_000;

let cachedDb: AdminDatabase | null = null;
let cachedDbExpiresAt = 0;
let inFlightReadDb: Promise<AdminDatabase> | null = null;
let dbCacheGeneration = 0;

let supabaseSeedDone = false;
let inFlightSeedPromise: Promise<void> | null = null;

let cachedSchemaReadyAt = 0;

function invalidateDbCache(): void {
  cachedDb = null;
  cachedDbExpiresAt = 0;
  inFlightReadDb = null;
  dbCacheGeneration += 1;
}

function writeLocalDb(nextDb: AdminDatabase): void {
  memoryFallback = nextDb;
  invalidateDbCache();
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(nextDb, null, 2));
  } catch {
    // Keep memory fallback if filesystem write is unavailable
  }
}

async function seedSupabaseIfEmpty(): Promise<void> {
  if (supabaseSeedDone) return;
  if (inFlightSeedPromise) {
    await inFlightSeedPromise;
    return;
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) return;

  const task = (async () => {
    const [mtRes, catRes] = await Promise.all([
      supabase.from("meal_times").select("id").limit(1),
      supabase.from("categories").select("id").limit(1),
    ]);
    if (mtRes.error || catRes.error) return;
    if ((mtRes.data?.length ?? 0) > 0 || (catRes.data?.length ?? 0) > 0) {
      supabaseSeedDone = true;
      cachedSchemaReadyAt = Date.now() + SCHEMA_READY_TTL_MS;
      return;
    }

    const seedSource = readLocalDb();

  await supabase.from("meal_times").upsert(
    seedSource.mealTimes.map((mt) => ({
      id: mt.id,
      name: mt.name,
      start_time: mt.startTime,
      end_time: mt.endTime,
      is_active: mt.isActive,
      manual_override: mt.manualOverride,
      created_at: mt.createdAt,
      updated_at: mt.updatedAt,
    })),
    { onConflict: "id" },
  );

  await supabase.from("meal_timings").upsert(
    seedSource.mealTimes.map((mt) => ({
      id: mt.id,
      meal_name: mt.name,
      start_time: mt.startTime,
      end_time: mt.endTime,
      is_enabled: mt.isActive,
      manual_override: mt.manualOverride,
      created_at: mt.createdAt,
      updated_at: mt.updatedAt,
    })),
    { onConflict: "id" },
  );

  await supabase.from("categories").upsert(
    seedSource.categories.map((c) => ({
      id: c.id,
      name: c.name,
      subtitle: c.subtitle,
      image_url: c.imageUrl,
      is_active: c.isActive,
      created_at: c.createdAt,
    })),
    { onConflict: "id" },
  );

  const catLinks = seedSource.categories.flatMap((c) =>
    c.mealTimeIds.map((mtId) => ({ category_id: c.id, meal_time_id: mtId })),
  );
  if (catLinks.length > 0) {
    await supabase
      .from("category_meal_times")
      .upsert(catLinks, { onConflict: "category_id,meal_time_id" });
  }

  await supabase.from("products").upsert(
    seedSource.foods.map((f) => ({
      id: f.id,
      name: f.name,
      description: f.description,
      price: f.price,
      original_price: f.originalPrice ?? null,
      rating: f.rating,
      category_id: f.category_id,
      food_type: f.food_type,
      image_url: f.imageUrl,
      prep_time: f.prepTime,
      badge: f.badge ?? null,
      is_available: f.isAvailable,
      is_popular: f.isPopular,
      is_best_seller: f.isBestSeller,
      is_recommended: f.isRecommended,
      created_at: f.createdAt,
    })),
    { onConflict: "id" },
  );

  const prodLinks = seedSource.foods.flatMap((f) =>
    f.mealTimeIds.map((mtId) => ({ product_id: f.id, meal_time_id: mtId })),
  );
  if (prodLinks.length > 0) {
    await supabase
      .from("product_meal_times")
      .upsert(prodLinks, { onConflict: "product_id,meal_time_id" });
  }

  await supabase.from("orders").upsert(
    seedSource.orders.map((o) => ({
      id: o.id,
      customer_name: o.customerName,
      customer_phone: o.customerPhone,
      items_summary: o.itemsSummary,
      total_amount: o.totalAmount,
      status: o.status,
      payment_method: o.paymentMethod,
      order_date: o.orderDate,
    })),
    { onConflict: "id" },
  );

  await supabase.from("restaurant_settings").upsert(
    {
      id: "default",
      restaurant_name: seedSource.settings.restaurantName,
      tagline: seedSource.settings.tagline,
      support_phone: seedSource.settings.supportPhone,
      support_email: seedSource.settings.supportEmail,
      about: seedSource.settings.about,
      delivery_time: seedSource.settings.deliveryTime,
      free_delivery_min_order: seedSource.settings.freeDeliveryMinOrder,
      delivery_fee: seedSource.settings.deliveryFee,
      tax_percent: seedSource.settings.taxPercent,
      accepting_orders: seedSource.settings.acceptingOrders,
      auto_confirm_orders: seedSource.settings.autoConfirmOrders,
      show_unavailable_items: seedSource.settings.showUnavailableItems,
    },
    { onConflict: "id" },
  );

  try {
    await seedSupabaseAdminUsers();
  } catch {
    // Ignore if admin_users migration has not been applied yet
  }
  supabaseSeedDone = true;
  cachedSchemaReadyAt = Date.now() + SCHEMA_READY_TTL_MS;
  })();

  inFlightSeedPromise = task;
  try {
    await task;
  } finally {
    if (inFlightSeedPromise === task) {
      inFlightSeedPromise = null;
    }
  }
}

async function fetchDbFromSource(): Promise<AdminDatabase> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return readLocalDb();
  }

  try {
    await seedSupabaseIfEmpty();

    const [
      mealRes,
      catRes,
      catLinksRes,
      prodRes,
      prodLinksRes,
      ordersRes,
      settingsRes,
    ] = await Promise.all([
      supabase.from("meal_times").select("*").order("created_at", { ascending: true }),
      supabase.from("categories").select("*").order("created_at", { ascending: true }),
      supabase.from("category_meal_times").select("*"),
      supabase.from("products").select("*").order("created_at", { ascending: false }),
      supabase.from("product_meal_times").select("*"),
      supabase.from("orders").select("*").order("created_at", { ascending: false }),
      supabase.from("restaurant_settings").select("*").eq("id", "default").maybeSingle(),
    ]);

    if (
      mealRes.error ||
      catRes.error ||
      prodRes.error ||
      ordersRes.error ||
      settingsRes.error
    ) {
      console.error(
        "[Supabase] Falling back to local store:",
        mealRes.error?.message ||
          catRes.error?.message ||
          prodRes.error?.message ||
          ordersRes.error?.message ||
          settingsRes.error?.message,
      );
      return readLocalDb();
    }

    const mealTimes: AdminMealTime[] = (mealRes.data ?? []).map((row) =>
      normalizeMealTime({
        id: String(row.id),
        name: String(row.name),
        startTime: String(row.start_time ?? "07:00"),
        endTime: String(row.end_time ?? "11:00"),
        isActive: Boolean(row.is_active),
        manualOverride: parseManualOverride(row.manual_override, "auto"),
        createdAt: String(row.created_at ?? new Date().toISOString()),
        updatedAt: String(
          row.updated_at ?? row.created_at ?? new Date().toISOString(),
        ),
      }),
    );

    const catMealMap = new Map<string, string[]>();
    for (const link of catLinksRes.data ?? []) {
      const list = catMealMap.get(String(link.category_id)) ?? [];
      list.push(String(link.meal_time_id));
      catMealMap.set(String(link.category_id), list);
    }

    const categories: AdminCategory[] = ensureUniqueCategoryNumbers(
      (catRes.data ?? []).map((row) =>
        normalizeCategory(
          {
            id: String(row.id),
            name: String(row.name),
            categoryNumber: normalizeCategoryNumber(row.category_number),
            subtitle: String(row.subtitle ?? ""),
            imageUrl: String(row.image_url ?? ""),
            mealTimeIds: catMealMap.get(String(row.id)) ?? [],
            isActive: Boolean(row.is_active),
            createdAt: String(row.created_at ?? new Date().toISOString()),
          },
          mealTimes,
        ),
      ),
      readCategoryNumbersMap(),
    );

    const prodMealMap = new Map<string, string[]>();
    for (const link of prodLinksRes.data ?? []) {
      const list = prodMealMap.get(String(link.product_id)) ?? [];
      list.push(String(link.meal_time_id));
      prodMealMap.set(String(link.product_id), list);
    }

    const rawFoods: AdminFoodItem[] = (prodRes.data ?? []).map((row) =>
      normalizeFoodItem(
        {
          id: String(row.id),
          ...(typeof row.product_number === "string" &&
          row.product_number.trim()
            ? { productNumber: row.product_number.trim() }
            : {}),
          name: String(row.name),
          description: String(row.description ?? ""),
          price: Number(row.price ?? 100),
          originalPrice:
            row.original_price !== null && row.original_price !== undefined
              ? Number(row.original_price)
              : undefined,
          rating: Number(row.rating ?? 4.8),
          category_id: String(row.category_id ?? ""),
          food_type: parseFoodType(row.food_type) ?? "veg",
          mealTimeIds: prodMealMap.get(String(row.id)) ?? [],
          imageUrl: String(row.image_url ?? ""),
          prepTime: String(row.prep_time ?? "20 mins"),
          badge: row.badge ? String(row.badge) : undefined,
          isAvailable: Boolean(row.is_available),
          isPopular: Boolean(row.is_popular),
          isBestSeller: Boolean(row.is_best_seller),
          isRecommended: Boolean(row.is_recommended),
          createdAt: String(row.created_at ?? new Date().toISOString()),
        },
        categories,
        mealTimes,
      ),
    );
    const foods = assignCategoryProductNumbers(rawFoods, categories);

    const orders: AdminOrderSummary[] = (ordersRes.data ?? []).map((row) => ({
      id: String(row.id),
      customerName: String(row.customer_name ?? ""),
      customerPhone: String(row.customer_phone ?? ""),
      itemsSummary: String(row.items_summary ?? ""),
      totalAmount: Number(row.total_amount ?? 0),
      status: (row.status as OrderStatus) ?? "placed",
      paymentMethod: String(row.payment_method ?? "Cash on Delivery"),
      orderDate: normalizeOrderDateDisplay(row.order_date, row.created_at),
      ...(row.created_at ? { createdAt: String(row.created_at) } : {}),
    }));

    const s = settingsRes.data;
    const settings: AdminSettings = s
      ? {
          restaurantName: String(s.restaurant_name),
          tagline: String(s.tagline),
          supportPhone: String(s.support_phone),
          supportEmail: String(s.support_email),
          about: String(s.about),
          deliveryTime: String(s.delivery_time),
          freeDeliveryMinOrder: Number(s.free_delivery_min_order),
          deliveryFee: Number(s.delivery_fee),
          taxPercent: Number(s.tax_percent),
          acceptingOrders: Boolean(s.accepting_orders),
          autoConfirmOrders: Boolean(s.auto_confirm_orders),
          showUnavailableItems: Boolean(s.show_unavailable_items),
        }
      : structuredClone(INITIAL_DATABASE.settings);

    return { categories, mealTimes, foods, orders, settings };
  } catch (err) {
    console.error("[Supabase] Read error, using local fallback:", err);
    return readLocalDb();
  }
}

async function readDb(options?: { bypassCache?: boolean }): Promise<AdminDatabase> {
  const bypassCache = Boolean(options?.bypassCache);
  if (!bypassCache && cachedDb && Date.now() < cachedDbExpiresAt) {
    return cachedDb;
  }

  if (!bypassCache && inFlightReadDb) {
    return inFlightReadDb;
  }

  const generation = dbCacheGeneration;
  const loadPromise = fetchDbFromSource().then((db) => {
    if (generation === dbCacheGeneration) {
      cachedDb = db;
      cachedDbExpiresAt = Date.now() + DB_CACHE_TTL_MS;
    }
    return db;
  });

  if (!bypassCache) {
    inFlightReadDb = loadPromise;
  }

  try {
    return await loadPromise;
  } finally {
    if (!bypassCache && inFlightReadDb === loadPromise) {
      inFlightReadDb = null;
    }
  }
}

async function checkSupabaseStatus(): Promise<{
  ready: boolean;
  reason?: string;
}> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return { ready: false, reason: "missing_config" };
  const { error } = await supabase.from("meal_times").select("id").limit(1);
  if (error) {
    cachedSchemaReadyAt = 0;
    if (error.code === "PGRST205" || error.code === "42P01") {
      return { ready: false, reason: "missing_tables" };
    }
    if (error.code === "42501") {
      return { ready: false, reason: "permission_denied" };
    }
    console.error("[Supabase] Table check failed:", error.message);
    return { ready: false, reason: error.message };
  }
  cachedSchemaReadyAt = Date.now() + SCHEMA_READY_TTL_MS;
  return { ready: true };
}

async function isSupabaseSchemaReady(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  if (Date.now() < cachedSchemaReadyAt) return true;
  return (await checkSupabaseStatus()).ready;
}

export async function getDatabaseHealth(): Promise<{
  provider: "supabase" | "local-json";
  supabaseConfigured: boolean;
  tablesReady: boolean;
  hint?: string;
}> {
  const configured = isSupabaseConfigured();
  if (!configured) {
    return {
      provider: "local-json",
      supabaseConfigured: false,
      tablesReady: false,
      hint: "Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.",
    };
  }
  const status = await checkSupabaseStatus();
  let hint: string | undefined;
  if (!status.ready) {
    if (status.reason === "permission_denied") {
      hint =
        "Supabase denied table access (42501). Run the GRANT statements from backend/supabase/schema.sql in Supabase SQL Editor.";
    } else if (status.reason === "missing_tables") {
      hint =
        "Supabase API keys are valid, but tables do not exist yet. Run backend/supabase/schema.sql in Supabase SQL Editor.";
    } else if (status.reason) {
      hint = status.reason;
    }
  }
  return {
    provider: status.ready ? "supabase" : "local-json",
    supabaseConfigured: true,
    tablesReady: status.ready,
    ...(hint ? { hint } : {}),
  };
}

export async function getOverviewData() {
  const db = await readDb();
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

export async function listCategories(): Promise<AdminCategory[]> {
  return (await readDb()).categories;
}

export async function createCategory(
  input: Omit<
    AdminCategory,
    "id" | "createdAt" | "mealTimeIds" | "mealTimes"
  > & {
    categoryNumber?: number;
    mealTimeIds?: string[];
    mealTimes?: string[];
  },
): Promise<AdminCategory> {
  const db = await readDb({ bypassCache: true });
  const slug = slugifyCategory(input.name);
  const requestedNumber = normalizeCategoryNumber(input.categoryNumber);

  if (requestedNumber !== undefined) {
    const duplicateNum = db.categories.find(
      (c) => c.categoryNumber === requestedNumber,
    );
    if (duplicateNum) {
      throw new Error(
        `Category number ${requestedNumber} is already assigned to "${duplicateNum.name}".`,
      );
    }
  }

  const categoryNumber =
    requestedNumber ?? suggestNextCategoryNumber(db.categories);
  const numericIdCandidate = String(categoryNumber);
  const idTaken = db.categories.some((c) => c.id === numericIdCandidate);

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
    id: idTaken ? `${slug || "cat"}_${Date.now()}` : numericIdCandidate,
    name: input.name.trim(),
    categoryNumber,
    subtitle: input.subtitle.trim(),
    imageUrl: input.imageUrl.trim(),
    mealTimeIds: finalMealTimes.map((mt) => mt.id),
    mealTimes: finalMealTimes.map((mt) => mt.name),
    isActive: input.isActive,
    createdAt: new Date().toISOString(),
  };

  writeCategoryNumberEntry(category.id, categoryNumber);

  const supabase = (await isSupabaseSchemaReady())
    ? getSupabaseServerClient()
    : null;
  if (supabase) {
    const { error: insertWithNumErr } = await supabase
      .from("categories")
      .insert({
        id: category.id,
        name: category.name,
        category_number: categoryNumber,
        subtitle: category.subtitle,
        image_url: category.imageUrl,
        is_active: category.isActive,
        created_at: category.createdAt,
      });

    if (insertWithNumErr) {
      // Fallback if DB column `category_number` has not been migrated yet
      await supabase.from("categories").insert({
        id: category.id,
        name: category.name,
        subtitle: category.subtitle,
        image_url: category.imageUrl,
        is_active: category.isActive,
        created_at: category.createdAt,
      });
    }
    if (category.mealTimeIds.length > 0) {
      await supabase.from("category_meal_times").insert(
        category.mealTimeIds.map((mtId) => ({
          category_id: category.id,
          meal_time_id: mtId,
        })),
      );
    }
    invalidateDbCache();
    return category;
  }

  db.categories.push(category);
  writeLocalDb(db);
  return category;
}

export async function updateCategory(
  id: string,
  patch: Partial<
    Omit<AdminCategory, "id" | "createdAt" | "mealTimes"> & {
      mealTimes?: string[];
    }
  >,
): Promise<AdminCategory | null> {
  const db = await readDb({ bypassCache: true });
  const index = db.categories.findIndex((c) => c.id === id);
  if (index < 0) return null;
  const existing = db.categories[index];

  const requestedNumber =
    patch.categoryNumber !== undefined
      ? normalizeCategoryNumber(patch.categoryNumber)
      : undefined;
  if (patch.categoryNumber !== undefined && requestedNumber === undefined) {
    throw new Error("Category number must be a positive whole number.");
  }
  if (requestedNumber !== undefined) {
    const duplicateNum = db.categories.find(
      (c) => c.id !== id && c.categoryNumber === requestedNumber,
    );
    if (duplicateNum) {
      throw new Error(
        `Category number ${requestedNumber} is already assigned to "${duplicateNum.name}".`,
      );
    }
  }

  const nextCategoryNumber = requestedNumber ?? existing.categoryNumber;

  const hasMealTimePatch =
    patch.mealTimeIds !== undefined || patch.mealTimes !== undefined;
  const resolvedMealTimes = hasMealTimePatch
    ? resolveMealTimeList(patch.mealTimeIds, patch.mealTimes, db.mealTimes)
    : resolveMealTimeList(existing.mealTimeIds, existing.mealTimes, db.mealTimes);

  const updated: AdminCategory = {
    ...existing,
    ...patch,
    ...(nextCategoryNumber !== undefined
      ? { categoryNumber: nextCategoryNumber }
      : {}),
    name: patch.name !== undefined ? patch.name.trim() : existing.name,
    subtitle:
      patch.subtitle !== undefined ? patch.subtitle.trim() : existing.subtitle,
    imageUrl:
      patch.imageUrl !== undefined ? patch.imageUrl.trim() : existing.imageUrl,
    mealTimeIds: resolvedMealTimes.map((mt) => mt.id),
    mealTimes: resolvedMealTimes.map((mt) => mt.name),
  };

  if (nextCategoryNumber !== undefined) {
    writeCategoryNumberEntry(id, nextCategoryNumber);
  }

  const supabase = (await isSupabaseSchemaReady())
    ? getSupabaseServerClient()
    : null;
  if (supabase) {
    const { error: updateWithNumErr } = await supabase
      .from("categories")
      .update({
        name: updated.name,
        ...(nextCategoryNumber !== undefined
          ? { category_number: nextCategoryNumber }
          : {}),
        subtitle: updated.subtitle,
        image_url: updated.imageUrl,
        is_active: updated.isActive,
      })
      .eq("id", id);

    if (updateWithNumErr && nextCategoryNumber !== undefined) {
      await supabase
        .from("categories")
        .update({
          name: updated.name,
          subtitle: updated.subtitle,
          image_url: updated.imageUrl,
          is_active: updated.isActive,
        })
        .eq("id", id);
    }

    if (hasMealTimePatch) {
      await supabase
        .from("category_meal_times")
        .delete()
        .eq("category_id", id);
      if (updated.mealTimeIds.length > 0) {
        await supabase.from("category_meal_times").insert(
          updated.mealTimeIds.map((mtId) => ({
            category_id: id,
            meal_time_id: mtId,
          })),
        );
      }
    }

    if (
      nextCategoryNumber !== undefined &&
      nextCategoryNumber !== existing.categoryNumber
    ) {
      const catFoods = db.foods
        .filter((f) => f.category_id === id)
        .sort((a, b) => {
          const ca = a.createdAt ?? "";
          const cb = b.createdAt ?? "";
          if (ca !== cb) return ca.localeCompare(cb);
          return a.id.localeCompare(b.id);
        });
      const base = nextCategoryNumber * 10;
      for (let i = 0; i < catFoods.length; i += 1) {
        const nextNum = String(base + (i + 1));
        const { error: prodNumErr } = await supabase
          .from("products")
          .update({ product_number: nextNum })
          .eq("id", catFoods[i].id);
        if (prodNumErr) break;
      }
    }
    invalidateDbCache();
    return updated;
  }

  db.categories[index] = updated;
  if (patch.name !== undefined) {
    db.foods = db.foods.map((food) =>
      food.category_id === id ? { ...food, category: updated.name } : food,
    );
  }
  writeLocalDb(db);
  return updated;
}

export async function deleteCategory(id: string): Promise<boolean> {
  const supabase = (await isSupabaseSchemaReady())
    ? getSupabaseServerClient()
    : null;
  if (supabase) {
    const { error, count } = await supabase
      .from("categories")
      .delete({ count: "exact" })
      .eq("id", id);
    if (!error && (count ?? 1) > 0) {
      invalidateDbCache();
      return true;
    }
    return false;
  }

  const db = readLocalDb();
  const next = db.categories.filter((c) => c.id !== id);
  if (next.length === db.categories.length) return false;
  db.categories = next;
  writeLocalDb(db);
  return true;
}

export async function resolveCategoryRef(input: {
  categoryId?: string;
  category?: string;
}): Promise<AdminCategory | null> {
  const categories = await listCategories();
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

export async function listMealTimes(): Promise<AdminMealTime[]> {
  return (await readDb()).mealTimes;
}

export async function createMealTime(input: {
  name: string;
  startTime?: string;
  endTime?: string;
  isActive?: boolean;
  manualOverride?: MealManualOverride;
}): Promise<{ mealTime?: AdminMealTime; error?: string; status?: number }> {
  const db = await readDb({ bypassCache: true });
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    return { error: "Meal time name is required.", status: 400 };
  }

  const startTime = (input.startTime ?? "07:00").trim();
  const endTime = (input.endTime ?? "11:00").trim();
  const validation = validateScheduleWindow(
    startTime,
    endTime,
    db.mealTimes,
  );
  if (validation.error) {
    return { error: validation.error, status: validation.status ?? 400 };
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

  const nowIso = new Date().toISOString();
  const slug = slugifyCategory(trimmedName);
  const isActive = input.isActive ?? true;
  const manualOverride =
    input.manualOverride ?? (isActive ? "auto" : "disabled");

  const mealTime: AdminMealTime = {
    id: `${slug || "meal_time"}_${Date.now()}`,
    name: trimmedName,
    startTime,
    endTime,
    isActive,
    manualOverride,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const supabase = (await isSupabaseSchemaReady())
    ? getSupabaseServerClient()
    : null;
  if (supabase) {
    const { error } = await supabase.from("meal_times").insert({
      id: mealTime.id,
      name: mealTime.name,
      start_time: mealTime.startTime,
      end_time: mealTime.endTime,
      is_active: mealTime.isActive,
      manual_override: mealTime.manualOverride,
      created_at: mealTime.createdAt,
      updated_at: mealTime.updatedAt,
    });
    if (error) {
      return { error: error.message, status: 500 };
    }
    await supabase.from("meal_timings").upsert(
      {
        id: mealTime.id,
        meal_name: mealTime.name,
        start_time: mealTime.startTime,
        end_time: mealTime.endTime,
        is_enabled: mealTime.isActive,
        manual_override: mealTime.manualOverride,
        created_at: mealTime.createdAt,
        updated_at: mealTime.updatedAt,
      },
      { onConflict: "id" },
    );
    invalidateDbCache();
    return { mealTime };
  }

  db.mealTimes.push(mealTime);
  writeLocalDb(db);
  return { mealTime };
}

export async function updateMealTime(
  id: string,
  patch: {
    name?: string;
    startTime?: string;
    endTime?: string;
    isActive?: boolean;
    manualOverride?: MealManualOverride;
  },
): Promise<{ mealTime?: AdminMealTime; error?: string; status?: number }> {
  const db = await readDb({ bypassCache: true });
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

  const scheduleChanged =
    patch.startTime !== undefined || patch.endTime !== undefined;
  if (scheduleChanged) {
    const validation = validateScheduleWindow(
      nextStartTime,
      nextEndTime,
      db.mealTimes,
      id,
      true,
    );
    if (validation.error) {
      return { error: validation.error, status: validation.status ?? 400 };
    }
  }

  const duplicate = db.mealTimes.some(
    (mt) => mt.id !== id && mt.name.toLowerCase() === nextName.toLowerCase(),
  );
  if (duplicate) {
    return {
      error: `Meal time "${nextName}" already exists.`,
      status: 409,
    };
  }

  const nextIsActive =
    typeof patch.isActive === "boolean" ? patch.isActive : existing.isActive;
  const nextManualOverride: MealManualOverride =
    patch.manualOverride !== undefined
      ? patch.manualOverride
      : typeof patch.isActive === "boolean"
        ? patch.isActive
          ? "auto"
          : "disabled"
        : existing.manualOverride;

  const updated: AdminMealTime = {
    ...existing,
    name: nextName,
    startTime: nextStartTime,
    endTime: nextEndTime,
    isActive: nextIsActive,
    manualOverride: nextManualOverride,
    updatedAt: new Date().toISOString(),
  };

  const supabase = (await isSupabaseSchemaReady())
    ? getSupabaseServerClient()
    : null;
  if (supabase) {
    const { error } = await supabase
      .from("meal_times")
      .update({
        name: updated.name,
        start_time: updated.startTime,
        end_time: updated.endTime,
        is_active: updated.isActive,
        manual_override: updated.manualOverride,
        updated_at: updated.updatedAt,
      })
      .eq("id", id);
    if (error) {
      return { error: error.message, status: 500 };
    }
    await supabase.from("meal_timings").upsert(
      {
        id: updated.id,
        meal_name: updated.name,
        start_time: updated.startTime,
        end_time: updated.endTime,
        is_enabled: updated.isActive,
        manual_override: updated.manualOverride,
        created_at: updated.createdAt,
        updated_at: updated.updatedAt,
      },
      { onConflict: "id" },
    );
    invalidateDbCache();
    return { mealTime: updated };
  }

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

  writeLocalDb(db);
  return { mealTime: updated };
}

export async function deleteMealTime(id: string): Promise<boolean> {
  const supabase = (await isSupabaseSchemaReady())
    ? getSupabaseServerClient()
    : null;
  if (supabase) {
    const { error, count } = await supabase
      .from("meal_times")
      .delete({ count: "exact" })
      .eq("id", id);
    if (!error && (count ?? 1) > 0) {
      invalidateDbCache();
      return true;
    }
    return false;
  }

  const db = readLocalDb();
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
  writeLocalDb(db);
  return true;
}

export async function resolveMealTimeRefs(input: {
  mealTimeIds?: unknown[];
  mealTimes?: unknown[];
}): Promise<AdminMealTime[]> {
  const catalog = await listMealTimes();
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
  useLocalWallClock?: boolean;
  availableOnly?: boolean;
  search?: string;
}

export async function listFoods(
  filters?: FoodFilterOptions,
): Promise<AdminFoodItem[]> {
  const db = await readDb();
  const normalizedCategoryId = filters?.categoryId?.trim();
  const normalizedCategoryName = filters?.category?.trim().toLowerCase();
  const normalizedMealTimeId = filters?.mealTimeId?.trim();
  const normalizedMealTimeName = filters?.mealTime?.trim().toLowerCase();
  const normalizedSearch = filters?.search?.trim().toLowerCase();
  const activeCategoryIds = new Set(
    db.categories.filter((c) => c.isActive).map((c) => c.id),
  );
  const openMealTimeIds = filters?.activeMealTimeOnly
    ? new Set(
        db.mealTimes
          .filter((mt) =>
            isMealTimeOpenNow(
              mt,
              filters.now,
              Boolean(filters.useLocalWallClock),
            ),
          )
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
      if (filters?.availableOnly) {
        if (!food.isAvailable || !activeCategoryIds.has(food.category_id)) {
          return false;
        }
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
    .sort(compareProductsByNumber);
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

export async function createFood(
  input: CreateFoodInput,
): Promise<AdminFoodItem> {
  const db = await readDb({ bypassCache: true });
  const matchedCat = db.categories.find((c) => c.id === input.category_id);
  const categoryName = matchedCat?.name ?? input.category_id;
  const resolvedMealTimes = resolveMealTimeList(
    input.mealTimeIds,
    undefined,
    db.mealTimes,
  );

  const cleanPrice = Math.round(input.price * 100) / 100;
  const cleanOriginalPrice =
    input.originalPrice !== undefined
      ? Math.round(input.originalPrice * 100) / 100
      : undefined;

  const resolvedCategoryNumber =
    matchedCat?.categoryNumber ??
    normalizeCategoryNumber(input.category_id) ??
    suggestNextCategoryNumber(db.categories);
  const generatedId = generateNextProductId(
    resolvedCategoryNumber,
    db.foods,
    input.category_id,
  );

  const food: AdminFoodItem = {
    id: generatedId,
    productNumber: generatedId,
    name: input.name.trim(),
    description: input.description.trim(),
    price: cleanPrice,
    originalPrice: cleanOriginalPrice,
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
    isActive: input.isAvailable,
    isPopular: input.isPopular,
    isBestSeller: input.isBestSeller,
    isRecommended: input.isRecommended,
    createdAt: new Date().toISOString(),
  };

  const supabase = (await isSupabaseSchemaReady())
    ? getSupabaseServerClient()
    : null;
  if (supabase) {
    const baseInsertPayload = {
      id: food.id,
      name: food.name,
      description: food.description,
      price: food.price,
      original_price: food.originalPrice ?? null,
      rating: food.rating,
      category_id: food.category_id,
      food_type: food.food_type,
      image_url: food.imageUrl,
      prep_time: food.prepTime,
      badge: food.badge ?? null,
      is_available: food.isAvailable,
      is_popular: food.isPopular,
      is_best_seller: food.isBestSeller,
      is_recommended: food.isRecommended,
      created_at: food.createdAt,
    };
    let { error: insertErr } = await supabase.from("products").insert({
      ...baseInsertPayload,
      product_number: food.productNumber,
    });
    if (insertErr && insertErr.message.includes("product_number")) {
      const retry = await supabase.from("products").insert(baseInsertPayload);
      insertErr = retry.error;
    }
    if (insertErr) {
      throw new Error(`Failed to save product to PostgreSQL: ${insertErr.message}`);
    }
    if (food.mealTimeIds.length > 0) {
      const { error: mtErr } = await supabase.from("product_meal_times").insert(
        food.mealTimeIds.map((mtId) => ({
          product_id: food.id,
          meal_time_id: mtId,
        })),
      );
      if (mtErr) {
        throw new Error(`Failed to save meal times to PostgreSQL: ${mtErr.message}`);
      }
    }
    invalidateDbCache();
    return food;
  }

  db.foods.unshift(food);
  writeLocalDb(db);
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

export async function updateFood(
  id: string,
  patch: UpdateFoodPatch,
): Promise<AdminFoodItem | null> {
  const db = await readDb({ bypassCache: true });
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

  const categoryChanged = nextCategoryId !== existing.category_id;
  const resolvedCategoryNumber =
    matchedCat?.categoryNumber ??
    normalizeCategoryNumber(nextCategoryId) ??
    suggestNextCategoryNumber(db.categories);
  const nextProductNumber = categoryChanged
    ? generateNextProductId(resolvedCategoryNumber, db.foods, nextCategoryId)
    : existing.productNumber;

  const updated: AdminFoodItem = {
    ...existing,
    ...(nextProductNumber !== undefined
      ? { productNumber: nextProductNumber }
      : {}),
    ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
    ...(patch.description !== undefined
      ? { description: patch.description.trim() }
      : {}),
    ...(patch.price !== undefined
      ? { price: Math.round(patch.price * 100) / 100 }
      : {}),
    ...(patch.originalPrice !== undefined
      ? {
          originalPrice:
            patch.originalPrice !== null
              ? Math.round(patch.originalPrice * 100) / 100
              : undefined,
        }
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
      ? { isAvailable: patch.isAvailable, isActive: patch.isAvailable }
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

  const supabase = (await isSupabaseSchemaReady())
    ? getSupabaseServerClient()
    : null;
  if (supabase) {
    const baseUpdatePayload = {
      name: updated.name,
      description: updated.description,
      price: updated.price,
      original_price: updated.originalPrice ?? null,
      category_id: updated.category_id,
      food_type: updated.food_type,
      image_url: updated.imageUrl,
      prep_time: updated.prepTime,
      badge: updated.badge ?? null,
      is_available: updated.isAvailable,
      is_popular: updated.isPopular,
      is_best_seller: updated.isBestSeller,
      is_recommended: updated.isRecommended,
    };
    let { error: updateErr } = await supabase
      .from("products")
      .update({
        ...baseUpdatePayload,
        ...(updated.productNumber !== undefined
          ? { product_number: updated.productNumber }
          : {}),
      })
      .eq("id", id);

    if (updateErr && updateErr.message.includes("product_number")) {
      const retry = await supabase
        .from("products")
        .update(baseUpdatePayload)
        .eq("id", id);
      updateErr = retry.error;
    }

    if (updateErr) {
      throw new Error(`Failed to update product in PostgreSQL: ${updateErr.message}`);
    }

    if (patch.mealTimeIds !== undefined) {
      await supabase.from("product_meal_times").delete().eq("product_id", id);
      if (updated.mealTimeIds.length > 0) {
        const { error: mtErr } = await supabase.from("product_meal_times").insert(
          updated.mealTimeIds.map((mtId) => ({
            product_id: id,
            meal_time_id: mtId,
          })),
        );
        if (mtErr) {
          throw new Error(`Failed to update product meal times: ${mtErr.message}`);
        }
      }
    }
    invalidateDbCache();
    return updated;
  }

  db.foods[index] = updated;
  writeLocalDb(db);
  return updated;
}

export async function deleteFood(id: string): Promise<boolean> {
  const supabase = (await isSupabaseSchemaReady())
    ? getSupabaseServerClient()
    : null;
  if (supabase) {
    const { error, count } = await supabase
      .from("products")
      .delete({ count: "exact" })
      .eq("id", id);
    if (!error && (count ?? 1) > 0) {
      invalidateDbCache();
      return true;
    }
    return false;
  }

  const db = readLocalDb();
  const next = db.foods.filter((f) => f.id !== id);
  if (next.length === db.foods.length) return false;
  db.foods = next;
  writeLocalDb(db);
  return true;
}

export async function getSettings(): Promise<AdminSettings> {
  return (await readDb()).settings;
}

export async function updateSettings(
  patch: Partial<AdminSettings>,
): Promise<AdminSettings> {
  const db = await readDb({ bypassCache: true });
  const nextSettings: AdminSettings = {
    ...db.settings,
    ...patch,
  };

  const supabase = (await isSupabaseSchemaReady())
    ? getSupabaseServerClient()
    : null;
  if (supabase) {
    await supabase.from("restaurant_settings").upsert(
      {
        id: "default",
        restaurant_name: nextSettings.restaurantName,
        tagline: nextSettings.tagline,
        support_phone: nextSettings.supportPhone,
        support_email: nextSettings.supportEmail,
        about: nextSettings.about,
        delivery_time: nextSettings.deliveryTime,
        free_delivery_min_order: nextSettings.freeDeliveryMinOrder,
        delivery_fee: nextSettings.deliveryFee,
        tax_percent: nextSettings.taxPercent,
        accepting_orders: nextSettings.acceptingOrders,
        auto_confirm_orders: nextSettings.autoConfirmOrders,
        show_unavailable_items: nextSettings.showUnavailableItems,
      },
      { onConflict: "id" },
    );
    invalidateDbCache();
    return nextSettings;
  }

  db.settings = nextSettings;
  writeLocalDb(db);
  return nextSettings;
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

function parseOrderItems(
  itemsSummary: string,
): { name: string; quantity: number }[] {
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

export async function getSalesReportData(): Promise<SalesReportData> {
  const db = await readDb();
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
    .sort(
      (a, b) =>
        b.unitsSold - a.unitsSold || b.estimatedRevenue - a.estimatedRevenue,
    );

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

export async function listOrders(): Promise<AdminOrderSummary[]> {
  return (await readDb()).orders;
}

function generateNextNumericOrderId(existingIds: Set<string>): string {
  let maxId = 10000;
  for (const rawId of existingIds) {
    if (/^\d+$/.test(rawId)) {
      const parsed = Number(rawId);
      if (Number.isSafeInteger(parsed) && parsed > maxId) {
        maxId = parsed;
      }
    }
  }
  let candidate = maxId + 1;
  while (existingIds.has(String(candidate))) {
    candidate += 1;
  }
  return String(candidate);
}

export async function createOrder(input: {
  id?: string;
  customerName: string;
  customerPhone: string;
  itemsSummary: string;
  totalAmount: number;
  paymentMethod?: string;
  orderDate?: string;
  customerEmail?: string;
  deliveryAddress?: string;
}): Promise<AdminOrderSummary> {
  const db = await readDb({ bypassCache: true });
  const existingIds = new Set(db.orders.map((o) => o.id));
  const requestedId = input.id?.trim() ?? "";
  const isPureNumeric = /^\d+$/.test(requestedId);
  const resolvedId =
    isPureNumeric && !existingIds.has(requestedId)
      ? requestedId
      : generateNextNumericOrderId(existingIds);

  const initialStatus: OrderStatus = "placed";
  const nowIso = new Date().toISOString();
  const order: AdminOrderSummary = {
    id: resolvedId,
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone.trim(),
    itemsSummary: input.itemsSummary.trim(),
    totalAmount: Math.round(input.totalAmount * 100) / 100,
    status: initialStatus,
    paymentMethod: input.paymentMethod?.trim() || "Cash on Delivery",
    orderDate: normalizeOrderDateDisplay(input.orderDate, nowIso),
    createdAt: nowIso,
    ...(input.customerEmail?.trim()
      ? { customerEmail: input.customerEmail.trim() }
      : {}),
    ...(input.deliveryAddress?.trim()
      ? { deliveryAddress: input.deliveryAddress.trim() }
      : {}),
  };

  const supabase = (await isSupabaseSchemaReady())
    ? getSupabaseServerClient()
    : null;
  if (supabase) {
    let { error: orderErr } = await supabase.from("orders").insert({
      id: order.id,
      customer_name: order.customerName,
      customer_phone: order.customerPhone,
      items_summary: order.itemsSummary,
      total_amount: order.totalAmount,
      status: order.status,
      payment_method: order.paymentMethod,
      order_date: order.orderDate,
    });

    if (
      orderErr &&
      (orderErr.code === "23505" ||
        orderErr.message.toLowerCase().includes("duplicate key"))
    ) {
      const nextNumeric = /^\d+$/.test(order.id)
        ? Number(order.id) + 1
        : 10001;
      order.id = String(nextNumeric);
      const retry = await supabase.from("orders").insert({
        id: order.id,
        customer_name: order.customerName,
        customer_phone: order.customerPhone,
        items_summary: order.itemsSummary,
        total_amount: order.totalAmount,
        status: order.status,
        payment_method: order.paymentMethod,
        order_date: order.orderDate,
      });
      orderErr = retry.error;
    }

    if (orderErr) {
      throw new Error(`Failed to store order in PostgreSQL: ${orderErr.message}`);
    }
    invalidateDbCache();
    return order;
  }

  db.orders.unshift(order);
  writeLocalDb(db);
  return order;
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<AdminOrderSummary | null> {
  const db = await readDb({ bypassCache: true });
  const index = db.orders.findIndex((o) => o.id === id);
  if (index < 0) return null;
  const updated: AdminOrderSummary = {
    ...db.orders[index],
    status,
  };

  const supabase = (await isSupabaseSchemaReady())
    ? getSupabaseServerClient()
    : null;
  if (supabase) {
    const { error: updateErr } = await supabase
      .from("orders")
      .update({ status })
      .eq("id", id);
    if (updateErr) {
      throw new Error(
        `Failed to update order status in PostgreSQL: ${updateErr.message}`,
      );
    }
    invalidateDbCache();
    return updated;
  }

  db.orders[index] = updated;
  writeLocalDb(db);
  return updated;
}
