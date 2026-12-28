import { describe, expect, it } from "vitest";

import {
  FREE_DELIVERY_THRESHOLD,
  GST_RATE,
  STANDARD_DELIVERY_FEE,
  calculateAndValidateOrderPricing,
} from "@/lib/order-pricing";
import type { AdminCategory, AdminCoupon, AdminFoodItem } from "@/lib/admin-types";

const categories: AdminCategory[] = [
  {
    id: "biryani",
    name: "Biryani",
    subtitle: "Dum biryani",
    imageUrl: "https://example.com/biryani.jpg",
    mealTimeIds: ["lunch", "dinner"],
    mealTimes: ["Lunch", "Dinner"],
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "snacks",
    name: "Snacks",
    subtitle: "Quick bites",
    imageUrl: "https://example.com/snacks.jpg",
    mealTimeIds: ["evening_snacks"],
    mealTimes: ["Evening Snacks"],
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "closed_cat",
    name: "Seasonal",
    subtitle: "Inactive category",
    imageUrl: "https://example.com/seasonal.jpg",
    mealTimeIds: ["dinner"],
    mealTimes: ["Dinner"],
    isActive: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
];

const foods: AdminFoodItem[] = [
  {
    id: "f1",
    name: "Chicken Biryani",
    description: "Dum cooked biryani",
    price: 300,
    rating: 4.9,
    category_id: "biryani",
    category: "Biryani",
    food_type: "non-veg",
    isVeg: false,
    mealTimeIds: ["lunch", "dinner"],
    mealTimes: ["Lunch", "Dinner"],
    imageUrl: "https://example.com/cb.jpg",
    prepTime: "25 mins",
    isAvailable: true,
    isPopular: true,
    isBestSeller: true,
    isRecommended: true,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "f2",
    name: "Samosa Plate",
    description: "Crispy samosas",
    price: 100,
    rating: 4.5,
    category_id: "snacks",
    category: "Snacks",
    food_type: "veg",
    isVeg: true,
    mealTimeIds: ["evening_snacks"],
    mealTimes: ["Evening Snacks"],
    imageUrl: "https://example.com/samosa.jpg",
    prepTime: "15 mins",
    isAvailable: true,
    isPopular: false,
    isBestSeller: false,
    isRecommended: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "f3",
    name: "Sold Out Dish",
    description: "Unavailable item",
    price: 200,
    rating: 4.2,
    category_id: "biryani",
    category: "Biryani",
    food_type: "veg",
    isVeg: true,
    mealTimeIds: ["lunch"],
    mealTimes: ["Lunch"],
    imageUrl: "https://example.com/soldout.jpg",
    prepTime: "20 mins",
    isAvailable: false,
    isPopular: false,
    isBestSeller: false,
    isRecommended: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "f4",
    name: "Seasonal Special",
    description: "In inactive category",
    price: 250,
    rating: 4.7,
    category_id: "closed_cat",
    category: "Seasonal",
    food_type: "veg",
    isVeg: true,
    mealTimeIds: ["dinner"],
    mealTimes: ["Dinner"],
    imageUrl: "https://example.com/special.jpg",
    prepTime: "20 mins",
    isAvailable: true,
    isPopular: false,
    isBestSeller: false,
    isRecommended: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
];

describe("calculateAndValidateOrderPricing", () => {
  it("charges standard delivery fee and 5% GST below free-delivery threshold", () => {
    const result = calculateAndValidateOrderPricing({
      items: [{ foodId: "f2", quantity: 2, price: 100 }],
      foods,
      categories,
    });

    const expectedSubtotal = 200;
    const expectedTax = Math.round(expectedSubtotal * GST_RATE * 100) / 100;
    const expectedTotal = expectedSubtotal + STANDARD_DELIVERY_FEE + expectedTax;

    expect(expectedSubtotal).toBeLessThan(FREE_DELIVERY_THRESHOLD);
    expect(result.ok).toBe(true);
    expect(result.status).toBe(200);
    expect(result.subtotal).toBe(expectedSubtotal);
    expect(result.deliveryCharge).toBe(STANDARD_DELIVERY_FEE);
    expect(result.tax).toBe(expectedTax);
    expect(result.discount).toBe(0);
    expect(result.totalAmount).toBe(expectedTotal);
    expect(result.itemsSummary).toBe("Samosa Plate × 2");
  });

  it("waives delivery fee at or above the free-delivery threshold", () => {
    const result = calculateAndValidateOrderPricing({
      items: [{ foodId: "f1", quantity: 1, price: 300 }],
      foods,
      categories,
    });

    expect(result.ok).toBe(true);
    expect(result.subtotal).toBe(300);
    expect(result.deliveryCharge).toBe(0);
    expect(result.tax).toBe(15);
    expect(result.totalAmount).toBe(315);
  });

  it("adds portion and add-on extras on the server", () => {
    const result = calculateAndValidateOrderPricing({
      items: [
        {
          foodId: "f1",
          quantity: 1,
          selectedPortion: "Large Bowl",
          selectedAddOns: ["Extra Mint Chutney", "Extra Cheese / Butter"],
          unitPrice: 415,
        },
      ],
      foods,
      categories,
    });

    expect(result.ok).toBe(true);
    expect(result.validatedItems[0].portionExtraPrice).toBe(60);
    expect(result.validatedItems[0].addOnsExtraPrice).toBe(55);
    expect(result.validatedItems[0].unitPrice).toBe(415);
    expect(result.subtotal).toBe(415);
    expect(result.tax).toBe(20.75);
    expect(result.totalAmount).toBe(435.75);
  });

  it("applies coupon FIRST20 with min-order check and max discount cap", () => {
    const belowMin = calculateAndValidateOrderPricing({
      items: [{ foodId: "f2", quantity: 2 }],
      couponCode: "FIRST20",
      foods,
      categories,
    });
    expect(belowMin.ok).toBe(true);
    expect(belowMin.discount).toBe(0);

    const eligible = calculateAndValidateOrderPricing({
      items: [{ foodId: "f1", quantity: 1 }],
      couponCode: "first20",
      foods,
      categories,
    });
    expect(eligible.ok).toBe(true);
    expect(eligible.discount).toBe(60);
    expect(eligible.totalAmount).toBe(255);

    const capped = calculateAndValidateOrderPricing({
      items: [{ foodId: "f1", quantity: 3 }],
      couponCode: "FIRST20",
      foods,
      categories,
    });
    expect(capped.ok).toBe(true);
    expect(capped.discount).toBe(120);
  });

  it("applies custom settings coupon only when spend meets minimum ₹200", () => {
    const customCoupons: AdminCoupon[] = [
      {
        id: "coupon_test",
        code: "SPEND200",
        title: "Flat ₹50 OFF",
        description: "Spend 200+",
        discountType: "flat",
        discountPercent: 100,
        maxDiscount: 50,
        minOrder: 200,
        badgeText: "SAVE",
        isActive: true,
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
      },
    ];

    const underThreshold = calculateAndValidateOrderPricing({
      items: [{ foodId: "f2", quantity: 1 }],
      couponCode: "SPEND200",
      foods,
      categories,
      coupons: customCoupons,
    });
    expect(underThreshold.ok).toBe(true);
    expect(underThreshold.discount).toBe(0);

    const eligible = calculateAndValidateOrderPricing({
      items: [{ foodId: "f1", quantity: 1 }],
      couponCode: "SPEND200",
      foods,
      categories,
      coupons: customCoupons,
    });
    expect(eligible.ok).toBe(true);
    expect(eligible.discount).toBe(50);
    expect(eligible.totalAmount).toBe(265);
  });

  it("rejects tampered item price with 409 priceMismatch", () => {
    const result = calculateAndValidateOrderPricing({
      items: [{ foodId: "f1", quantity: 1, price: 1 }],
      foods,
      categories,
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(409);
    expect(result.priceMismatch).toBe(true);
    expect(result.totalAmount).toBe(315);
  });

  it("rejects tampered clientTotalAmount with 409 priceMismatch", () => {
    const result = calculateAndValidateOrderPricing({
      items: [{ foodId: "f1", quantity: 1, price: 300 }],
      clientTotalAmount: 100,
      foods,
      categories,
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(409);
    expect(result.priceMismatch).toBe(true);
    expect(result.totalAmount).toBe(315);
  });

  it("rejects unavailable products and products in inactive categories", () => {
    const unavailable = calculateAndValidateOrderPricing({
      items: [{ foodId: "f3", quantity: 1 }],
      foods,
      categories,
    });
    expect(unavailable.ok).toBe(false);
    expect(unavailable.status).toBe(409);

    const inactiveCat = calculateAndValidateOrderPricing({
      items: [{ foodId: "f4", quantity: 1 }],
      foods,
      categories,
    });
    expect(inactiveCat.ok).toBe(false);
    expect(inactiveCat.status).toBe(409);
  });

  it("rejects empty orders, unknown items, invalid quantities, and unknown extras", () => {
    expect(
      calculateAndValidateOrderPricing({ items: [], foods, categories }).status,
    ).toBe(400);

    expect(
      calculateAndValidateOrderPricing({
        items: [{ foodId: "does_not_exist", quantity: 1 }],
        foods,
        categories,
      }).status,
    ).toBe(400);

    for (const qty of [0, -1, 51, 1.5]) {
      expect(
        calculateAndValidateOrderPricing({
          items: [{ foodId: "f1", quantity: qty }],
          foods,
          categories,
        }).status,
      ).toBe(400);
    }

    expect(
      calculateAndValidateOrderPricing({
        items: [{ foodId: "f1", quantity: 1, selectedPortion: "Mega" }],
        foods,
        categories,
      }).status,
    ).toBe(400);

    expect(
      calculateAndValidateOrderPricing({
        items: [{ foodId: "f1", quantity: 1, selectedAddOns: ["Gold Leaf"] }],
        foods,
        categories,
      }).status,
    ).toBe(400);
  });
});
