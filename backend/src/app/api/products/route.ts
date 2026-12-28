import { connection, NextRequest, NextResponse } from "next/server";

import {
  listCategories,
  listFoods,
  listMealTimes,
  parseFoodType,
  parseTimeToMinutes,
} from "@/lib/admin-store";
import { listCoupons } from "@/lib/coupon-store";
import { buildMealAvailabilityView, getIstClock } from "@/lib/meal-service";

export async function GET(request: NextRequest) {
  await connection();
  const params = request.nextUrl.searchParams;
  const rawFoodType = params.get("food_type") ?? params.get("foodType") ?? "";
  const categoryId = params.get("category_id") ?? params.get("categoryId") ?? "";
  const category = params.get("category") ?? "";
  const mealTimeId =
    params.get("meal_time_id") ?? params.get("mealTimeId") ?? "";
  const mealTime = params.get("meal_time") ?? params.get("mealTime") ?? "";
  const search = params.get("search") ?? "";
  const includeUnavailable = params.get("include_unavailable") === "true";
  const includeOutOfTime = params.get("include_out_of_time") === "true";

  const atParam = params.get("at") ?? "";
  const now = new Date();
  let useLocalWallClock = false;
  if (atParam) {
    const mins = parseTimeToMinutes(atParam);
    if (mins !== null) {
      now.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
      useLocalWallClock = true;
    }
  }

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

  const [products, allCategories, allMealTimes, activeCoupons] =
    await Promise.all([
      listFoods({
        categoryId: categoryId || undefined,
        category: category || undefined,
        foodType: foodTypeFilter ?? undefined,
        mealTimeId: mealTimeId || undefined,
        mealTime: mealTime || undefined,
        activeMealTimeOnly: !includeOutOfTime,
        now,
        useLocalWallClock,
        availableOnly: !includeUnavailable,
        search: search || undefined,
      }),
      listCategories(),
      listMealTimes(),
      listCoupons({ activeOnly: true }),
    ]);

  const categories = allCategories.filter((c) => c.isActive);
  const istClock = getIstClock(now, useLocalWallClock);
  const mealTimes = allMealTimes.map((mt) =>
    buildMealAvailabilityView(mt, {
      now,
      useLocalWallClock,
    }),
  );
  const activeMealTimes = mealTimes.filter((mt) => mt.is_available_now);

  return NextResponse.json({
    timezone: istClock.timezone,
    serverTimeIst: istClock.display12h,
    products,
    categories,
    mealTimes,
    activeMealTimes,
    coupons: activeCoupons,
  });
}
