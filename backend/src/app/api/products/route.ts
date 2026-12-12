import { connection, NextRequest, NextResponse } from "next/server";

import {
  isMealTimeOpenNow,
  listCategories,
  listFoods,
  listMealTimes,
  parseFoodType,
  parseTimeToMinutes,
} from "@/lib/admin-store";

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
  if (atParam) {
    const mins = parseTimeToMinutes(atParam);
    if (mins !== null) {
      now.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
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

  const [products, allCategories, allMealTimes] = await Promise.all([
    listFoods({
      categoryId: categoryId || undefined,
      category: category || undefined,
      foodType: foodTypeFilter ?? undefined,
      mealTimeId: mealTimeId || undefined,
      mealTime: mealTime || undefined,
      activeMealTimeOnly: !includeOutOfTime,
      now,
      availableOnly: !includeUnavailable,
      search: search || undefined,
    }),
    listCategories(),
    listMealTimes(),
  ]);

  const categories = allCategories.filter((c) => c.isActive);
  const mealTimes = allMealTimes
    .filter((mt) => mt.isActive)
    .map((mt) => ({
      ...mt,
      isOpenNow: isMealTimeOpenNow(mt, now),
    }));
  const activeMealTimes = mealTimes.filter((mt) => mt.isOpenNow);

  return NextResponse.json({
    products,
    categories,
    mealTimes,
    activeMealTimes,
  });
}
