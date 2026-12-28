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

const TEST_SECRET = "vitest-orders-secret-0123456789abcdef012345678";

describe("Orders — Totals, quantity validation, duplicate prevention & status updates", () => {
  let tempDir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("ADMIN_AUTH_SECRET", TEST_SECRET);
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sc-orders-test-"));
    cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(tempDir);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cwdSpy.mockRestore();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("calculates authoritative order total on POST /api/orders with ₹200+ coupon discount", async () => {
    const { updateMealTime } = await import("@/lib/admin-store");
    const { POST } = await import("@/app/api/orders/route");

    // Force Lunch open regardless of wall-clock time during unit test
    await updateMealTime("lunch", { isActive: true, manualOverride: "enabled" });

    const req = new NextRequest("http://localhost:3000/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        customerName: "Arjun Kumar",
        customerPhone: "9876543210",
        deliveryAddress: "12 Anna Nagar, Chennai",
        couponCode: "SAVE20",
        items: [{ foodId: "f1", quantity: 1 }], // Chicken Biryani = 329
      }),
    });

    const res = await POST(req);
    const json = (await res.json()) as {
      order?: { id: string; totalAmount: number; status: string };
      serverPricing?: {
        subtotal: number;
        deliveryCharge: number;
        tax: number;
        discount: number;
        totalAmount: number;
      };
    };

    // 329 >= 299 -> delivery = 0; tax = 16.45; SAVE20 (20% of 329) = 65.80 -> total = 279.65
    expect(res.status).toBe(201);
    expect(json.order?.status).toBe("placed");
    expect(json.serverPricing?.subtotal).toBe(329);
    expect(json.serverPricing?.deliveryCharge).toBe(0);
    expect(json.serverPricing?.tax).toBe(16.45);
    expect(json.serverPricing?.discount).toBe(65.8);
    expect(json.serverPricing?.totalAmount).toBe(279.65);
    expect(json.order?.totalAmount).toBe(279.65);
  });

  it("rejects zero and negative order quantities with 400 Bad Request", async () => {
    const { POST } = await import("@/app/api/orders/route");

    for (const badQty of [0, -2]) {
      const req = new NextRequest("http://localhost:3000/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: "Arjun Kumar",
          customerPhone: "9876543210",
          items: [{ foodId: "f1", quantity: badQty }],
        }),
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
    }
  });

  it("prevents duplicate order IDs when creating orders with colliding IDs", async () => {
    const { createOrder } = await import("@/lib/admin-store");

    const first = await createOrder({
      id: "88001",
      customerName: "Arjun Kumar",
      customerPhone: "9876543210",
      itemsSummary: "Chicken Biryani × 1",
      totalAmount: 345,
    });
    const secondWithSameId = await createOrder({
      id: "88001",
      customerName: "Meera Nair",
      customerPhone: "9123456789",
      itemsSummary: "Veg Biryani × 1",
      totalAmount: 261,
    });

    expect(first.id).toBe("88001");
    expect(secondWithSameId.id).not.toBe("88001");
    expect(/^\d+$/.test(secondWithSameId.id)).toBe(true);
  });

  it("validates allowed order status transitions and rejects invalid status values", async () => {
    const { createSessionToken, PANEL_SESSION_COOKIE } = await import(
      "@/lib/admin-auth"
    );
    const { createOrder } = await import("@/lib/admin-store");
    const { PATCH } = await import("@/app/api/admin/orders/route");

    const order = await createOrder({
      customerName: "Arjun Kumar",
      customerPhone: "9876543210",
      itemsSummary: "Chicken Biryani × 1",
      totalAmount: 345,
    });

    const token = await createSessionToken(
      "super-admin",
      "superadmin@spicecraft.in",
      300,
    );

    const validPatch = new NextRequest(
      "http://localhost:3000/api/admin/orders",
      {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          cookie: `${PANEL_SESSION_COOKIE}=${token}`,
        },
        body: JSON.stringify({ id: order.id, status: "confirmed" }),
      },
    );
    const validRes = await PATCH(validPatch);
    const validJson = (await validRes.json()) as {
      order?: { status: string };
    };
    expect(validRes.status).toBe(200);
    expect(validJson.order?.status).toBe("confirmed");

    const invalidPatch = new NextRequest(
      "http://localhost:3000/api/admin/orders",
      {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          cookie: `${PANEL_SESSION_COOKIE}=${token}`,
        },
        body: JSON.stringify({ id: order.id, status: "hacked_status" }),
      },
    );
    expect((await PATCH(invalidPatch)).status).toBe(400);

    const missingOrderPatch = new NextRequest(
      "http://localhost:3000/api/admin/orders",
      {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          cookie: `${PANEL_SESSION_COOKIE}=${token}`,
        },
        body: JSON.stringify({ id: "9999999", status: "confirmed" }),
      },
    );
    expect((await PATCH(missingOrderPatch)).status).toBe(404);
  });
});
