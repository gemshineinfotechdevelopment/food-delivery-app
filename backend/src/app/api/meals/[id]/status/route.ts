import { connection, NextRequest, NextResponse } from "next/server";

import { handleUpdateMealStatus } from "@/lib/meal-controller";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    return handleUpdateMealStatus(decodeURIComponent(id), body);
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }
}
