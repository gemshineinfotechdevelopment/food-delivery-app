import { connection, NextRequest, NextResponse } from "next/server";

import {
  createFood,
  deleteFood,
  listFoods,
  updateFood,
} from "@/lib/admin-store";

export async function GET() {
  await connection();
  return NextResponse.json({ foods: listFoods() });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const description =
      typeof body.description === "string" ? body.description.trim() : "";
    const category =
      typeof body.category === "string" ? body.category.trim() : "";
    const price = Number(body.price);
    const originalPriceRaw =
      body.originalPrice !== undefined && body.originalPrice !== ""
        ? Number(body.originalPrice)
        : undefined;

    if (!name || !category || !Number.isFinite(price) || price <= 0) {
      return NextResponse.json(
        { error: "Dish name, category, and a valid price are required." },
        { status: 400 },
      );
    }

    const created = createFood({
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
      category,
      isVeg: Boolean(body.isVeg),
      imageUrl:
        typeof body.imageUrl === "string" && body.imageUrl.trim()
          ? body.imageUrl.trim()
          : "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80",
      prepTime:
        typeof body.prepTime === "string" && body.prepTime.trim()
          ? body.prepTime.trim()
          : "20 mins",
      badge: typeof body.badge === "string" ? body.badge : undefined,
      isAvailable:
        typeof body.isAvailable === "boolean" ? body.isAvailable : true,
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
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) {
      return NextResponse.json(
        { error: "Food id is required." },
        { status: 400 },
      );
    }

    const updated = updateFood(id, {
      ...(typeof body.isAvailable === "boolean"
        ? { isAvailable: body.isAvailable }
        : {}),
      ...(typeof body.isPopular === "boolean"
        ? { isPopular: body.isPopular }
        : {}),
      ...(typeof body.price === "number" && body.price > 0
        ? { price: body.price }
        : {}),
      ...(typeof body.name === "string" ? { name: body.name.trim() } : {}),
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Food item not found." },
        { status: 404 },
      );
    }
    return NextResponse.json({ food: updated });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json(
      { error: "Food id is required." },
      { status: 400 },
    );
  }
  const removed = deleteFood(id);
  if (!removed) {
    return NextResponse.json(
      { error: "Food item not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ deleted: true });
}
