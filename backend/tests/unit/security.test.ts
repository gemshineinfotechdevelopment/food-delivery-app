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

const TEST_SECRET = "vitest-security-secret-0123456789abcdef012345";

describe("Security — Token verification, authorization & customer isolation", () => {
  let tempDir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("ADMIN_AUTH_SECRET", TEST_SECRET);
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sc-sec-test-"));
    cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(tempDir);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cwdSpy.mockRestore();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("rejects invalid, tampered, expired, and wrong-secret authentication tokens", async () => {
    const { createSessionToken, verifySessionToken } = await import(
      "@/lib/admin-auth"
    );

    const token = await createSessionToken("admin", "admin@spicecraft.in", 300);
    const [payload] = token.split(".");
    expect(await verifySessionToken(`${payload}.tampered`)).toBeNull();
    expect(await verifySessionToken("malformed")).toBeNull();

    const expired = await createSessionToken("admin", "admin@spicecraft.in", -5);
    expect(await verifySessionToken(expired)).toBeNull();

    vi.stubEnv("ADMIN_AUTH_SECRET", "rotated-other-secret-0123456789abcdef");
    expect(await verifySessionToken(token)).toBeNull();
  });

  it("blocks unauthorized access to admin routes and restricted super-admin endpoints", async () => {
    const { createSessionToken, PANEL_SESSION_COOKIE } = await import(
      "@/lib/admin-auth"
    );
    const { GET: getAdminOrders } = await import(
      "@/app/api/admin/orders/route"
    );
    const { GET: getCustomers } = await import(
      "@/app/api/admin/customers/route"
    );

    // Unauthenticated call -> 401
    const unauthReq = new NextRequest("http://localhost:3000/api/admin/orders");
    expect((await getAdminOrders(unauthReq)).status).toBe(401);

    // Regular admin accessing Super Admin customers endpoint -> 403
    const adminToken = await createSessionToken(
      "admin",
      "admin@spicecraft.in",
      300,
    );
    const adminCustReq = new NextRequest(
      "http://localhost:3000/api/admin/customers",
      {
        headers: { cookie: `${PANEL_SESSION_COOKIE}=${adminToken}` },
      },
    );
    expect((await getCustomers(adminCustReq)).status).toBe(403);
  });

  it("prevents unauthenticated listing of all orders and prevents customer A from viewing customer B orders", async () => {
    const { createOrder } = await import("@/lib/admin-store");
    const { setCustomerAccountStatus, syncCustomerFromOrder } = await import(
      "@/lib/customer-store"
    );
    const { GET: getOrders, POST: postOrder } = await import(
      "@/app/api/orders/route"
    );

    await createOrder({
      id: "55001",
      customerName: "Customer A",
      customerPhone: "+91 9876543210",
      itemsSummary: "Dosa × 1",
      totalAmount: 156,
    });
    await syncCustomerFromOrder({
      customerName: "Customer A",
      customerPhone: "9876543210",
    });

    await createOrder({
      id: "55002",
      customerName: "Customer B",
      customerPhone: "+91 9111122222",
      itemsSummary: "Chicken Biryani × 1",
      totalAmount: 345,
    });

    // Request without phone query or session cookie -> 401
    const noPhoneReq = new NextRequest("http://localhost:3000/api/orders");
    expect((await getOrders(noPhoneReq)).status).toBe(401);

    // Customer A querying their own phone receives only their orders, never Customer B's
    const custAReq = new NextRequest(
      "http://localhost:3000/api/orders?phone=9876543210",
    );
    const custARes = await getOrders(custAReq);
    expect(custARes.status).toBe(200);
    const custAJson = (await custARes.json()) as {
      orders: Array<{ id: string; customerPhone: string }>;
    };
    const returnedIds = custAJson.orders.map((o) => o.id);
    expect(returnedIds).toContain("55001");
    expect(returnedIds).not.toContain("55002");

    // Blocked customer cannot place new orders -> 403
    await setCustomerAccountStatus("CUST-9876543210", "blocked");
    const blockedOrderReq = new NextRequest("http://localhost:3000/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        customerName: "Customer A",
        customerPhone: "9876543210",
        items: [{ foodId: "f1", quantity: 1 }],
      }),
    });
    expect((await postOrder(blockedOrderReq)).status).toBe(403);
  });
});
