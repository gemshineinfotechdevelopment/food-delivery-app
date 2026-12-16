import { connection, NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import {
  createFood,
  deleteFood,
  listFoods,
  parseFoodType,
  resolveCategoryRef,
  resolveMealTimeRefs,
  updateFood,
  type UpdateFoodPatch,
} from "@/lib/admin-store";
import { deleteStoredProductImage, isDataUrl } from "@/lib/image-storage";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;
  const params = request.nextUrl.searchParams;
  const rawFoodType = params.get("food_type") ?? params.get("foodType") ?? "";
  const categoryId = params.get("category_id") ?? params.get("categoryId") ?? "";
  const category = params.get("category") ?? "";
  const mealTimeId =
    params.get("meal_time_id") ?? params.get("mealTimeId") ?? "";
  const mealTime = params.get("meal_time") ?? params.get("mealTime") ?? "";
  const search = params.get("search") ?? "";

  let foodTypeFilter;
  if (rawFoodType && rawFoodType.toLowerCase() !== "all") {
    foodTypeFilter = parseFoodType(rawFoodType);
    if (!foodTypeFilter) {
      return NextResponse.json(
        { error: 'Invalid food_type filter. Allowed values: "veg", "non-veg".' },
        { status: 400 },
      );
    }
  }

  const foods = await listFoods({
    categoryId: categoryId || undefined,
    category: category || undefined,
    foodType: foodTypeFilter ?? undefined,
    mealTimeId: mealTimeId || undefined,
    mealTime: mealTime || undefined,
    search: search || undefined,
  });

  return NextResponse.json({ foods });
}

export async function POST(request: NextRequest) {
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const description =
      typeof body.description === "string" ? body.description.trim() : "";
    const rawCategoryId =
      typeof body.category_id === "string"
        ? body.category_id
        : typeof body.categoryId === "string"
          ? body.categoryId
          : undefined;
    const rawCategoryName =
      typeof body.category === "string" ? body.category : undefined;
    const price = Number(body.price);
    const originalPriceRaw =
      body.originalPrice !== undefined &&
      body.originalPrice !== null &&
      body.originalPrice !== ""
        ? Number(body.originalPrice)
        : undefined;

    const foodType = parseFoodType(body.food_type ?? body.foodType);
    if (!foodType) {
      return NextResponse.json(
        { error: 'food_type is required and must be "veg" or "non-veg".' },
        { status: 400 },
      );
    }

    const resolvedCategory = await resolveCategoryRef({
      categoryId: rawCategoryId,
      category: rawCategoryName,
    });
    if (!resolvedCategory) {
      return NextResponse.json(
        { error: "A valid category_id or category is required." },
        { status: 400 },
      );
    }

    const hasExplicitMealTimes =
      (Array.isArray(body.mealTimeIds) && body.mealTimeIds.length > 0) ||
      (Array.isArray(body.meal_time_ids) && body.meal_time_ids.length > 0) ||
      (Array.isArray(body.mealTimes) && body.mealTimes.length > 0);

    const resolvedMealTimes = await resolveMealTimeRefs({
      mealTimeIds: hasExplicitMealTimes
        ? Array.isArray(body.mealTimeIds)
          ? body.mealTimeIds
          : Array.isArray(body.meal_time_ids)
            ? body.meal_time_ids
            : undefined
        : resolvedCategory.mealTimeIds,
      mealTimes: hasExplicitMealTimes && Array.isArray(body.mealTimes)
        ? body.mealTimes
        : undefined,
    });
    if (resolvedMealTimes.length === 0) {
      return NextResponse.json(
        { error: "Please select at least one valid meal time." },
        { status: 400 },
      );
    }

    if (!name || !Number.isFinite(price) || price <= 0) {
      return NextResponse.json(
        { error: "Product name and a valid selling price are required." },
        { status: 400 },
      );
    }

    if (isDataUrl(body.imageUrl)) {
      return NextResponse.json(
        { error: "Base64 image data is not allowed. Please upload an image file." },
        { status: 400 },
      );
    }

    const created = await createFood({
      name,
      description:
        description || "Freshly prepared by SpiceCraft Kitchen chefs.",
      price,
      originalPrice:
        originalPriceRaw !== undefined &&
        Number.isFinite(originalPriceRaw) &&
        originalPriceRaw > price
          ? originalPriceRaw
          : undefined,
      category_id: resolvedCategory.id,
      food_type: foodType,
      mealTimeIds: resolvedMealTimes.map((mt) => mt.id),
      imageUrl: typeof body.imageUrl === "string" ? body.imageUrl.trim() : "",
      prepTime:
        typeof body.prepTime === "string" && body.prepTime.trim()
          ? body.prepTime.trim()
          : "20 mins",
      badge: typeof body.badge === "string" ? body.badge : undefined,
      isAvailable:
        typeof body.isAvailable === "boolean"
          ? body.isAvailable
          : typeof body.isActive === "boolean"
            ? body.isActive
            : true,
      isPopular: Boolean(body.isPopular),
      isBestSeller: Boolean(body.isBestSeller),
      isRecommended: Boolean(body.isRecommended),
    });

    return NextResponse.json({ food: created }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;
  const { session } = auth;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json(
        { error: "Food id is required." },
        { status: 400 },
      );
    }

    const keys = Object.keys(body).filter((k) => k !== "id");
    const isAvailabilityOnly =
      keys.length > 0 &&
      keys.every((k) => k === "isAvailable" || k === "isActive");

    if (session.role !== "super-admin" && !isAvailabilityOnly) {
      return NextResponse.json(
        { error: "Only Super Admin can edit product details." },
        { status: 403 },
      );
    }

    const patch: UpdateFoodPatch = {};

    if ("name" in body) {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name) {
        return NextResponse.json(
          { error: "Product name cannot be empty." },
          { status: 400 },
        );
      }
      patch.name = name;
    }

    if ("description" in body && typeof body.description === "string") {
      patch.description = body.description.trim();
    }

    if ("price" in body) {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price <= 0) {
        return NextResponse.json(
          { error: "Price must be greater than zero." },
          { status: 400 },
        );
      }
      patch.price = price;
    }

    if ("originalPrice" in body) {
      if (body.originalPrice === null || body.originalPrice === "") {
        patch.originalPrice = null;
      } else {
        const mrp = Number(body.originalPrice);
        if (Number.isFinite(mrp) && mrp > 0) {
          patch.originalPrice = mrp;
        }
      }
    }

    if ("food_type" in body || "foodType" in body) {
      const parsedFoodType = parseFoodType(body.food_type ?? body.foodType);
      if (!parsedFoodType) {
        return NextResponse.json(
          { error: 'food_type must be "veg" or "non-veg".' },
          { status: 400 },
        );
      }
      patch.food_type = parsedFoodType;
    }

    if ("category_id" in body || "categoryId" in body || "category" in body) {
      const resolvedCategory = await resolveCategoryRef({
        categoryId:
          typeof body.category_id === "string"
            ? body.category_id
            : typeof body.categoryId === "string"
              ? body.categoryId
              : undefined,
        category: typeof body.category === "string" ? body.category : undefined,
      });
      if (!resolvedCategory) {
        return NextResponse.json(
          { error: "Selected category does not exist." },
          { status: 400 },
        );
      }
      patch.category_id = resolvedCategory.id;
    }

    if (
      "mealTimeIds" in body ||
      "meal_time_ids" in body ||
      "mealTimes" in body
    ) {
      const resolvedMealTimes = await resolveMealTimeRefs({
        mealTimeIds: Array.isArray(body.mealTimeIds)
          ? body.mealTimeIds
          : Array.isArray(body.meal_time_ids)
            ? body.meal_time_ids
            : undefined,
        mealTimes: Array.isArray(body.mealTimes) ? body.mealTimes : undefined,
      });
      if (resolvedMealTimes.length === 0) {
        return NextResponse.json(
          { error: "Please select at least one valid meal time." },
          { status: 400 },
        );
      }
      patch.mealTimeIds = resolvedMealTimes.map((mt) => mt.id);
    }

    if ("imageUrl" in body && typeof body.imageUrl === "string") {
      if (isDataUrl(body.imageUrl)) {
        return NextResponse.json(
          { error: "Base64 image data is not allowed. Please upload an image file." },
          { status: 400 },
        );
      }
      patch.imageUrl = body.imageUrl.trim();
    }

    if ("prepTime" in body && typeof body.prepTime === "string") {
      patch.prepTime = body.prepTime.trim() || "20 mins";
    }

    if ("badge" in body) {
      patch.badge =
        typeof body.badge === "string" && body.badge.trim()
          ? body.badge.trim()
          : null;
    }

    if (typeof body.isAvailable === "boolean") {
      patch.isAvailable = body.isAvailable;
    } else if (typeof body.isActive === "boolean") {
      patch.isAvailable = body.isActive;
    }
    if (typeof body.isPopular === "boolean") {
      patch.isPopular = body.isPopular;
    }
    if (typeof body.isBestSeller === "boolean") {
      patch.isBestSeller = body.isBestSeller;
    }
    if (typeof body.isRecommended === "boolean") {
      patch.isRecommended = body.isRecommended;
    }

    const existingFood =
      patch.imageUrl !== undefined
        ? (await listFoods()).find((f) => f.id === id)
        : undefined;

    const updated = await updateFood(id, patch);
    if (!updated) {
      return NextResponse.json(
        { error: "Food item not found." },
        { status: 404 },
      );
    }

    if (
      existingFood &&
      patch.imageUrl !== undefined &&
      existingFood.imageUrl !== updated.imageUrl
    ) {
      await deleteStoredProductImage(existingFood.imageUrl);
    }

    return NextResponse.json({ food: updated });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }
}

export const PUT = PATCH;

export async function DELETE(request: NextRequest) {
  const auth = await requirePanelSession(request, ["super-admin"]);
  if (auth.response) return auth.response;
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json(
      { error: "Food id is required." },
      { status: 400 },
    );
  }
  const existingFood = (await listFoods()).find((f) => f.id === id);
  const removed = await deleteFood(id);
  if (!removed) {
    return NextResponse.json(
      { error: "Food item not found." },
      { status: 404 },
    );
  }
  if (existingFood) {
    await deleteStoredProductImage(existingFood.imageUrl);
  }
  return NextResponse.json({ deleted: true });
}
