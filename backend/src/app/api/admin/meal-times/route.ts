import { connection, NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import {
  createMealTime,
  deleteMealTime,
  listFoods,
  listMealTimes,
  parseManualOverride,
  updateMealTime,
} from "@/lib/admin-store";
import { buildMealAvailabilityView, getIstClock } from "@/lib/meal-service";
import {
  createMealTimeSchema,
  parseRequestBody,
  updateMealTimeSchema,
} from "@/lib/validation";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;

  const [mealTimes, foods] = await Promise.all([listMealTimes(), listFoods()]);
  const istClock = getIstClock();

  return NextResponse.json({
    timezone: istClock.timezone,
    serverTimeIst: istClock.display12h,
    mealTimes: mealTimes.map((mt) =>
      buildMealAvailabilityView(mt, {
        productCount: foods.filter((f) => f.mealTimeIds.includes(mt.id)).length,
      }),
    ),
  });
}

export async function POST(request: NextRequest) {
  await connection();
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;
  try {
    const parsed = await parseRequestBody(request, createMealTimeSchema, {
      invalidJsonError: "Invalid request payload.",
    });
    if (!parsed.ok) return parsed.response;

    const body = parsed.data;
    const name = body.name;
    const startTime = body.startTime ?? body.start_time;
    const endTime = body.endTime ?? body.end_time;
    const isActive = body.isActive;
    const manualOverride =
      body.manualOverride !== undefined || body.manual_override !== undefined
        ? parseManualOverride(body.manualOverride ?? body.manual_override)
        : undefined;

    const result = await createMealTime({
      name,
      startTime,
      endTime,
      isActive,
      manualOverride,
    });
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
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;
  try {
    const parsed = await parseRequestBody(request, updateMealTimeSchema, {
      invalidJsonError: "Invalid request payload.",
    });
    if (!parsed.ok) return parsed.response;

    const body = parsed.data;
    const id = body.id;

    const hasOverride =
      body.manualOverride !== undefined || body.manual_override !== undefined;
    const manualOverride = hasOverride
      ? parseManualOverride(body.manualOverride ?? body.manual_override)
      : undefined;

    const startTime = body.startTime ?? body.start_time;
    const endTime = body.endTime ?? body.end_time;

    const result = await updateMealTime(id, {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(startTime !== undefined ? { startTime } : {}),
      ...(endTime !== undefined ? { endTime } : {}),
      ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      ...(manualOverride !== undefined ? { manualOverride } : {}),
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
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json(
      { error: "Meal time id is required." },
      { status: 400 },
    );
  }
  const removed = await deleteMealTime(id);
  if (!removed) {
    return NextResponse.json(
      { error: "Meal time not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ deleted: true });
}
