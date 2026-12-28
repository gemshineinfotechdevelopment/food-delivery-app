import { connection, NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from "@/lib/admin-store";
import { deleteStoredProductImage, isDataUrl } from "@/lib/image-storage";
import {
  createCategorySchema,
  parseRequestBody,
  updateCategorySchema,
} from "@/lib/validation";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;
  return NextResponse.json({ categories: await listCategories() });
}

export async function POST(request: NextRequest) {
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;
  try {
    const parsed = await parseRequestBody(request, createCategorySchema, {
      invalidJsonError: "Invalid request payload.",
    });
    if (!parsed.ok) return parsed.response;

    const {
      name,
      categoryNumber,
      subtitle = "",
      imageUrl = "",
      isActive,
    } = parsed.data;
    if (isDataUrl(imageUrl)) {
      return NextResponse.json(
        { error: "Base64 image data is not allowed. Please upload an image file." },
        { status: 400 },
      );
    }
    const mealTimeIds =
      parsed.data.mealTimeIds ?? parsed.data.meal_time_ids;
    const mealTimes = parsed.data.mealTimes;

    const created = await createCategory({
      name,
      categoryNumber,
      subtitle: subtitle || "Freshly curated dishes",
      imageUrl:
        imageUrl ||
        "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=400&q=80",
      mealTimeIds,
      mealTimes,
      isActive,
    });

    return NextResponse.json({ category: created }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Invalid request payload.";
    return NextResponse.json(
      { error: message },
      { status: message.includes("already assigned") ? 409 : 400 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;
  const { session } = auth;
  try {
    const parsed = await parseRequestBody(request, updateCategorySchema, {
      invalidJsonError: "Invalid request payload.",
    });
    if (!parsed.ok) return parsed.response;

    const body = parsed.data;
    const id = body.id;

    const isAvailabilityOnly =
      body.isActive !== undefined &&
      body.name === undefined &&
      body.categoryNumber === undefined &&
      body.subtitle === undefined &&
      body.imageUrl === undefined &&
      body.mealTimeIds === undefined &&
      body.meal_time_ids === undefined &&
      body.mealTimes === undefined;

    if (session.role !== "super-admin" && !isAvailabilityOnly) {
      return NextResponse.json(
        { error: "Only Super Admin can edit category details." },
        { status: 403 },
      );
    }

    const mealTimeIds = body.mealTimeIds ?? body.meal_time_ids;
    const mealTimes = body.mealTimes;

    if (body.imageUrl !== undefined && isDataUrl(body.imageUrl)) {
      return NextResponse.json(
        { error: "Base64 image data is not allowed. Please upload an image file." },
        { status: 400 },
      );
    }

    const existingCategory =
      body.imageUrl !== undefined
        ? (await listCategories()).find((c) => c.id === id)
        : undefined;

    const updated = await updateCategory(id, {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.categoryNumber !== undefined
        ? { categoryNumber: body.categoryNumber }
        : {}),
      ...(body.subtitle !== undefined ? { subtitle: body.subtitle } : {}),
      ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl } : {}),
      ...(mealTimeIds !== undefined ? { mealTimeIds } : {}),
      ...(mealTimes !== undefined ? { mealTimes } : {}),
      ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Category not found." },
        { status: 404 },
      );
    }
    if (
      existingCategory &&
      body.imageUrl !== undefined &&
      existingCategory.imageUrl !== updated.imageUrl
    ) {
      await deleteStoredProductImage(existingCategory.imageUrl);
    }
    return NextResponse.json({ category: updated });
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Invalid request payload.";
    return NextResponse.json(
      { error: message },
      { status: message.includes("already assigned") ? 409 : 400 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requirePanelSession(request, ["super-admin"]);
  if (auth.response) return auth.response;
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json(
      { error: "Category id is required." },
      { status: 400 },
    );
  }
  const existingCategory = (await listCategories()).find((c) => c.id === id);
  const removed = await deleteCategory(id);
  if (!removed) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }
  if (existingCategory) {
    await deleteStoredProductImage(existingCategory.imageUrl);
  }
  return NextResponse.json({ deleted: true });
}
