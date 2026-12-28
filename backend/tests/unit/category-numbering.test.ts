import { describe, expect, it } from "vitest";

import type { AdminCategory, AdminFoodItem } from "@/lib/admin-types";
import {
  assignCategoryProductNumbers,
  compareProductsByNumber,
  ensureUniqueCategoryNumbers,
  generateNextProductId,
  suggestNextCategoryNumber,
} from "@/lib/category-numbering";

function makeCategory(
  id: string,
  name: string,
  categoryNumber?: number,
): AdminCategory {
  return {
    id,
    name,
    ...(categoryNumber !== undefined ? { categoryNumber } : {}),
    subtitle: "",
    imageUrl: "",
    mealTimeIds: ["lunch"],
    mealTimes: ["Lunch"],
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
  };
}

describe("category numbering and sequential product IDs", () => {
  it("assigns unique category numbers with Rice=10, Biryani=20, Snacks=30", () => {
    const input = [
      makeCategory("rice", "Rice"),
      makeCategory("biryani", "Biryani"),
      makeCategory("snacks", "Snacks"),
      makeCategory("custom_cat", "Rolls"),
    ];

    const numbered = ensureUniqueCategoryNumbers(input);
    expect(numbered.map((c) => c.categoryNumber)).toEqual([10, 20, 30, 40]);
    expect(suggestNextCategoryNumber(numbered)).toBe(50);

    // Continues forward (max + 10) even when an earlier number like 20 is absent
    expect(
      suggestNextCategoryNumber([
        makeCategory("rice", "Rice", 10),
        makeCategory("snacks", "Snacks", 30),
      ]),
    ).toBe(40);
  });

  it("generates category-prefixed sequential product IDs (10 -> 101, 102, 103 and 20 -> 201, 202, 203)", () => {
    const foods: Array<{ id: string; category_id: string }> = [];

    const rice1 = generateNextProductId(10, foods, "rice");
    expect(rice1).toBe("101");
    foods.push({ id: rice1, category_id: "rice" });

    const rice2 = generateNextProductId(10, foods, "rice");
    expect(rice2).toBe("102");
    foods.push({ id: rice2, category_id: "rice" });

    const rice3 = generateNextProductId(10, foods, "rice");
    expect(rice3).toBe("103");
    foods.push({ id: rice3, category_id: "rice" });

    const biryani1 = generateNextProductId(20, foods, "biryani");
    expect(biryani1).toBe("201");
    foods.push({ id: biryani1, category_id: "biryani" });

    const biryani2 = generateNextProductId(20, foods, "biryani");
    expect(biryani2).toBe("202");
    foods.push({ id: biryani2, category_id: "biryani" });

    const biryani3 = generateNextProductId(20, foods, "biryani");
    expect(biryani3).toBe("203");
  });

  it("continues 10 -> 101..109, 110, 111 (not 1010) and 20 -> 201..209, 210, 211", () => {
    const foods: Array<{ id: string; category_id: string }> = [];
    for (let i = 1; i <= 11; i += 1) {
      const next = generateNextProductId(10, foods, "rice");
      expect(next).toBe(String(100 + i));
      foods.push({ id: next, category_id: "rice" });
    }
    expect(foods.slice(8).map((f) => f.id)).toEqual(["109", "110", "111"]);

    const biryaniFoods: Array<{ id: string; category_id: string }> = [];
    for (let i = 1; i <= 11; i += 1) {
      const next = generateNextProductId(20, biryaniFoods, "biryani");
      expect(next).toBe(String(200 + i));
      biryaniFoods.push({ id: next, category_id: "biryani" });
    }
    expect(biryaniFoods.slice(8).map((f) => f.id)).toEqual([
      "209",
      "210",
      "211",
    ]);
  });

  it("never collides when products are deleted or share a leading digit", () => {
    const foods = [
      { id: "101", category_id: "rice" },
      { id: "103", category_id: "rice" },
      { id: "11", category_id: "cat_1" },
    ];

    expect(generateNextProductId(10, foods, "rice")).toBe("104");
    expect(generateNextProductId(1, foods, "cat_1")).toBe("12");
  });

  it("renumbers existing category products dynamically when category number changes", () => {
    const categories: AdminCategory[] = [
      makeCategory("rice", "Rice", 50),
      makeCategory("biryani", "Biryani", 20),
    ];
    const foods: AdminFoodItem[] = [
      {
        id: "f13",
        name: "Egg Fried Rice",
        description: "",
        price: 209,
        rating: 4.8,
        category_id: "rice",
        category: "Rice",
        food_type: "non-veg",
        isVeg: false,
        mealTimeIds: ["lunch"],
        mealTimes: ["Lunch"],
        imageUrl: "",
        prepTime: "20 mins",
        isAvailable: true,
        isPopular: false,
        isBestSeller: false,
        isRecommended: true,
        createdAt: "2026-12-01T10:00:00.000Z",
      },
      {
        id: "f14",
        name: "Jeera Rice",
        description: "",
        price: 179,
        rating: 4.7,
        category_id: "rice",
        category: "Rice",
        food_type: "veg",
        isVeg: true,
        mealTimeIds: ["lunch"],
        mealTimes: ["Lunch"],
        imageUrl: "",
        prepTime: "15 mins",
        isAvailable: true,
        isPopular: false,
        isBestSeller: false,
        isRecommended: false,
        createdAt: "2026-12-02T10:00:00.000Z",
      },
      {
        id: "f1",
        name: "Chicken Biryani",
        description: "",
        price: 329,
        rating: 4.9,
        category_id: "biryani",
        category: "Biryani",
        food_type: "non-veg",
        isVeg: false,
        mealTimeIds: ["lunch"],
        mealTimes: ["Lunch"],
        imageUrl: "",
        prepTime: "25 mins",
        isAvailable: true,
        isPopular: true,
        isBestSeller: true,
        isRecommended: true,
        createdAt: "2026-12-01T10:00:00.000Z",
      },
    ];

    const numbered = assignCategoryProductNumbers(foods, categories);
    expect(numbered.map((f) => f.productNumber)).toEqual(["501", "502", "201"]);

    const sorted = [...numbered, { ...numbered[0], id: "x", productNumber: "510" }]
      .sort(compareProductsByNumber);
    expect(sorted.map((f) => f.productNumber)).toEqual([
      "201",
      "501",
      "502",
      "510",
    ]);
  });
});
