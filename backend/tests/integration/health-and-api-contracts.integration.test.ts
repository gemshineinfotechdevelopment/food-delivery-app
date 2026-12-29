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
  "vitest-integration-secret-contracts-0123456789abcdef";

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

describe("Integration: System Health, Settings, Meal Schedule PUT & Upload Security", () => {
  let tempDir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("ADMIN_AUTH_SECRET", INTEGRATION_SECRET);
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sc-int-contracts-"));
    cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(tempDir);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cwdSpy.mockRestore();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("verifies /api, /api/health, PUT /api/admin/settings persistence, and PUT /api/meals/[id]/schedule validation", async () => {
    const cookie = await loginAsSuperAdmin();

    const { GET: getRoot } = await import("@/app/api/route");
    const { GET: getHealth } = await import("@/app/api/health/route");
    const { GET: getSettings, PUT: putSettings } = await import(
      "@/app/api/admin/settings/route"
    );
    const { PUT: putMealSchedule } = await import(
      "@/app/api/meals/[id]/schedule/route"
    );
    const { GET: getMeals } = await import("@/app/api/meals/route");
    const { POST: uploadPost } = await import("@/app/api/admin/upload/route");
    const { POST: createCatPost } = await import(
      "@/app/api/admin/categories/route"
    );

    const rootRes = await getRoot();
    expect(rootRes.status).toBe(200);
    const rootJson = (await rootRes.json()) as { status: string; service: string };
    expect(rootJson.status).toBe("ok");
    expect(rootJson.service).toBe("food-delivery-backend");

    const healthRes = await getHealth();
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as {
      status: string;
      tablesReady: boolean;
    };
    expect(healthJson.status).toBe("ok");

    // Settings PUT -> persisted GET
    const putSettingsRes = await putSettings(
      new NextRequest("http://localhost:3000/api/admin/settings", {
        method: "PUT",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({
          restaurantName: "SpiceCraft Flagship",
          deliveryFee: 35,
          freeDeliveryMinOrder: 349,
        }),
      }),
    );
    expect(putSettingsRes.status).toBe(200);

    const getSettingsRes = await getSettings(
      new NextRequest("http://localhost:3000/api/admin/settings", {
        headers: { cookie },
      }),
    );
    const settingsJson = (await getSettingsRes.json()) as {
      settings: {
        restaurantName: string;
        deliveryFee: number;
        freeDeliveryMinOrder: number;
      };
    };
    expect(settingsJson.settings.restaurantName).toBe("SpiceCraft Flagship");
    expect(settingsJson.settings.deliveryFee).toBe(35);
    expect(settingsJson.settings.freeDeliveryMinOrder).toBe(349);

    // Meal schedule PUT -> persisted GET /api/meals
    const badScheduleRes = await putMealSchedule(
      new NextRequest("http://localhost:3000/api/meals/breakfast/schedule", {
        method: "PUT",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ startTime: "99:99", endTime: "11:00" }),
      }),
      { params: Promise.resolve({ id: "breakfast" }) },
    );
    expect(badScheduleRes.status).toBe(400);

    const goodScheduleRes = await putMealSchedule(
      new NextRequest("http://localhost:3000/api/meals/breakfast/schedule", {
        method: "PUT",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ startTime: "06:30", endTime: "10:45" }),
      }),
      { params: Promise.resolve({ id: "breakfast" }) },
    );
    expect(goodScheduleRes.status).toBe(200);

    const mealsRes = await getMeals(
      new NextRequest("http://localhost:3000/api/meals"),
    );
    const mealsJson = (await mealsRes.json()) as {
      meals: Array<{ id: string; startTime: string; endTime: string }>;
    };
    const breakfast = mealsJson.meals.find((m) => m.id === "breakfast");
    expect(breakfast?.startTime).toBe("06:30");
    expect(breakfast?.endTime).toBe("10:45");

    // Upload validation: missing file rejected with 400, Base64 data URL rejected in categories
    const emptyForm = new FormData();
    const uploadRes = await uploadPost(
      new NextRequest("http://localhost:3000/api/admin/upload", {
        method: "POST",
        headers: { cookie },
        body: emptyForm,
      }),
    );
    expect(uploadRes.status).toBe(400);

    const base64CatRes = await createCatPost(
      new NextRequest("http://localhost:3000/api/admin/categories", {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({
          name: "Base64Blocked",
          imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==",
        }),
      }),
    );
    expect(base64CatRes.status).toBe(400);
  });
});
