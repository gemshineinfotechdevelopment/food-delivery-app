import { connection, NextRequest, NextResponse } from "next/server";

import {
  listCategories,
  listFoods,
  parseFoodType,
} from "@/lib/admin-store";

export async function GET(request: NextRequest) {
  await connection();
  const params = request.nextUrl.searchParams;
  const rawFoodType = params.get("food_type") ?? params.get("foodType") ?? "";
  const categoryId = params.get("category_id") ?? params.get("categoryId") ?? "";
  const category = params.get("category") ?? "";
  const search = params.get("search") ?? "";
  const includeUnavailable = params.get("include_unavailable") === "true";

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

  const products = listFoods({
    categoryId: categoryId || undefined,
    category: category || undefined,
    foodType: foodTypeFilter ?? undefined,
    availableOnly: !includeUnavailable,
    search: search || undefined,
  });

  const categories = listCategories().filter((c) => c.isActive);

  return NextResponse.json({
    products,
    categories,
  });
}
