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
  "vitest-integration-secret-customer-crm-0123456789abcdef";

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

describe("Integration: Customer OTP -> Profile -> Multi-Order CRM Tiering -> Block Enforcement", () => {
  let tempDir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("EXPOSE_DEMO_OTP", "true");
    vi.stubEnv("ADMIN_AUTH_SECRET", INTEGRATION_SECRET);
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sc-int-crm-"));
    cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(tempDir);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cwdSpy.mockRestore();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("integrates OTP login, profile persistence, customer order scoping, Regular tier upgrade, and account blocking", async () => {
    const superCookie = await loginAsSuperAdmin();

    const { POST: sendOtpPost } = await import("@/app/api/auth/send-otp/route");
    const { POST: verifyOtpPost } = await import(
      "@/app/api/auth/verify-otp/route"
    );
    const { GET: getProfile, PUT: putProfile } = await import(
      "@/app/api/customers/profile/route"
    );
    const { PATCH: patchMealStatus } = await import(
      "@/app/api/meals/[id]/status/route"
    );
    const { POST: postOrder, GET: getOrders } = await import(
      "@/app/api/orders/route"
    );
    const { GET: getAdminCustomers, PATCH: patchAdminCustomers } = await import(
      "@/app/api/admin/customers/route"
    );

    const customerPhone = "9840012345";

    // Enable lunch window so seeded dish 'f1' is orderable regardless of wall-clock time
    await patchMealStatus(
      new NextRequest("http://localhost:3000/api/meals/lunch/status", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: superCookie },
        body: JSON.stringify({ manualOverride: "enabled" }),
      }),
      { params: Promise.resolve({ id: "lunch" }) },
    );

    // 1. Send OTP & verify OTP
    const sendRes = await sendOtpPost(
      new NextRequest("http://localhost:3000/api/auth/send-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone: customerPhone }),
      }),
    );
    expect(sendRes.status).toBe(200);
    const sendJson = (await sendRes.json()) as {
      sent: boolean;
      demoOtp: string;
    };
    expect(sendJson.sent).toBe(true);
    expect(sendJson.demoOtp).toMatch(/^\d{6}$/);

    const verifyRes = await verifyOtpPost(
      new NextRequest("http://localhost:3000/api/auth/verify-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone: customerPhone, otp: sendJson.demoOtp }),
      }),
    );
    expect(verifyRes.status).toBe(200);
    const verifyJson = (await verifyRes.json()) as { authenticated: boolean };
    expect(verifyJson.authenticated).toBe(true);

    // 2. Save & fetch customer delivery profile
    const putProfRes = await putProfile(
      new NextRequest("http://localhost:3000/api/customers/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Karthik Raja",
          phone: customerPhone,
          addresses: ["42 Cathedral Road, Chennai 600086"],
        }),
      }),
    );
    expect(putProfRes.status).toBe(200);

    const getProfRes = await getProfile(
      new NextRequest(
        `http://localhost:3000/api/customers/profile?phone=${customerPhone}`,
      ),
    );
    const profJson = (await getProfRes.json()) as {
      found: boolean;
      customer: { name: string; addresses: string[] };
    };
    expect(profJson.found).toBe(true);
    expect(profJson.customer.name).toBe("Karthik Raja");
    expect(profJson.customer.addresses[0]).toContain("Cathedral Road");

    // 3. Place 2 orders -> triggers upgrade to "Regular" (default regularMinOrders: 2)
    for (let i = 0; i < 2; i += 1) {
      const orderRes = await postOrder(
        new NextRequest("http://localhost:3000/api/orders", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            customerName: "Karthik Raja",
            customerPhone,
            customerEmail: "karthik@example.com",
            deliveryAddress: "42 Cathedral Road, Chennai 600086",
            items: [{ foodId: "f1", quantity: 1 }],
          }),
        }),
      );
      expect(orderRes.status).toBe(201);
    }

    // 4. Customer can retrieve only their own orders via phone query
    const ownOrdersRes = await getOrders(
      new NextRequest(
        `http://localhost:3000/api/orders?phone=${customerPhone}`,
      ),
    );
    expect(ownOrdersRes.status).toBe(200);
    const ownOrdersJson = (await ownOrdersRes.json()) as {
      orders: Array<{ customerPhone: string }>;
    };
    expect(ownOrdersJson.orders).toHaveLength(2);

    // 5. Super Admin queries CRM -> sees Regular tier + >= 2 orders, then blocks customer
    const crmRes = await getAdminCustomers(
      new NextRequest(
        `http://localhost:3000/api/admin/customers?search=${customerPhone}`,
        { headers: { cookie: superCookie } },
      ),
    );
    expect(crmRes.status).toBe(200);
    const crmJson = (await crmRes.json()) as {
      customers: Array<{
        id: string;
        category: string;
        totalOrders: number;
        accountStatus: string;
      }>;
    };
    expect(crmJson.customers).toHaveLength(1);
    expect(crmJson.customers[0].totalOrders).toBe(2);
    expect(crmJson.customers[0].category).toBe("regular");

    const blockRes = await patchAdminCustomers(
      new NextRequest("http://localhost:3000/api/admin/customers", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: superCookie },
        body: JSON.stringify({
          action: "toggle_block",
          id: crmJson.customers[0].id,
          accountStatus: "blocked",
        }),
      }),
    );
    expect(blockRes.status).toBe(200);

    // 6. Blocked customer is immediately rejected from checkout with 403 Forbidden
    const blockedCheckout = await postOrder(
      new NextRequest("http://localhost:3000/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: "Karthik Raja",
          customerPhone,
          items: [{ foodId: "f1", quantity: 1 }],
        }),
      }),
    );
    expect(blockedCheckout.status).toBe(403);
  });
});
