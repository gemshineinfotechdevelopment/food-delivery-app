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
import {
  createFoodSchema,
  parseRequestBody,
  updateFoodSchema,
} from "@/lib/validation";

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
    const parsed = await parseRequestBody(request, createFoodSchema, {
      invalidJsonError: "Invalid request payload.",
    });
    if (!parsed.ok) return parsed.response;

    const body = parsed.data;
    const name = body.name;
    const description = body.description;
    const rawCategoryId = body.category_id ?? body.categoryId;
    const rawCategoryName = body.category;
    const price = body.price;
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
        ? (body.mealTimeIds ?? body.meal_time_ids)
        : resolvedCategory.mealTimeIds,
      mealTimes: hasExplicitMealTimes ? body.mealTimes : undefined,
    });
    if (resolvedMealTimes.length === 0) {
      return NextResponse.json(
        { error: "Please select at least one valid meal time." },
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
      imageUrl: body.imageUrl ?? "",
      prepTime: body.prepTime || "20 mins",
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
    const parsed = await parseRequestBody(request, updateFoodSchema, {
      invalidJsonError: "Invalid request payload.",
    });
    if (!parsed.ok) return parsed.response;

    const body = parsed.data;
    const id = body.id;

    const hasAvailabilityField =
      body.isAvailable !== undefined || body.isActive !== undefined;
    const hasOtherFields =
      body.name !== undefined ||
      body.description !== undefined ||
      body.price !== undefined ||
      body.originalPrice !== undefined ||
      body.food_type !== undefined ||
      body.foodType !== undefined ||
      body.category_id !== undefined ||
      body.categoryId !== undefined ||
      body.category !== undefined ||
      body.mealTimeIds !== undefined ||
      body.meal_time_ids !== undefined ||
      body.mealTimes !== undefined ||
      body.imageUrl !== undefined ||
      body.prepTime !== undefined ||
      body.badge !== undefined ||
      body.isPopular !== undefined ||
      body.isBestSeller !== undefined ||
      body.isRecommended !== undefined;
    const isAvailabilityOnly = hasAvailabilityField && !hasOtherFields;

    if (session.role !== "super-admin" && !isAvailabilityOnly) {
      return NextResponse.json(
        { error: "Only Super Admin can edit product details." },
        { status: 403 },
      );
    }

    const patch: UpdateFoodPatch = {};

    if (body.name !== undefined) {
      patch.name = body.name;
    }

    if (body.description !== undefined) {
      patch.description = body.description;
    }

    if (body.price !== undefined) {
      patch.price = body.price;
    }

    if (body.originalPrice !== undefined) {
      if (body.originalPrice === null || body.originalPrice === "") {
        patch.originalPrice = null;
      } else {
        const mrp = Number(body.originalPrice);
        if (Number.isFinite(mrp) && mrp > 0) {
          patch.originalPrice = mrp;
        }
      }
    }

    if (body.food_type !== undefined || body.foodType !== undefined) {
      const parsedFoodType = parseFoodType(body.food_type ?? body.foodType);
      if (!parsedFoodType) {
        return NextResponse.json(
          { error: 'food_type must be "veg" or "non-veg".' },
          { status: 400 },
        );
      }
      patch.food_type = parsedFoodType;
    }

    if (
      body.category_id !== undefined ||
      body.categoryId !== undefined ||
      body.category !== undefined
    ) {
      const resolvedCategory = await resolveCategoryRef({
        categoryId: body.category_id ?? body.categoryId,
        category: body.category,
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
      body.mealTimeIds !== undefined ||
      body.meal_time_ids !== undefined ||
      body.mealTimes !== undefined
    ) {
      const resolvedMealTimes = await resolveMealTimeRefs({
        mealTimeIds: body.mealTimeIds ?? body.meal_time_ids,
        mealTimes: body.mealTimes,
      });
      if (resolvedMealTimes.length === 0) {
        return NextResponse.json(
          { error: "Please select at least one valid meal time." },
          { status: 400 },
        );
      }
      patch.mealTimeIds = resolvedMealTimes.map((mt) => mt.id);
    }

    if (body.imageUrl !== undefined) {
      if (isDataUrl(body.imageUrl)) {
        return NextResponse.json(
          { error: "Base64 image data is not allowed. Please upload an image file." },
          { status: 400 },
        );
      }
      patch.imageUrl = body.imageUrl;
    }

    if (body.prepTime !== undefined) {
      patch.prepTime = body.prepTime || "20 mins";
    }

    if (body.badge !== undefined) {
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
