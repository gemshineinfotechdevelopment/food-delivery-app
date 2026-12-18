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
import {
  updateMealScheduleSchema,
  updateMealStatusSchema,
  validateData,
} from "./validation";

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
  const parsed = validateData(updateMealScheduleSchema, body);
  if (!parsed.ok) return parsed.response;

  const { startTime, endTime, name } = parsed.data;

  const result = await updateMealTime(id, {
    ...(name !== undefined ? { name } : {}),
    startTime: startTime!,
    endTime: endTime!,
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
  const parsed = validateData(updateMealStatusSchema, body);
  if (!parsed.ok) return parsed.response;

  const validated = parsed.data;
  const hasOverride =
    validated.manualOverride !== undefined ||
    validated.manual_override !== undefined;
  const rawOverride = validated.manualOverride ?? validated.manual_override;
  const parsedOverride: MealManualOverride | undefined = hasOverride
    ? parseManualOverride(rawOverride)
    : undefined;

  const nextIsActive =
    typeof validated.isActive === "boolean"
      ? validated.isActive
      : typeof validated.is_enabled === "boolean"
        ? validated.is_enabled
        : undefined;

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
