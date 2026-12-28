import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    connection: async () => {},
  };
});

vi.mock("@/lib/supabase", () => ({
  getSupabaseServerClient: () => null,
  createSupabaseAuthClient: () => null,
  isSupabaseConfigured: () => false,
}));

const TEST_SECRET = "vitest-products-secret-0123456789abcdef0123456";

describe("Products — Auto ID generation, duplicate prevention & validation", () => {
  let tempDir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("ADMIN_AUTH_SECRET", TEST_SECRET);
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sc-prod-test-"));
    cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(tempDir);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cwdSpy.mockRestore();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("generates automatic sequential category-based product IDs (e.g. 50 -> 501..509, 510, 511)", async () => {
    const { createCategory, createFood } = await import("@/lib/admin-store");

    const cat = await createCategory({
      name: "Special Rice",
      categoryNumber: 500,
      subtitle: "Chef rice bowls",
      imageUrl: "https://example.com/rice.jpg",
      isActive: true,
    });

    const createdIds: string[] = [];
    for (let i = 1; i <= 11; i += 1) {
      const item = await createFood({
        name: `Rice Dish ${i}`,
        description: "Steamed rice",
        price: 150 + i,
        category_id: cat.id,
        food_type: "veg",
        mealTimeIds: ["lunch"],
        imageUrl: "https://example.com/dish.jpg",
        prepTime: "15 mins",
        isAvailable: true,
        isPopular: false,
        isBestSeller: false,
        isRecommended: true,
      });
      createdIds.push(item.id);
    }

    expect(createdIds.slice(0, 3)).toEqual(["5001", "5002", "5003"]);
    expect(createdIds.slice(8)).toEqual(["5009", "5010", "5011"]);
  });

  it("prevents duplicate product IDs even when intermediate items are deleted", async () => {
    const { generateNextProductId } = await import("@/lib/category-numbering");

    const existing = [
      { id: "101", productNumber: "101", category_id: "rice" },
      { id: "102", productNumber: "102", category_id: "rice" },
      { id: "104", productNumber: "104", category_id: "rice" },
    ];
    expect(generateNextProductId(10, existing, "rice")).toBe("105");
  });

  it("rejects invalid product payloads and missing category or food type", async () => {
    const { createFoodSchema } = await import("@/lib/validation");
    const { createSessionToken, PANEL_SESSION_COOKIE } = await import(
      "@/lib/admin-auth"
    );
    const { POST } = await import("@/app/api/admin/foods/route");

    expect(
      createFoodSchema.safeParse({ name: "", price: 100 }).success,
    ).toBe(false);

    const token = await createSessionToken(
      "super-admin",
      "superadmin@spicecraft.in",
      300,
    );

    const missingCatReq = new NextRequest(
      "http://localhost:3000/api/admin/foods",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${PANEL_SESSION_COOKIE}=${token}`,
        },
        body: JSON.stringify({
          name: "Unknown Cat Dish",
          price: 120,
          food_type: "veg",
          category_id: "non_existent_cat",
        }),
      },
    );
    expect((await POST(missingCatReq)).status).toBe(400);

    const badFoodTypeReq = new NextRequest(
      "http://localhost:3000/api/admin/foods",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${PANEL_SESSION_COOKIE}=${token}`,
        },
        body: JSON.stringify({
          name: "No Diet Dish",
          price: 120,
          category_id: "biryani",
        }),
      },
    );
    expect((await POST(badFoodTypeReq)).status).toBe(400);
  });

  it("rejects zero, negative, and non-numeric product prices", async () => {
    const { createFoodSchema, updateFoodSchema } = await import(
      "@/lib/validation"
    );

    for (const badPrice of [0, -10, -0.5, "abc", Number.NaN]) {
      expect(
        createFoodSchema.safeParse({ name: "Test Dish", price: badPrice })
          .success,
      ).toBe(false);

      expect(
        updateFoodSchema.safeParse({ id: "f1", price: badPrice }).success,
      ).toBe(false);
    }

    expect(
      createFoodSchema.safeParse({ name: "Test Dish", price: 199 }).success,
    ).toBe(true);
  });
});
