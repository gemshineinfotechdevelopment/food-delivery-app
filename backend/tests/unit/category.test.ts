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

const TEST_SECRET = "vitest-category-secret-0123456789abcdef0123456";

describe("Category — Unique IDs, duplicate prevention & validation", () => {
  let tempDir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("ADMIN_AUTH_SECRET", TEST_SECRET);
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sc-cat-test-"));
    cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(tempDir);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cwdSpy.mockRestore();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("creates categories with unique sequential category numbers and IDs", async () => {
    const { createCategory, listCategories } = await import("@/lib/admin-store");

    const before = await listCategories();
    const usedNumbers = new Set(before.map((c) => c.categoryNumber));

    const created = await createCategory({
      name: "Wraps & Rolls",
      categoryNumber: 550,
      subtitle: "Freshly rolled",
      imageUrl: "https://example.com/wraps.jpg",
      isActive: true,
    });

    expect(created.id).toBe("550");
    expect(created.categoryNumber).toBe(550);
    expect(usedNumbers.has(550)).toBe(false);

    const autoAssigned = await createCategory({
      name: "Thali Specials",
      subtitle: "Full meal",
      imageUrl: "https://example.com/thali.jpg",
      isActive: true,
    });
    expect(autoAssigned.categoryNumber).toBe(560);
    expect(autoAssigned.id).toBe("560");
  });

  it("prevents duplicate category ID numbers with 409 Conflict on create and update", async () => {
    const { createSessionToken, PANEL_SESSION_COOKIE } = await import(
      "@/lib/admin-auth"
    );
    const { POST, PATCH } = await import(
      "@/app/api/admin/categories/route"
    );
    const token = await createSessionToken(
      "super-admin",
      "superadmin@spicecraft.in",
      300,
    );

    // Rice defaults to categoryNumber 10 -> creating another category with 10 fails with 409
    const dupCreateReq = new NextRequest(
      "http://localhost:3000/api/admin/categories",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${PANEL_SESSION_COOKIE}=${token}`,
        },
        body: JSON.stringify({
          name: "Duplicate Number Cat",
          categoryNumber: 10,
        }),
      },
    );
    const dupCreateRes = await POST(dupCreateReq);
    expect(dupCreateRes.status).toBe(409);

    // Updating Biryani to Rice's number (10) also fails with 409
    const dupPatchReq = new NextRequest(
      "http://localhost:3000/api/admin/categories",
      {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          cookie: `${PANEL_SESSION_COOKIE}=${token}`,
        },
        body: JSON.stringify({
          id: "biryani",
          categoryNumber: 10,
        }),
      },
    );
    const dupPatchRes = await PATCH(dupPatchReq);
    expect(dupPatchRes.status).toBe(409);
  });

  it("validates category creation payloads and rejects invalid names, numbers, or Base64 images", async () => {
    const { createCategorySchema } = await import("@/lib/validation");
    const { createSessionToken, PANEL_SESSION_COOKIE } = await import(
      "@/lib/admin-auth"
    );
    const { POST } = await import("@/app/api/admin/categories/route");

    expect(createCategorySchema.safeParse({ name: "   " }).success).toBe(false);
    expect(
      createCategorySchema.safeParse({ name: "Valid", categoryNumber: 0 })
        .success,
    ).toBe(false);
    expect(
      createCategorySchema.safeParse({ name: "Valid", categoryNumber: -5 })
        .success,
    ).toBe(false);
    expect(
      createCategorySchema.safeParse({ name: "Valid", categoryNumber: 10.5 })
        .success,
    ).toBe(false);

    const token = await createSessionToken(
      "super-admin",
      "superadmin@spicecraft.in",
      300,
    );
    const base64Req = new NextRequest(
      "http://localhost:3000/api/admin/categories",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${PANEL_SESSION_COOKIE}=${token}`,
        },
        body: JSON.stringify({
          name: "Invalid Base64 Cat",
          imageUrl: "data:image/png;base64,AAAA",
        }),
      },
    );
    const base64Res = await POST(base64Req);
    expect(base64Res.status).toBe(400);
  });
});
