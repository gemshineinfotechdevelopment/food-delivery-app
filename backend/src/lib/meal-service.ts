import type {
  AdminFoodItem,
  AdminMealTime,
  MealAvailabilityView,
  MealManualOverride,
} from "./admin-types";

export const RESTAURANT_TIMEZONE = "Asia/Kolkata";

export interface IstClock {
  hours: number;
  minutes: number;
  minutesOfDay: number;
  hhmm: string;
  display12h: string;
  timezone: string;
}

export function parseTimeToMinutes(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match) return null;
  return Number.parseInt(match[1], 10) * 60 + Number.parseInt(match[2], 10);
}

export function formatMinutes12h(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hour24 = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
}

export function formatTime12h(value: string): string {
  const mins = parseTimeToMinutes(value);
  if (mins === null) return value;
  return formatMinutes12h(mins);
}

export function parseManualOverride(
  value: unknown,
  fallback: MealManualOverride = "auto",
): MealManualOverride {
  if (typeof value !== "string") return fallback;
  const normalized = value.trim().toLowerCase();
  if (
    normalized === "auto" ||
    normalized === "enabled" ||
    normalized === "disabled"
  ) {
    return normalized;
  }
  return fallback;
}

export function getIstClock(
  now: Date = new Date(),
  overrideIstClock?: boolean,
): IstClock {
  if (overrideIstClock) {
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const minutesOfDay = hours * 60 + minutes;
    return {
      hours,
      minutes,
      minutesOfDay,
      hhmm: `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
      display12h: `${formatMinutes12h(minutesOfDay)} IST`,
      timezone: RESTAURANT_TIMEZONE,
    };
  }

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: RESTAURANT_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const hourPart = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minutePart = parts.find((p) => p.type === "minute")?.value ?? "00";
  const hours = Number.parseInt(hourPart, 10) % 24;
  const minutes = Number.parseInt(minutePart, 10) % 60;
  const minutesOfDay = hours * 60 + minutes;

  return {
    hours,
    minutes,
    minutesOfDay,
    hhmm: `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
    display12h: `${formatMinutes12h(minutesOfDay)} IST`,
    timezone: RESTAURANT_TIMEZONE,
  };
}

export function isWithinScheduleWindow(
  startMinutes: number,
  endMinutes: number,
  currentMinutes: number,
): boolean {
  if (startMinutes === endMinutes) return false;
  if (startMinutes < endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }
  return currentMinutes >= startMinutes || currentMinutes < endMinutes;
}

function expandSegments(
  startMinutes: number,
  endMinutes: number,
): Array<[number, number]> {
  if (startMinutes === endMinutes) return [];
  if (startMinutes < endMinutes) {
    return [[startMinutes, endMinutes]];
  }
  return [
    [startMinutes, 1440],
    [0, endMinutes],
  ];
}

export function doSchedulesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const sA = parseTimeToMinutes(startA);
  const eA = parseTimeToMinutes(endA);
  const sB = parseTimeToMinutes(startB);
  const eB = parseTimeToMinutes(endB);
  if (sA === null || eA === null || sB === null || eB === null) return false;

  const segsA = expandSegments(sA, eA);
  const segsB = expandSegments(sB, eB);
  for (const [a1, a2] of segsA) {
    for (const [b1, b2] of segsB) {
      if (a1 < b2 && b1 < a2) {
        return true;
      }
    }
  }
  return false;
}

export function validateScheduleWindow(
  startTime: string,
  endTime: string,
  existingMeals: AdminMealTime[],
  excludeId?: string,
  checkOverlap = true,
): { error?: string; status?: number } {
  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);
  if (startMins === null || endMins === null) {
    return {
      error: "Invalid time format. Use 24-hour HH:MM (e.g. 07:00, 16:00).",
      status: 400,
    };
  }
  if (startMins === endMins) {
    return {
      error: "Start time and end time cannot be identical.",
      status: 400,
    };
  }

  if (checkOverlap) {
    for (const other of existingMeals) {
      if (excludeId && other.id === excludeId) continue;
      if (!other.isActive || other.manualOverride === "disabled") continue;
      if (
        doSchedulesOverlap(startTime, endTime, other.startTime, other.endTime)
      ) {
        return {
          error: `Schedule overlaps with ${other.name} (${formatTime12h(other.startTime)} – ${formatTime12h(other.endTime)}).`,
          status: 409,
        };
      }
    }
  }

  return {};
}

export function isMealTimeOpenAt(
  mealTime: Pick<
    AdminMealTime,
    "startTime" | "endTime" | "isActive" | "manualOverride"
  >,
  now: Date = new Date(),
  useLocalWallClock = false,
): boolean {
  if (!mealTime.isActive || mealTime.manualOverride === "disabled") {
    return false;
  }
  if (mealTime.manualOverride === "enabled") {
    return true;
  }

  const start = parseTimeToMinutes(mealTime.startTime);
  const end = parseTimeToMinutes(mealTime.endTime);
  if (start === null || end === null || start === end) return false;

  const clock = getIstClock(now, useLocalWallClock);
  return isWithinScheduleWindow(start, end, clock.minutesOfDay);
}

export function buildMealAvailabilityView(
  mealTime: AdminMealTime,
  options?: {
    now?: Date;
    useLocalWallClock?: boolean;
    productCount?: number;
  },
): MealAvailabilityView {
  const start = parseTimeToMinutes(mealTime.startTime) ?? 0;
  const end = parseTimeToMinutes(mealTime.endTime) ?? 0;
  const crossesMidnight = start > end;
  const formattedWindow = `${formatTime12h(mealTime.startTime)} – ${formatTime12h(mealTime.endTime)}`;
  const isAvailableNow = isMealTimeOpenAt(
    mealTime,
    options?.now,
    options?.useLocalWallClock,
  );

  const openLabel = `${formatTime12h(mealTime.startTime)} IST`;
  const closeLabel = `${formatTime12h(mealTime.endTime)} IST`;

  let statusMessage: string;
  if (!mealTime.isActive || mealTime.manualOverride === "disabled") {
    statusMessage = `${mealTime.name} is currently closed (disabled by admin)`;
  } else if (mealTime.manualOverride === "enabled") {
    statusMessage = `${mealTime.name} is available now (manual override)`;
  } else if (isAvailableNow) {
    statusMessage = `${mealTime.name} is available now • Closes at ${closeLabel}`;
  } else {
    statusMessage = `${mealTime.name} is currently closed • Opens at ${openLabel}`;
  }

  return {
    id: mealTime.id,
    name: mealTime.name,
    meal_name: mealTime.name,
    startTime: mealTime.startTime,
    endTime: mealTime.endTime,
    start_time: mealTime.startTime,
    end_time: mealTime.endTime,
    formattedWindow,
    formatted_window: formattedWindow,
    isActive: mealTime.isActive,
    is_enabled: mealTime.isActive,
    manualOverride: mealTime.manualOverride,
    manual_override: mealTime.manualOverride,
    isOpenNow: isAvailableNow,
    is_available_now: isAvailableNow,
    crossesMidnight,
    nextOpenTime: openLabel,
    next_open_time: openLabel,
    nextCloseTime: closeLabel,
    next_close_time: closeLabel,
    statusMessage,
    status_message: statusMessage,
    ...(options?.productCount !== undefined
      ? { productCount: options.productCount }
      : {}),
    createdAt: mealTime.createdAt,
    updatedAt: mealTime.updatedAt,
    created_at: mealTime.createdAt,
    updated_at: mealTime.updatedAt,
  };
}

export interface OrderItemInput {
  foodId?: string;
  id?: string;
  name?: string;
  quantity?: number;
}

export function validateOrderMealAvailability(params: {
  items?: OrderItemInput[];
  itemsSummary: string;
  foods: AdminFoodItem[];
  mealTimes: AdminMealTime[];
  now?: Date;
}): { ok: true } | { ok: false; error: string; blockedItems: string[] } {
  const { items, itemsSummary, foods, mealTimes, now } = params;
  const openMealIds = new Set(
    mealTimes
      .filter((mt) => isMealTimeOpenAt(mt, now))
      .map((mt) => mt.id),
  );
  const mealMap = new Map(mealTimes.map((mt) => [mt.id, mt]));

  const itemsToCheck: { foodId?: string; name: string }[] = [];
  if (Array.isArray(items) && items.length > 0) {
    for (const raw of items) {
      const name = typeof raw.name === "string" ? raw.name.trim() : "";
      const foodId =
        typeof raw.foodId === "string"
          ? raw.foodId.trim()
          : typeof raw.id === "string"
            ? raw.id.trim()
            : undefined;
      if (foodId || name) {
        itemsToCheck.push({ foodId, name });
      }
    }
  } else {
    for (const part of itemsSummary.split(",")) {
      const cleaned = part.replace(/\s*(?:×|x)\s*\d+$/i, "").trim();
      if (cleaned) itemsToCheck.push({ name: cleaned });
    }
  }

  const blockedReasons: string[] = [];
  const blockedItems: string[] = [];

  for (const entry of itemsToCheck) {
    const matchedFood =
      (entry.foodId
        ? foods.find(
            (f) => f.id === entry.foodId || f.productNumber === entry.foodId,
          )
        : undefined) ??
      foods.find(
        (f) => f.name.toLowerCase() === entry.name.trim().toLowerCase(),
      );

    if (!matchedFood) continue;

    if (!matchedFood.isAvailable) {
      blockedItems.push(matchedFood.name);
      blockedReasons.push(`${matchedFood.name} is currently unavailable.`);
      continue;
    }

    if (matchedFood.mealTimeIds.length === 0) continue;

    const isOpen = matchedFood.mealTimeIds.some((mtId) =>
      openMealIds.has(mtId),
    );
    if (!isOpen) {
      const firstMeal = mealMap.get(matchedFood.mealTimeIds[0]);
      const mealName = firstMeal?.name ?? matchedFood.mealTimes[0] ?? "This meal";
      const reason =
        firstMeal && (!firstMeal.isActive || firstMeal.manualOverride === "disabled")
          ? `${mealName} is currently closed (disabled by admin)`
          : firstMeal
            ? `${mealName} is currently closed (opens at ${formatTime12h(firstMeal.startTime)} IST)`
            : `${mealName} is currently closed`;

      blockedItems.push(matchedFood.name);
      blockedReasons.push(`${matchedFood.name} cannot be ordered because ${reason}.`);
    }
  }

  if (blockedReasons.length > 0) {
    return {
      ok: false,
      error: blockedReasons[0],
      blockedItems,
    };
  }

  return { ok: true };
}
