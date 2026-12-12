import { NextResponse } from "next/server";

import {
  listFoods,
  listMealTimes,
  updateMealTime,
} from "./admin-store";
import {
  buildMealAvailabilityView,
  getIstClock,
  parseManualOverride,
  parseTimeToMinutes,
} from "./meal-service";
import type { MealManualOverride } from "./admin-types";

export async function handleListMeals(atParam?: string | null) {
  const [mealTimes, foods] = await Promise.all([listMealTimes(), listFoods()]);
  const { now, useLocalWallClock } = resolveInspectionClock(atParam);
  const istClock = getIstClock(now, useLocalWallClock);

  const meals = mealTimes.map((mt) =>
    buildMealAvailabilityView(mt, {
      now,
      useLocalWallClock,
      productCount: foods.filter((f) => f.mealTimeIds.includes(mt.id)).length,
    }),
  );

  return NextResponse.json({
    timezone: istClock.timezone,
    serverTimeIst: istClock.display12h,
    serverTime24h: istClock.hhmm,
    meals,
    mealTimes: meals,
  });
}

export async function handleGetMealAvailability(atParam?: string | null) {
  const [mealTimes, foods] = await Promise.all([listMealTimes(), listFoods()]);
  const { now, useLocalWallClock } = resolveInspectionClock(atParam);
  const istClock = getIstClock(now, useLocalWallClock);

  const meals = mealTimes.map((mt) =>
    buildMealAvailabilityView(mt, {
      now,
      useLocalWallClock,
      productCount: foods.filter((f) => f.mealTimeIds.includes(mt.id)).length,
    }),
  );

  const availableMeals = meals.filter((m) => m.is_available_now);
  const unavailableMeals = meals.filter((m) => !m.is_available_now);

  return NextResponse.json({
    timezone: istClock.timezone,
    serverTimeIst: istClock.display12h,
    serverTime24h: istClock.hhmm,
    meals,
    availableMeals,
    unavailableMeals,
    available_meals: availableMeals,
    unavailable_meals: unavailableMeals,
  });
}

export async function handleUpdateMealSchedule(
  id: string,
  body: Record<string, unknown>,
) {
  const startTime =
    typeof body.startTime === "string"
      ? body.startTime
      : typeof body.start_time === "string"
        ? body.start_time
        : undefined;
  const endTime =
    typeof body.endTime === "string"
      ? body.endTime
      : typeof body.end_time === "string"
        ? body.end_time
        : undefined;
  const name =
    typeof body.name === "string"
      ? body.name
      : typeof body.meal_name === "string"
        ? body.meal_name
        : undefined;

  if (!startTime || !endTime) {
    return NextResponse.json(
      { error: "start_time and end_time (HH:MM) are required." },
      { status: 400 },
    );
  }

  const result = await updateMealTime(id, {
    ...(name !== undefined ? { name } : {}),
    startTime,
    endTime,
  });

  if (result.error || !result.mealTime) {
    return NextResponse.json(
      { error: result.error ?? "Unable to update meal schedule." },
      { status: result.status ?? 400 },
    );
  }

  const foods = await listFoods();
  const view = buildMealAvailabilityView(result.mealTime, {
    productCount: foods.filter((f) => f.mealTimeIds.includes(result.mealTime!.id))
      .length,
  });

  return NextResponse.json({
    meal: view,
    mealTime: view,
  });
}

export async function handleUpdateMealStatus(
  id: string,
  body: Record<string, unknown>,
) {
  const hasOverride =
    body.manualOverride !== undefined || body.manual_override !== undefined;
  const rawOverride = body.manualOverride ?? body.manual_override;
  const parsedOverride: MealManualOverride | undefined = hasOverride
    ? parseManualOverride(rawOverride)
    : undefined;

  const hasEnabled =
    typeof body.isActive === "boolean" || typeof body.is_enabled === "boolean";
  const nextIsActive =
    typeof body.isActive === "boolean"
      ? body.isActive
      : typeof body.is_enabled === "boolean"
        ? body.is_enabled
        : undefined;

  if (!hasOverride && !hasEnabled) {
    return NextResponse.json(
      {
        error:
          "Provide manual_override ('auto' | 'enabled' | 'disabled') or is_enabled (boolean).",
      },
      { status: 400 },
    );
  }

  const effectiveIsActive =
    nextIsActive !== undefined
      ? nextIsActive
      : parsedOverride === "disabled"
        ? false
        : parsedOverride === "enabled" || parsedOverride === "auto"
          ? true
          : undefined;

  const effectiveOverride: MealManualOverride | undefined =
    parsedOverride !== undefined
      ? parsedOverride
      : effectiveIsActive === false
        ? "disabled"
        : "auto";

  const result = await updateMealTime(id, {
    ...(effectiveIsActive !== undefined ? { isActive: effectiveIsActive } : {}),
    ...(effectiveOverride !== undefined
      ? { manualOverride: effectiveOverride }
      : {}),
  });

  if (result.error || !result.mealTime) {
    return NextResponse.json(
      { error: result.error ?? "Unable to update meal status." },
      { status: result.status ?? 400 },
    );
  }

  const foods = await listFoods();
  const view = buildMealAvailabilityView(result.mealTime, {
    productCount: foods.filter((f) => f.mealTimeIds.includes(result.mealTime!.id))
      .length,
  });

  return NextResponse.json({
    meal: view,
    mealTime: view,
  });
}

function resolveInspectionClock(atParam?: string | null): {
  now: Date;
  useLocalWallClock: boolean;
} {
  const now = new Date();
  if (!atParam) {
    return { now, useLocalWallClock: false };
  }
  const mins = parseTimeToMinutes(atParam);
  if (mins === null) {
    return { now, useLocalWallClock: false };
  }
  now.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  return { now, useLocalWallClock: true };
}
