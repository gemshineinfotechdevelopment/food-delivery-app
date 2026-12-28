import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({
  getSupabaseServerClient: () => null,
}));

vi.mock("@/lib/admin-store", () => ({
  listOrders: vi.fn(async () => [
    {
      id: "10001",
      customerName: "Old Order Customer",
      customerPhone: "+91 90000 11111",
      itemsSummary: "Chicken Biryani × 1",
      totalAmount: 315,
      status: "delivered",
      paymentMethod: "Cash on Delivery",
      orderDate: "20 Dec 2026, 1:00 PM",
      createdAt: "2026-12-20T07:30:00.000Z",
    },
  ]),
}));

describe("listCustomersWithRules ordering", () => {
  let tempDir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sc-cust-test-"));
    cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(tempDir);
  });

  afterEach(() => {
    cwdSpy.mockRestore();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("places newly logged-in customers (even with 0 orders) at the top", async () => {
    const {
      authenticateOrCreateCustomerByPhone,
      listCustomersWithRules,
    } = await import("@/lib/customer-store");

    const loginResult = await authenticateOrCreateCustomerByPhone("9876543210");
    expect(loginResult.customer).toBeDefined();

    const { customers } = await listCustomersWithRules();
    expect(customers[0].phone).toContain("98765 43210");
    expect(customers[0].totalOrders).toBe(0);
    expect(customers[1].name).toBe("Old Order Customer");
  });

  it("rejects 10-digit mobile numbers starting with 0-5", async () => {
    const { authenticateOrCreateCustomerByPhone } = await import(
      "@/lib/customer-store"
    );

    const rejected = await authenticateOrCreateCustomerByPhone("5876543210");
    expect(rejected.customer).toBeUndefined();
    expect(rejected.status).toBe(400);
  });
});
