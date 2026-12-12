import { connection, NextRequest } from "next/server";

import { handleGetMealAvailability } from "@/lib/meal-controller";

export async function GET(request: NextRequest) {
  await connection();
  const atParam = request.nextUrl.searchParams.get("at");
  return handleGetMealAvailability(atParam);
}
