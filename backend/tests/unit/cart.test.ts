import { describe, expect, it } from "vitest";

import type { AdminCategory, AdminFoodItem } from "@/lib/admin-types";
import {
  FREE_DELIVERY_THRESHOLD,
  GST_RATE,
  STANDARD_DELIVERY_FEE,
  calculateAndValidateOrderPricing,
} from "@/lib/order-pricing";
import { orderItemInputSchema } from "@/lib/validation";

const categories: AdminCategory[] = [
  {
    id: "rice",
    name: "Rice",
    categoryNumber: 10,
    subtitle: "",
    imageUrl: "",
    mealTimeIds: ["lunch", "dinner"],
    mealTimes: ["Lunch", "Dinner"],
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "biryani",
    name: "Biryani",
    categoryNumber: 20,
    subtitle: "",
    imageUrl: "",
    mealTimeIds: ["lunch", "dinner"],
    mealTimes: ["Lunch", "Dinner"],
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
];

const foods: AdminFoodItem[] = [
  {
    id: "101",
    productNumber: "101",
    name: "Jeera Rice",
    description: "",
    price: 150,
    rating: 4.7,
    category_id: "rice",
    category: "Rice",
    food_type: "veg",
    isVeg: true,
    mealTimeIds: ["lunch", "dinner"],
    mealTimes: ["Lunch", "Dinner"],
    imageUrl: "",
    prepTime: "15 mins",
    isAvailable: true,
    isPopular: false,
    isBestSeller: false,
    isRecommended: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "201",
    productNumber: "201",
    name: "Chicken Biryani",
    description: "",
    price: 300,
    rating: 4.9,
    category_id: "biryani",
    category: "Biryani",
    food_type: "non-veg",
    isVeg: false,
    mealTimeIds: ["lunch", "dinner"],
    mealTimes: ["Lunch", "Dinner"],
    imageUrl: "",
    prepTime: "25 mins",
    isAvailable: true,
    isPopular: true,
    isBestSeller: true,
    isRecommended: true,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
];

describe("Cart — Item addition, removal, quantity updates & validation", () => {
  it("adds products to cart and computes subtotal, delivery fee, tax, and total", () => {
    const cartItems = [{ foodId: "101", quantity: 1 }];
    const result = calculateAndValidateOrderPricing({
      items: cartItems,
      foods,
      categories,
    });

    expect(result.ok).toBe(true);
    expect(result.subtotal).toBe(150);
    expect(result.deliveryCharge).toBe(STANDARD_DELIVERY_FEE);
    expect(result.tax).toBe(Math.round(150 * GST_RATE * 100) / 100);
    expect(result.totalAmount).toBe(187.5);
  });

  it("removes a product from cart and rejects an empty cart", () => {
    const initialCart = [
      { foodId: "101", quantity: 1 },
      { foodId: "201", quantity: 1 },
    ];
    const afterRemoveOne = initialCart.filter((item) => item.foodId !== "201");

    const singleItemTotal = calculateAndValidateOrderPricing({
      items: afterRemoveOne,
      foods,
      categories,
    });
    expect(singleItemTotal.ok).toBe(true);
    expect(singleItemTotal.validatedItems).toHaveLength(1);
    expect(singleItemTotal.subtotal).toBe(150);

    const emptyCartResult = calculateAndValidateOrderPricing({
      items: [],
      foods,
      categories,
    });
    expect(emptyCartResult.ok).toBe(false);
    expect(emptyCartResult.status).toBe(400);
  });

  it("updates product quantity and unlocks free delivery + ₹200+ coupon discount", () => {
    const updatedCart = [{ foodId: "101", quantity: 2 }];
    const result = calculateAndValidateOrderPricing({
      items: updatedCart,
      couponCode: "SAVE20",
      foods,
      categories,
    });

    // 2 * 150 = 300 >= FREE_DELIVERY_THRESHOLD (299) -> deliveryCharge = 0
    // Tax = 300 * 5% = 15, SAVE20 = 20% of 300 = 60 -> Total = 255
    expect(result.ok).toBe(true);
    expect(result.subtotal).toBe(300);
    expect(result.subtotal).toBeGreaterThanOrEqual(FREE_DELIVERY_THRESHOLD);
    expect(result.deliveryCharge).toBe(0);
    expect(result.tax).toBe(15);
    expect(result.discount).toBe(60);
    expect(result.totalAmount).toBe(255);
  });

  it("rejects zero, negative, fractional, and excessive quantities", () => {
    for (const badSchemaQty of [0, -1, -10, 1.5]) {
      expect(
        orderItemInputSchema.safeParse({ foodId: "101", quantity: badSchemaQty })
          .success,
      ).toBe(false);
    }

    for (const invalidQty of [0, -1, -10, 1.5, 51]) {
      const pricing = calculateAndValidateOrderPricing({
        items: [{ foodId: "101", quantity: invalidQty }],
        foods,
        categories,
      });
      expect(pricing.ok).toBe(false);
      expect(pricing.status).toBe(400);
    }
  });
});
