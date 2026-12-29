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
  "vitest-integration-secret-fulfillment-0123456789abcdef";

async function loginAs(email: string, password: string) {
  const { POST: loginPost } = await import("@/app/api/auth/login/route");
  const res = await loginPost(
    new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    }),
  );
  return `sc_panel_session=${res.cookies.get("sc_panel_session")?.value}`;
}

describe("Integration: Checkout -> Notifications -> Kitchen Fulfillment -> Overview & Sales Report", () => {
  let tempDir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("ADMIN_AUTH_SECRET", INTEGRATION_SECRET);
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sc-int-fulfill-"));
    cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(tempDir);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cwdSpy.mockRestore();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("propagates an order across notifications, role-redacted admin orders, full status lifecycle, overview, and sales report", async () => {
    const superCookie = await loginAs(
      "superadmin@spicecraft.in",
      "SuperAdmin@123",
    );
    const adminCookie = await loginAs("admin@spicecraft.in", "Admin@123");

    const { PATCH: patchMealStatus } = await import(
      "@/app/api/meals/[id]/status/route"
    );
    const { POST: createOrderPost } = await import("@/app/api/orders/route");
    const { GET: getNotifications } = await import(
      "@/app/api/admin/notifications/route"
    );
    const { GET: getAdminOrders, PATCH: patchAdminOrder } = await import(
      "@/app/api/admin/orders/route"
    );
    const { GET: getOverview } = await import(
      "@/app/api/admin/overview/route"
    );
    const { GET: getSalesReport } = await import(
      "@/app/api/admin/sales-report/route"
    );

    // Ensure Lunch meal window is active for 'f1'
    await patchMealStatus(
      new NextRequest("http://localhost:3000/api/meals/lunch/status", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: superCookie },
        body: JSON.stringify({ manualOverride: "enabled" }),
      }),
      { params: Promise.resolve({ id: "lunch" }) },
    );

    // Baseline sales report
    const beforeReportRes = await getSalesReport(
      new NextRequest("http://localhost:3000/api/admin/sales-report", {
        headers: { cookie: superCookie },
      }),
    );
    expect(beforeReportRes.status).toBe(200);
    const beforeReport = (await beforeReportRes.json()) as {
      summary: { totalRevenue: number; totalOrders: number; deliveredOrders: number };
    };

    // 1. Place new customer order
    const orderRes = await createOrderPost(
      new NextRequest("http://localhost:3000/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: "Meena Sundaram",
          customerPhone: "9845011122",
          customerEmail: "meena@example.com",
          deliveryAddress: "15 Indiranagar, Bengaluru 560038",
          paymentMethod: "UPI",
          items: [{ foodId: "f1", quantity: 2 }],
        }),
      }),
    );
    expect(orderRes.status).toBe(201);
    const createdJson = (await orderRes.json()) as {
      order: { id: string; totalAmount: number; status: string };
    };
    const orderId = createdJson.order.id;
    const expectedTotal = createdJson.order.totalAmount;
    expect(expectedTotal).toBeGreaterThan(0);

    // 2. Notification feed immediately lists newly placed order
    const notifRes = await getNotifications(
      new NextRequest("http://localhost:3000/api/admin/notifications", {
        headers: { cookie: adminCookie },
      }),
    );
    expect(notifRes.status).toBe(200);
    const notifJson = (await notifRes.json()) as {
      notifications: Array<{
        orderId: string;
        status: string;
        totalAmount: number;
      }>;
    };
    const createdNotif = notifJson.notifications.find(
      (n) => n.orderId === orderId,
    );
    expect(createdNotif).toBeDefined();
    expect(createdNotif?.status).toBe("placed");
    expect(createdNotif?.totalAmount).toBe(0); // Kitchen admin sees redacted amount

    // 3. Kitchen Admin lists orders (sees redacted totalAmount = 0) & Super Admin sees real total
    const adminOrdersRes = await getAdminOrders(
      new NextRequest("http://localhost:3000/api/admin/orders", {
        headers: { cookie: adminCookie },
      }),
    );
    const adminOrdersJson = (await adminOrdersRes.json()) as {
      orders: Array<{ id: string; totalAmount: number }>;
    };
    expect(
      adminOrdersJson.orders.find((o) => o.id === orderId)?.totalAmount,
    ).toBe(0);

    // Kitchen Admin cannot access Super Admin sales report (403)
    const adminSalesDenied = await getSalesReport(
      new NextRequest("http://localhost:3000/api/admin/sales-report", {
        headers: { cookie: adminCookie },
      }),
    );
    expect(adminSalesDenied.status).toBe(403);

    // 4. Transition order cleanly through entire fulfillment lifecycle
    for (const nextStatus of [
      "confirmed",
      "preparing",
      "outForDelivery",
      "delivered",
    ] as const) {
      const stepRes = await patchAdminOrder(
        new NextRequest("http://localhost:3000/api/admin/orders", {
          method: "PATCH",
          headers: { "content-type": "application/json", cookie: adminCookie },
          body: JSON.stringify({ id: orderId, status: nextStatus }),
        }),
      );
      expect(stepRes.status).toBe(200);
      const stepJson = (await stepRes.json()) as { order: { status: string } };
      expect(stepJson.order.status).toBe(nextStatus);
    }

    // 5. Delivered order drops out of active notifications
    const notifAfterRes = await getNotifications(
      new NextRequest("http://localhost:3000/api/admin/notifications", {
        headers: { cookie: superCookie },
      }),
    );
    const notifAfterJson = (await notifAfterRes.json()) as {
      notifications: Array<{ orderId: string }>;
    };
    expect(notifAfterJson.notifications.some((n) => n.orderId === orderId)).toBe(
      false,
    );

    // 6. Super Admin sales report and overview include delivered order revenue
    const afterReportRes = await getSalesReport(
      new NextRequest("http://localhost:3000/api/admin/sales-report", {
        headers: { cookie: superCookie },
      }),
    );
    const afterReport = (await afterReportRes.json()) as {
      summary: { totalRevenue: number; totalOrders: number; deliveredOrders: number };
      orders: Array<{ id: string; status: string; totalAmount: number }>;
    };
    expect(afterReport.summary.totalOrders).toBe(
      beforeReport.summary.totalOrders + 1,
    );
    expect(afterReport.summary.deliveredOrders).toBe(
      beforeReport.summary.deliveredOrders + 1,
    );
    expect(afterReport.summary.totalRevenue).toBeCloseTo(
      beforeReport.summary.totalRevenue + expectedTotal,
      2,
    );

    const overviewRes = await getOverview(
      new NextRequest("http://localhost:3000/api/admin/overview", {
        headers: { cookie: superCookie },
      }),
    );
    const overviewJson = (await overviewRes.json()) as {
      metrics: { totalRevenue: number };
    };
    expect(overviewJson.metrics.totalRevenue).toBe(
      Math.round(afterReport.summary.totalRevenue),
    );
  });
});
