import fs from "node:fs";
import path from "node:path";

import type {
  AdminCategory,
  AdminDatabase,
  AdminFoodItem,
  AdminSettings,
} from "./admin-types";

const INITIAL_DATABASE: AdminDatabase = {
  categories: [
    {
      id: "biryani",
      name: "Biryani",
      subtitle: "Hyderabadi & Lucknowi dum",
      imageUrl:
        "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=400&q=80",
      isActive: true,
      createdAt: "2026-12-01T10:00:00.000Z",
    },
    {
      id: "chicken_fried_rice",
      name: "Chicken Fried Rice",
      subtitle: "Wok-tossed & Schezwan rice",
      imageUrl:
        "https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=400&q=80",
      isActive: true,
      createdAt: "2026-12-01T10:05:00.000Z",
    },
    {
      id: "south_indian",
      name: "South Indian",
      subtitle: "Dosa, Idli Vada & Chettinad",
      imageUrl:
        "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=400&q=80",
      isActive: true,
      createdAt: "2026-12-01T10:10:00.000Z",
    },
    {
      id: "north_indian",
      name: "North Indian",
      subtitle: "Butter Chicken, Paneer & Naan",
      imageUrl:
        "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=400&q=80",
      isActive: true,
      createdAt: "2026-12-01T10:15:00.000Z",
    },
    {
      id: "snacks",
      name: "Snacks",
      subtitle: "Samosas, fries & quick bites",
      imageUrl:
        "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&q=80",
      isActive: true,
      createdAt: "2026-12-01T10:20:00.000Z",
    },
    {
      id: "beverages",
      name: "Beverages",
      subtitle: "Fresh lassi, cold brew & coolers",
      imageUrl:
        "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=400&q=80",
      isActive: true,
      createdAt: "2026-12-01T10:25:00.000Z",
    },
    {
      id: "desserts",
      name: "Desserts",
      subtitle: "Molten cakes & sweet classics",
      imageUrl:
        "https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=400&q=80",
      isActive: true,
      createdAt: "2026-12-01T10:30:00.000Z",
    },
  ],
  foods: [
    {
      id: "f1",
      name: "Hyderabadi Dum Biryani",
      description:
        "Long-grain saffron basmati rice slow-cooked on dum with spiced chicken, caramelized onions, and cooling mint raita.",
      price: 329,
      originalPrice: 379,
      rating: 4.9,
      category: "Biryani",
      isVeg: false,
      imageUrl:
        "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80",
      prepTime: "25 mins",
      badge: "Bestseller",
      isAvailable: true,
      isPopular: true,
      isBestSeller: true,
      isRecommended: false,
      createdAt: "2026-12-02T09:00:00.000Z",
    },
    {
      id: "f13",
      name: "Classic Chicken Fried Rice",
      description:
        "Fragrant basmati rice wok-tossed on high flame with tender chicken strips, spring onions, egg, and soy-pepper glaze.",
      price: 229,
      originalPrice: 259,
      rating: 4.8,
      category: "Chicken Fried Rice",
      isVeg: false,
      imageUrl:
        "https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80",
      prepTime: "15 mins",
      badge: "Wok Hit",
      isAvailable: true,
      isPopular: true,
      isBestSeller: false,
      isRecommended: false,
      createdAt: "2026-12-03T11:30:00.000Z",
    },
    {
      id: "f3",
      name: "Crispy Ghee Masala Dosa",
      description:
        "Golden fermented rice-lentil crepe roasted with pure ghee, stuffed with spiced potato masala, coconut chutney, and sambar.",
      price: 149,
      rating: 4.7,
      category: "South Indian",
      isVeg: true,
      imageUrl:
        "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=800&q=80",
      prepTime: "15 mins",
      badge: "Morning Hit",
      isAvailable: true,
      isPopular: true,
      isBestSeller: true,
      isRecommended: false,
      createdAt: "2026-12-04T08:00:00.000Z",
    },
    {
      id: "f4",
      name: "Butter Chicken & Garlic Naan",
      description:
        "Smoky tandoori chicken simmered in velvety tomato-butter fenugreek gravy, paired with two blistered garlic naans.",
      price: 349,
      originalPrice: 399,
      rating: 4.9,
      category: "North Indian",
      isVeg: false,
      imageUrl:
        "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80",
      prepTime: "25 mins",
      badge: "Must Try",
      isAvailable: true,
      isPopular: false,
      isBestSeller: true,
      isRecommended: true,
      createdAt: "2026-12-05T13:15:00.000Z",
    },
    {
      id: "f2",
      name: "Paneer Tikka Makhani Bowl",
      description:
        "Char-grilled cottage cheese cubes glazed in creamy tomato makhani gravy, served over fragrant jeera rice with kachumber.",
      price: 269,
      originalPrice: 310,
      rating: 4.8,
      category: "North Indian",
      isVeg: true,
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
      id: "f15",
      name: "Idli Sambar & Medu Vada",
      description:
        "Steamed fluffy rice cakes paired with crispy golden medu vada, hot drumstick sambar, and three signature chutneys.",
      price: 119,
      rating: 4.8,
      category: "South Indian",
      isVeg: true,
      imageUrl:
        "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80",
      prepTime: "12 mins",
      isAvailable: true,
      isPopular: false,
      isBestSeller: false,
      isRecommended: false,
      createdAt: "2026-12-07T09:45:00.000Z",
    },
    {
      id: "f8",
      name: "Punjabi Samosa Platter",
      description:
        "Crisp flaky pastry pockets stuffed with spiced potatoes and green peas, served with sweet tamarind and mint chutneys.",
      price: 119,
      rating: 4.8,
      category: "Snacks",
      isVeg: true,
      imageUrl:
        "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80",
      prepTime: "12 mins",
      isAvailable: true,
      isPopular: true,
      isBestSeller: false,
      isRecommended: false,
      createdAt: "2026-12-08T16:00:00.000Z",
    },
    {
      id: "f9",
      name: "Signature Mango Lassi",
      description:
        "Rich Alphonso mango blended with chilled creamy yogurt, roasted pistachios, and aromatic green cardamom.",
      price: 129,
      rating: 4.9,
      category: "Beverages",
      isVeg: true,
      imageUrl:
        "https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=800&q=80",
      prepTime: "8 mins",
      isAvailable: true,
      isPopular: false,
      isBestSeller: true,
      isRecommended: true,
      createdAt: "2026-12-09T14:20:00.000Z",
    },
    {
      id: "f11",
      name: "Belgian Choco Lava Cake",
      description:
        "Warm dark cocoa sponge revealing a molten Belgian chocolate ganache core, served with vanilla bean drizzle.",
      price: 179,
      originalPrice: 209,
      rating: 4.9,
      category: "Desserts",
      isVeg: true,
      imageUrl:
        "https://images.unsplash.com/photo-1624353365286-3f8d62daad51?auto=format&fit=crop&w=800&q=80",
      prepTime: "12 mins",
      badge: "Sweet Pick",
      isAvailable: true,
      isPopular: false,
      isBestSeller: true,
      isRecommended: true,
      createdAt: "2026-12-10T18:10:00.000Z",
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

function readDb(): AdminDatabase {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(INITIAL_DATABASE, null, 2));
      return structuredClone(INITIAL_DATABASE);
    }
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<AdminDatabase>;
    return {
      categories: Array.isArray(parsed.categories)
        ? parsed.categories
        : structuredClone(INITIAL_DATABASE.categories),
      foods: Array.isArray(parsed.foods)
        ? parsed.foods
        : structuredClone(INITIAL_DATABASE.foods),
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
      (f) => f.category.toLowerCase() === cat.name.toLowerCase(),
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
  input: Omit<AdminCategory, "id" | "createdAt">,
): AdminCategory {
  const db = readDb();
  const slug = input.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  const category: AdminCategory = {
    id: `${slug || "cat"}_${Date.now()}`,
    name: input.name.trim(),
    subtitle: input.subtitle.trim(),
    imageUrl: input.imageUrl.trim(),
    isActive: input.isActive,
    createdAt: new Date().toISOString(),
  };
  db.categories.push(category);
  writeDb(db);
  return category;
}

export function updateCategory(
  id: string,
  patch: Partial<Omit<AdminCategory, "id" | "createdAt">>,
): AdminCategory | null {
  const db = readDb();
  const index = db.categories.findIndex((c) => c.id === id);
  if (index < 0) return null;
  const existing = db.categories[index];
  const updated: AdminCategory = {
    ...existing,
    ...patch,
    name: patch.name !== undefined ? patch.name.trim() : existing.name,
    subtitle:
      patch.subtitle !== undefined ? patch.subtitle.trim() : existing.subtitle,
    imageUrl:
      patch.imageUrl !== undefined ? patch.imageUrl.trim() : existing.imageUrl,
  };
  db.categories[index] = updated;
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

export function listFoods(): AdminFoodItem[] {
  const db = readDb();
  return [...db.foods].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function createFood(
  input: Omit<AdminFoodItem, "id" | "createdAt" | "rating">,
): AdminFoodItem {
  const db = readDb();
  const food: AdminFoodItem = {
    ...input,
    id: `f_${Date.now()}`,
    name: input.name.trim(),
    description: input.description.trim(),
    category: input.category.trim(),
    imageUrl: input.imageUrl.trim(),
    prepTime: input.prepTime.trim() || "20 mins",
    badge: input.badge?.trim() ? input.badge.trim() : undefined,
    rating: 4.8,
    createdAt: new Date().toISOString(),
  };
  db.foods.unshift(food);
  writeDb(db);
  return food;
}

export function updateFood(
  id: string,
  patch: Partial<Omit<AdminFoodItem, "id" | "createdAt">>,
): AdminFoodItem | null {
  const db = readDb();
  const index = db.foods.findIndex((f) => f.id === id);
  if (index < 0) return null;
  const updated: AdminFoodItem = {
    ...db.foods[index],
    ...patch,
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
