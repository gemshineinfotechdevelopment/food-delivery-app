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
  "vitest-integration-secret-catalog-0123456789abcdef012345";

async function loginAndGetCookie(email: string, password: string) {
  const { POST: loginPost } = await import("@/app/api/auth/login/route");
  const req = new NextRequest("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const res = await loginPost(req);
  expect(res.status).toBe(200);
  const token = res.cookies.get("sc_panel_session")?.value;
  expect(token).toBeTruthy();
  return `sc_panel_session=${token}`;
}

describe("Integration: Admin Login -> Category -> Sequential Products -> Public Storefront -> RBAC", () => {
  let tempDir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("ADMIN_AUTH_SECRET", INTEGRATION_SECRET);
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sc-int-catalog-"));
    cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(tempDir);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cwdSpy.mockRestore();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("completes full catalog lifecycle from Super Admin creation to public GET /api/products and Kitchen Admin RBAC", async () => {
    const superCookie = await loginAndGetCookie(
      "superadmin@spicecraft.in",
      "SuperAdmin@123",
    );
    const adminCookie = await loginAndGetCookie(
      "admin@spicecraft.in",
      "Admin@123",
    );

    const { POST: createCategoryPost } = await import(
      "@/app/api/admin/categories/route"
    );
    const { POST: createFoodPost, PATCH: patchFood, DELETE: deleteFood } =
      await import("@/app/api/admin/foods/route");
    const { GET: getPublicProducts } = await import("@/app/api/products/route");

    // 1. Create a new category without specifying number -> auto-assigns next unique multiple of 10
    const catRes = await createCategoryPost(
      new NextRequest("http://localhost:3000/api/admin/categories", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: superCookie,
        },
        body: JSON.stringify({
          name: "Artisanal Mithai",
          subtitle: "Festival sweets",
          mealTimes: ["Dinner"],
        }),
      }),
    );
    expect(catRes.status).toBe(201);
    const catJson = (await catRes.json()) as {
      category: { id: string; categoryNumber: number; name: string };
    };
    const catNum = catJson.category.categoryNumber;
    expect(catNum % 10).toBe(0);

    // 2. Create 11 products sequentially -> verifies transition 109 -> 110 -> 111 (or catNum*10 + 10/11)
    const createdProductIds: string[] = [];
    for (let i = 1; i <= 11; i += 1) {
      const foodRes = await createFoodPost(
        new NextRequest("http://localhost:3000/api/admin/foods", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: superCookie,
          },
          body: JSON.stringify({
            name: `Mithai Box ${i}`,
            price: 150 + i * 10,
            category_id: catJson.category.id,
            food_type: "veg",
            mealTimes: ["Dinner"],
          }),
        }),
      );
      expect(foodRes.status).toBe(201);
      const foodJson = (await foodRes.json()) as {
        food: { id: string; productNumber: string };
      };
      expect(foodJson.food.productNumber).toBe(String(catNum * 10 + i));
      expect(foodJson.food.id).toBe(String(catNum * 10 + i));
      createdProductIds.push(foodJson.food.id);
    }

    // 3. Public storefront API retrieves all 11 items in exact numeric order
    const publicRes = await getPublicProducts(
      new NextRequest(
        `http://localhost:3000/api/products?category_id=${encodeURIComponent(catJson.category.id)}&include_out_of_time=true`,
      ),
    );
    expect(publicRes.status).toBe(200);
    const publicJson = (await publicRes.json()) as {
      products: Array<{ id: string; productNumber: string; name: string }>;
    };
    expect(publicJson.products).toHaveLength(11);
    expect(publicJson.products[9].productNumber).toBe(String(catNum * 10 + 10));
    expect(publicJson.products[10].productNumber).toBe(
      String(catNum * 10 + 11),
    );

    const targetId = createdProductIds[0];

    // 4. Kitchen Admin RBAC: allowed to toggle availability, blocked from price edits or delete
    const toggleRes = await patchFood(
      new NextRequest("http://localhost:3000/api/admin/foods", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: adminCookie },
        body: JSON.stringify({ id: targetId, isAvailable: false }),
      }),
    );
    expect(toggleRes.status).toBe(200);

    const priceEditByAdmin = await patchFood(
      new NextRequest("http://localhost:3000/api/admin/foods", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: adminCookie },
        body: JSON.stringify({ id: targetId, price: 999 }),
      }),
    );
    expect(priceEditByAdmin.status).toBe(403);

    const deleteByAdmin = await deleteFood(
      new NextRequest(
        `http://localhost:3000/api/admin/foods?id=${encodeURIComponent(targetId)}`,
        {
          method: "DELETE",
          headers: { cookie: adminCookie },
        },
      ),
    );
    expect(deleteByAdmin.status).toBe(403);

    // 5. After Kitchen Admin marks unavailable, public catalog (default availableOnly) excludes it
    const publicAvailableOnly = await getPublicProducts(
      new NextRequest(
        `http://localhost:3000/api/products?category_id=${encodeURIComponent(catJson.category.id)}&include_out_of_time=true`,
      ),
    );
    const availableJson = (await publicAvailableOnly.json()) as {
      products: Array<{ id: string }>;
    };
    expect(availableJson.products.some((p) => p.id === targetId)).toBe(false);

    // 6. Super Admin deletes item and confirms permanent removal
    const deleteBySuper = await deleteFood(
      new NextRequest(
        `http://localhost:3000/api/admin/foods?id=${encodeURIComponent(targetId)}`,
        {
          method: "DELETE",
          headers: { cookie: superCookie },
        },
      ),
    );
    expect(deleteBySuper.status).toBe(200);

    const afterDeleteRes = await getPublicProducts(
      new NextRequest(
        `http://localhost:3000/api/products?category_id=${encodeURIComponent(catJson.category.id)}&include_out_of_time=true&include_unavailable=true`,
      ),
    );
    const afterDeleteJson = (await afterDeleteRes.json()) as {
      products: Array<{ id: string }>;
    };
    expect(afterDeleteJson.products).toHaveLength(10);
  });
});
