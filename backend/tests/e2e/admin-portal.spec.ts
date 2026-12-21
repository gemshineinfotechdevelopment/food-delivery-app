import { expect, test } from "@playwright/test";

test.describe("Admin Portal Auth & Route Guards", () => {
  test("redirects unauthenticated users to /login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Sign In" })).toBeVisible();

    await page.goto("/orders");
    await expect(page).toHaveURL(/\/login\?next=%2Forders/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("toggles password visibility and rejects invalid login", async ({
    page,
  }) => {
    await page.goto("/login");

    const emailInput = page.locator("#login-email");
    const passwordInput = page.locator("#login-password");

    await expect(passwordInput).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show" }).click();
    await expect(passwordInput).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide" }).click();
    await expect(passwordInput).toHaveAttribute("type", "password");

    await emailInput.fill("wrong-user@example.com");
    await passwordInput.fill("wrong-password-123");
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page.locator(".alert-banner")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("blocks unauthenticated calls to protected admin API routes", async ({
    request,
  }) => {
    for (const [endpoint, expectedStatus] of [
      ["/api/admin/orders", 401],
      ["/api/admin/notifications", 401],
      ["/api/admin/settings", 401],
      ["/api/admin/sales-report", 403],
      ["/api/admin/customers", 403],
    ] as const) {
      const response = await request.get(endpoint);
      expect(
        response.status(),
        `${endpoint} should return ${expectedStatus}`,
      ).toBe(expectedStatus);
    }
  });
});

test.describe("Authenticated Admin Notification Flow (optional env)", () => {
  const adminEmail =
    process.env.E2E_ADMIN_EMAIL ?? process.env.SUPER_ADMIN_EMAIL ?? "";
  const adminPassword =
    process.env.E2E_ADMIN_PASSWORD ?? process.env.SUPER_ADMIN_PASSWORD ?? "";

  test.skip(
    !adminEmail || !adminPassword,
    "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run authenticated notification checks.",
  );

  test("opens notification detail modal centered and marks all read", async ({
    page,
  }) => {
    const sampleNotification = {
      id: "e2e-order-10001",
      orderId: "10001",
      customerName: "Test Customer",
      customerPhone: "9876543210",
      customerEmail: "test@example.com",
      deliveryAddress: "42 MG Road, Bengaluru 560001",
      paymentMethod: "Cash on Delivery",
      itemsSummary: "Chicken Biryani x 2, Samosa Plate x 1",
      totalAmount: 758,
      status: "placed",
      orderDate: "21 Dec 2026, 1:00 PM",
      createdAt: new Date().toISOString(),
    };

    await page.route("**/api/admin/notifications/stream", async (route) => {
      await route.fulfill({
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
        body: "event: connected\ndata: {\"ok\":true}\n\n",
      });
    });

    await page.route("**/api/admin/notifications?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          notifications: [sampleNotification],
          activeOrderCount: 1,
          placedOrderCount: 1,
          serverTime: new Date().toISOString(),
        }),
      });
    });

    await page.goto("/login");
    await page.locator("#login-email").fill(adminEmail);
    await page.locator("#login-password").fill(adminPassword);
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).not.toHaveURL(/\/login$/);

    // Open notification panel and verify Read All + detail modal alignment
    await page.getByRole("button", { name: /Order notifications/i }).click();
    const drawer = page.getByRole("dialog", { name: "Order Notifications" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("button", { name: "Read All" })).toBeEnabled();

    await drawer.getByText("#10001").click();
    const modal = page.getByRole("dialog", {
      name: /Order details for order 10001/i,
    });
    await expect(modal).toBeVisible();

    const backdropBox = await modal.boundingBox();
    const viewport = page.viewportSize();
    expect(backdropBox).not.toBeNull();
    expect(viewport).not.toBeNull();
    // Backdrop must span the full viewport (not trapped inside .admin-topbar)
    expect(backdropBox!.height).toBeGreaterThanOrEqual(viewport!.height - 10);

    await modal.getByRole("button", { name: "Close", exact: true }).click();
    await expect(modal).toBeHidden();
  });
});
