import { connection, NextRequest } from "next/server";

import { handleListMeals } from "@/lib/meal-controller";

export async function GET(request: NextRequest) {
  await connection();
  const atParam = request.nextUrl.searchParams.get("at");
  return handleListMeals(atParam);
}
