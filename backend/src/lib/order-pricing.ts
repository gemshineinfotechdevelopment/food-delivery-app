import type { AdminCategory, AdminCoupon, AdminFoodItem } from "./admin-types";
import { DEFAULT_COUPONS } from "./coupon-store";

export const FREE_DELIVERY_THRESHOLD = 299;
export const STANDARD_DELIVERY_FEE = 30;
export const GST_RATE = 0.05;

interface ServerCouponRule {
  code: string;
  discountPercent: number;
  maxDiscount: number;
  minOrder: number;
}

const SERVER_COUPONS: Record<string, ServerCouponRule> = {
  FIRST20: { code: "FIRST20", discountPercent: 20, maxDiscount: 120, minOrder: 249 },
  FEAST150: { code: "FEAST150", discountPercent: 100, maxDiscount: 150, minOrder: 599 },
  SWEET15: { code: "SWEET15", discountPercent: 15, maxDiscount: 90, minOrder: 199 },
};

const PORTION_EXTRA_PRICES: Record<string, number> = {
  regular: 0,
  "large bowl": 60,
  "300 ml": 0,
  "500 ml": 50,
  large: 45,
  single: 0,
  "pack of 2": 150,
  "2 pieces": 0,
  "4 pieces": 80,
};

const ADDON_EXTRA_PRICES: Record<string, number> = {
  "extra mint chutney": 20,
  "extra cheese / butter": 35,
  "extra pistachio crunch": 25,
  "extra espresso shot": 40,
  "vanilla ice cream scoop": 45,
  "warm rabri topping": 40,
};

export interface OrderPricingItemInput {
  foodId?: unknown;
  id?: unknown;
  name?: unknown;
  quantity?: unknown;
  price?: unknown;
  unitPrice?: unknown;
  selectedPortion?: unknown;
  selectedAddOns?: unknown;
}

export interface ValidatedOrderLine {
  foodId: string;
  name: string;
  quantity: number;
  basePrice: number;
  portionExtraPrice: number;
  addOnsExtraPrice: number;
  unitPrice: number;
  lineTotal: number;
}

export interface ServerOrderPricingResult {
  ok: boolean;
  status: number;
  error?: string;
  priceMismatch?: boolean;
  subtotal: number;
  deliveryCharge: number;
  tax: number;
  discount: number;
  totalAmount: number;
  validatedItems: ValidatedOrderLine[];
  itemsSummary: string;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function calculateServerCouponDiscount(
  subtotal: number,
  couponCode?: string | null,
  coupons?: AdminCoupon[],
): number {
  const normalized = (couponCode ?? "").trim().toUpperCase();
  if (!normalized) return 0;

  const catalog = coupons && coupons.length > 0 ? coupons : DEFAULT_COUPONS;
  const activeRule = catalog.find(
    (c) => c.isActive && c.code.trim().toUpperCase() === normalized,
  );
  if (activeRule) {
    if (subtotal < activeRule.minOrder) return 0;
    const raw =
      activeRule.discountType === "flat" || activeRule.discountPercent >= 100
        ? activeRule.maxDiscount
        : subtotal * (activeRule.discountPercent / 100);
    return roundMoney(Math.min(raw, activeRule.maxDiscount));
  }

  // Fallback to legacy static rules only when no custom catalog was passed
  if (coupons) return 0;
  const rule = SERVER_COUPONS[normalized];
  if (!rule || subtotal < rule.minOrder) return 0;
  const raw =
    rule.discountPercent >= 100
      ? rule.maxDiscount
      : subtotal * (rule.discountPercent / 100);
  return roundMoney(Math.min(raw, rule.maxDiscount));
}

/**
 * Fetches authoritative product prices directly from the backend database list
 * (PostgreSQL `products` table), recomputes all line items, fees, taxes, and
 * coupons on the server, and rejects any client price tampering or stale totals.
 */
export function calculateAndValidateOrderPricing(input: {
  items: unknown;
  couponCode?: string;
  clientTotalAmount?: number;
  foods: AdminFoodItem[];
  categories: AdminCategory[];
  coupons?: AdminCoupon[];
}): ServerOrderPricingResult {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return {
      ok: false,
      status: 400,
      error: "Order must include at least one valid product item.",
      subtotal: 0,
      deliveryCharge: 0,
      tax: 0,
      discount: 0,
      totalAmount: 0,
      validatedItems: [],
      itemsSummary: "",
    };
  }

  const activeCategoryIds = new Set(
    input.categories.filter((c) => c.isActive).map((c) => c.id),
  );
  const foodsById = new Map<string, AdminFoodItem>();
  const foodsByName = new Map<string, AdminFoodItem>();
  for (const food of input.foods) {
    foodsById.set(food.id, food);
    if (food.productNumber) {
      foodsById.set(food.productNumber, food);
    }
    foodsByName.set(food.name.trim().toLowerCase(), food);
  }

  const validatedItems: ValidatedOrderLine[] = [];
  let hasPriceMismatch = false;
  const mismatchedNames: string[] = [];

  for (const raw of input.items) {
    if (!raw || typeof raw !== "object") {
      return {
        ok: false,
        status: 400,
        error: "Invalid order item format.",
        subtotal: 0,
        deliveryCharge: 0,
        tax: 0,
        discount: 0,
        totalAmount: 0,
        validatedItems: [],
        itemsSummary: "",
      };
    }

    const item = raw as OrderPricingItemInput;
    const rawId =
      typeof item.foodId === "string"
        ? item.foodId.trim()
        : typeof item.id === "string"
          ? item.id.trim()
          : "";
    const rawName = typeof item.name === "string" ? item.name.trim() : "";

    const matchedFood =
      (rawId ? foodsById.get(rawId) : undefined) ??
      (rawName ? foodsByName.get(rawName.toLowerCase()) : undefined);

    if (!matchedFood) {
      return {
        ok: false,
        status: 400,
        error: `Product "${rawName || rawId || "unknown"}" was not found in the menu.`,
        subtotal: 0,
        deliveryCharge: 0,
        tax: 0,
        discount: 0,
        totalAmount: 0,
        validatedItems: [],
        itemsSummary: "",
      };
    }

    if (!matchedFood.isAvailable || !activeCategoryIds.has(matchedFood.category_id)) {
      return {
        ok: false,
        status: 409,
        error: `${matchedFood.name} is currently unavailable.`,
        subtotal: 0,
        deliveryCharge: 0,
        tax: 0,
        discount: 0,
        totalAmount: 0,
        validatedItems: [],
        itemsSummary: "",
      };
    }

    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      return {
        ok: false,
        status: 400,
        error: `Invalid quantity for "${matchedFood.name}".`,
        subtotal: 0,
        deliveryCharge: 0,
        tax: 0,
        discount: 0,
        totalAmount: 0,
        validatedItems: [],
        itemsSummary: "",
      };
    }

    const portionLabel =
      typeof item.selectedPortion === "string" && item.selectedPortion.trim()
        ? item.selectedPortion.trim().toLowerCase()
        : "regular";
    if (!(portionLabel in PORTION_EXTRA_PRICES)) {
      return {
        ok: false,
        status: 400,
        error: `Unsupported portion option "${item.selectedPortion}" for "${matchedFood.name}".`,
        subtotal: 0,
        deliveryCharge: 0,
        tax: 0,
        discount: 0,
        totalAmount: 0,
        validatedItems: [],
        itemsSummary: "",
      };
    }
    const portionExtraPrice = PORTION_EXTRA_PRICES[portionLabel];

    let addOnsExtraPrice = 0;
    if (Array.isArray(item.selectedAddOns)) {
      for (const rawAddOn of item.selectedAddOns) {
        const key = String(rawAddOn ?? "").trim().toLowerCase();
        if (!key) continue;
        if (!(key in ADDON_EXTRA_PRICES)) {
          return {
            ok: false,
            status: 400,
            error: `Unsupported add-on "${rawAddOn}" for "${matchedFood.name}".`,
            subtotal: 0,
            deliveryCharge: 0,
            tax: 0,
            discount: 0,
            totalAmount: 0,
            validatedItems: [],
            itemsSummary: "",
          };
        }
        addOnsExtraPrice += ADDON_EXTRA_PRICES[key];
      }
    }

    const dbBasePrice = roundMoney(matchedFood.price);
    const serverUnitPrice = roundMoney(
      dbBasePrice + portionExtraPrice + addOnsExtraPrice,
    );
    const serverLineTotal = roundMoney(serverUnitPrice * quantity);

    // Detect if client altered the base price or unit price
    const rawClientPrice =
      item.price !== undefined
        ? Number(item.price)
        : item.unitPrice !== undefined
          ? Number(item.unitPrice)
          : undefined;
    if (rawClientPrice !== undefined) {
      const validBaseMatch = Math.abs(rawClientPrice - dbBasePrice) <= 0.01;
      const validUnitMatch = Math.abs(rawClientPrice - serverUnitPrice) <= 0.01;
      if (!Number.isFinite(rawClientPrice) || (!validBaseMatch && !validUnitMatch)) {
        hasPriceMismatch = true;
        mismatchedNames.push(`${matchedFood.name} (₹${dbBasePrice})`);
      }
    }

    validatedItems.push({
      foodId: matchedFood.id,
      name: matchedFood.name,
      quantity,
      basePrice: dbBasePrice,
      portionExtraPrice,
      addOnsExtraPrice,
      unitPrice: serverUnitPrice,
      lineTotal: serverLineTotal,
    });
  }

  const subtotal = roundMoney(
    validatedItems.reduce((sum, line) => sum + line.lineTotal, 0),
  );
  const deliveryCharge =
    subtotal <= 0 || subtotal >= FREE_DELIVERY_THRESHOLD
      ? 0
      : STANDARD_DELIVERY_FEE;
  const tax = roundMoney(subtotal * GST_RATE);
  const discount = calculateServerCouponDiscount(
    subtotal,
    input.couponCode,
    input.coupons,
  );
  const serverTotal = Math.max(
    0,
    roundMoney(subtotal + deliveryCharge + tax - discount),
  );

  const itemsSummary = validatedItems
    .map((line) => `${line.name} × ${line.quantity}`)
    .join(", ");

  if (
    hasPriceMismatch ||
    (input.clientTotalAmount !== undefined &&
      (!Number.isFinite(input.clientTotalAmount) ||
        Math.abs(input.clientTotalAmount - serverTotal) > 0.5))
  ) {
    const detail =
      mismatchedNames.length > 0
        ? `Updated price(s): ${mismatchedNames.join(", ")}. `
        : "";
    return {
      ok: false,
      status: 409,
      priceMismatch: true,
      error: `${detail}Order price mismatch detected. Actual PostgreSQL total is ₹${serverTotal.toFixed(2)}.`,
      subtotal,
      deliveryCharge,
      tax,
      discount,
      totalAmount: serverTotal,
      validatedItems,
      itemsSummary,
    };
  }

  return {
    ok: true,
    status: 200,
    subtotal,
    deliveryCharge,
    tax,
    discount,
    totalAmount: serverTotal,
    validatedItems,
    itemsSummary,
  };
}
