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

const INTEGRATION_SECRET =
  "vitest-integration-secret-meals-orders-0123456789abcdef";

async function loginAsSuperAdmin() {
  const { POST: loginPost } = await import("@/app/api/auth/login/route");
  const res = await loginPost(
    new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "superadmin@spicecraft.in",
        password: "SuperAdmin@123",
      }),
    }),
  );
  return `sc_panel_session=${res.cookies.get("sc_panel_session")?.value}`;
}

describe("Integration: Meal Override -> Coupons -> Public Catalog -> Order Checkout Validation", () => {
  let tempDir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("ADMIN_AUTH_SECRET", INTEGRATION_SECRET);
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sc-int-meal-order-"));
    cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(tempDir);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cwdSpy.mockRestore();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("enforces meal availability across /api/meals/[id]/status, /api/products, and /api/orders with custom coupons", async () => {
    const cookie = await loginAsSuperAdmin();

    const { PATCH: patchMealStatus } = await import(
      "@/app/api/meals/[id]/status/route"
    );
    const { POST: createCategoryPost } = await import(
      "@/app/api/admin/categories/route"
    );
    const { POST: createFoodPost } = await import("@/app/api/admin/foods/route");
    const { POST: createCouponPost } = await import(
      "@/app/api/admin/coupons/route"
    );
    const { GET: getPublicCoupons } = await import("@/app/api/coupons/route");
    const { GET: getMealAvailability } = await import(
      "@/app/api/meals/availability/route"
    );
    const { POST: createOrderPost } = await import("@/app/api/orders/route");

    // 1. Create a Dinner-only category and dish (₹250)
    const catRes = await createCategoryPost(
      new NextRequest("http://localhost:3000/api/admin/categories", {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({
          name: "Night Specials",
          mealTimes: ["Dinner"],
        }),
      }),
    );
    const catJson = (await catRes.json()) as { category: { id: string } };

    const foodRes = await createFoodPost(
      new NextRequest("http://localhost:3000/api/admin/foods", {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({
          name: "Midnight Malai Kofta",
          price: 250,
          category_id: catJson.category.id,
          food_type: "veg",
          mealTimes: ["Dinner"],
        }),
      }),
    );
    const foodJson = (await foodRes.json()) as { food: { id: string } };

    // 2. Super Admin creates a ₹200+ coupon and verifies GET /api/coupons exposes it
    const couponRes = await createCouponPost(
      new NextRequest("http://localhost:3000/api/admin/coupons", {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({
          code: "DINNER50",
          title: "Flat ₹50 Off",
          description: "Valid on orders above ₹200",
          discountType: "flat",
          discountValue: 50,
          minOrderAmount: 200,
          maxDiscount: 50,
          isActive: true,
        }),
      }),
    );
    expect(couponRes.status).toBe(201);

    const publicCouponsRes = await getPublicCoupons();
    const publicCoupons = (await publicCouponsRes.json()) as {
      coupons: Array<{ code: string }>;
    };
    expect(publicCoupons.coupons.some((c) => c.code === "DINNER50")).toBe(true);

    // 3. Force Dinner disabled -> availability endpoint & order checkout reject the Dinner item (409)
    const disableRes = await patchMealStatus(
      new NextRequest("http://localhost:3000/api/meals/dinner/status", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ manualOverride: "disabled" }),
      }),
      { params: Promise.resolve({ id: "dinner" }) },
    );
    expect(disableRes.status).toBe(200);

    const availRes = await getMealAvailability(
      new NextRequest("http://localhost:3000/api/meals/availability"),
    );
    const availJson = (await availRes.json()) as {
      unavailableMeals: Array<{ id: string }>;
    };
    expect(availJson.unavailableMeals.some((m) => m.id === "dinner")).toBe(true);

    const blockedOrderRes = await createOrderPost(
      new NextRequest("http://localhost:3000/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: "Priya Nair",
          customerPhone: "9876543211",
          items: [{ foodId: foodJson.food.id, quantity: 1 }],
        }),
      }),
    );
    expect(blockedOrderRes.status).toBe(409);

    // 4. Enable Dinner manually -> tampered price fails with 409 priceMismatch, valid checkout succeeds (201)
    const enableRes = await patchMealStatus(
      new NextRequest("http://localhost:3000/api/meals/dinner/status", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ manualOverride: "enabled" }),
      }),
      { params: Promise.resolve({ id: "dinner" }) },
    );
    expect(enableRes.status).toBe(200);

    const tamperedOrderRes = await createOrderPost(
      new NextRequest("http://localhost:3000/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: "Priya Nair",
          customerPhone: "9876543211",
          couponCode: "DINNER50",
          totalAmount: 10,
          items: [{ foodId: foodJson.food.id, quantity: 1 }],
        }),
      }),
    );
    expect(tamperedOrderRes.status).toBe(409);
    const tamperedBody = (await tamperedOrderRes.json()) as {
      priceMismatch: boolean;
    };
    expect(tamperedBody.priceMismatch).toBe(true);

    // Expected: subtotal = 250, delivery = 30 (< 299 threshold), gst = 250 * 0.05 = 12.5, discount = 50 -> total = 242.5
    const validOrderRes = await createOrderPost(
      new NextRequest("http://localhost:3000/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: "Priya Nair",
          customerPhone: "9876543211",
          couponCode: "DINNER50",
          items: [{ foodId: foodJson.food.id, quantity: 1 }],
        }),
      }),
    );
    expect(validOrderRes.status).toBe(201);
    const orderBody = (await validOrderRes.json()) as {
      serverPricing: {
        subtotal: number;
        discount: number;
        deliveryCharge: number;
        totalAmount: number;
      };
    };
    expect(orderBody.serverPricing.subtotal).toBe(250);
    expect(orderBody.serverPricing.discount).toBe(50);
    expect(orderBody.serverPricing.deliveryCharge).toBe(30);
    expect(orderBody.serverPricing.totalAmount).toBe(242.5);
  });
});
