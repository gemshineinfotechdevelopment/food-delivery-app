import { connection, NextRequest, NextResponse } from "next/server";

import {
  createMealTime,
  deleteMealTime,
  listFoods,
  listMealTimes,
  updateMealTime,
} from "@/lib/admin-store";

export async function GET() {
  await connection();
  const mealTimes = listMealTimes();
  const foods = listFoods();

  return NextResponse.json({
    mealTimes: mealTimes.map((mt) => ({
      ...mt,
      productCount: foods.filter((f) => f.mealTimeIds.includes(mt.id)).length,
    })),
  });
}

export async function POST(request: NextRequest) {
  await connection();
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = typeof body.name === "string" ? body.name : "";
    const isActive =
      typeof body.isActive === "boolean" ? body.isActive : true;

    const result = createMealTime({ name, isActive });
    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status ?? 400 },
      );
    }

    return NextResponse.json({ mealTime: result.mealTime }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  await connection();
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json(
        { error: "Meal time id is required." },
        { status: 400 },
      );
    }

    const result = updateMealTime(id, {
      ...(typeof body.name === "string" ? { name: body.name } : {}),
      ...(typeof body.isActive === "boolean"
        ? { isActive: body.isActive }
        : {}),
    });

    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status ?? 400 },
      );
    }

    return NextResponse.json({ mealTime: result.mealTime });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }
}

export const PUT = PATCH;

export async function DELETE(request: NextRequest) {
  await connection();
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json(
      { error: "Meal time id is required." },
      { status: 400 },
    );
  }
  const removed = deleteMealTime(id);
  if (!removed) {
    return NextResponse.json(
      { error: "Meal time not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ deleted: true });
}
