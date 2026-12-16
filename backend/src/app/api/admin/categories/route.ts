import { connection, NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from "@/lib/admin-store";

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
    const body = (await request.json()) as Record<string, unknown>;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const subtitle =
      typeof body.subtitle === "string" ? body.subtitle.trim() : "";
    const imageUrl =
      typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
    const isActive =
      typeof body.isActive === "boolean" ? body.isActive : true;

    if (!name) {
      return NextResponse.json(
        { error: "Category name is required." },
        { status: 400 },
      );
    }

    const mealTimeIds = Array.isArray(body.mealTimeIds)
      ? body.mealTimeIds.filter((v): v is string => typeof v === "string")
      : Array.isArray(body.meal_time_ids)
        ? body.meal_time_ids.filter((v): v is string => typeof v === "string")
        : undefined;
    const mealTimes = Array.isArray(body.mealTimes)
      ? body.mealTimes.filter((v): v is string => typeof v === "string")
      : undefined;

    const created = await createCategory({
      name,
      subtitle: subtitle || "Freshly curated dishes",
      imageUrl:
        imageUrl ||
        "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=400&q=80",
      mealTimeIds,
      mealTimes,
      isActive,
    });

    return NextResponse.json({ category: created }, { status: 201 });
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
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) {
      return NextResponse.json(
        { error: "Category id is required." },
        { status: 400 },
      );
    }

    const keys = Object.keys(body).filter((k) => k !== "id");
    const isAvailabilityOnly =
      keys.length === 1 && keys[0] === "isActive";

    if (session.role !== "super-admin" && !isAvailabilityOnly) {
      return NextResponse.json(
        { error: "Only Super Admin can edit category details." },
        { status: 403 },
      );
    }

    const mealTimeIds = Array.isArray(body.mealTimeIds)
      ? body.mealTimeIds.filter((v): v is string => typeof v === "string")
      : Array.isArray(body.meal_time_ids)
        ? body.meal_time_ids.filter((v): v is string => typeof v === "string")
        : undefined;
    const mealTimes = Array.isArray(body.mealTimes)
      ? body.mealTimes.filter((v): v is string => typeof v === "string")
      : undefined;

    const updated = await updateCategory(id, {
      ...(typeof body.name === "string" ? { name: body.name } : {}),
      ...(typeof body.subtitle === "string" ? { subtitle: body.subtitle } : {}),
      ...(typeof body.imageUrl === "string" ? { imageUrl: body.imageUrl } : {}),
      ...(mealTimeIds !== undefined ? { mealTimeIds } : {}),
      ...(mealTimes !== undefined ? { mealTimes } : {}),
      ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Category not found." },
        { status: 404 },
      );
    }
    return NextResponse.json({ category: updated });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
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
  const removed = await deleteCategory(id);
  if (!removed) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
