import { connection, NextRequest, NextResponse } from "next/server";

import { handleUpdateMealSchedule } from "@/lib/meal-controller";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    return handleUpdateMealSchedule(decodeURIComponent(id), body);
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }
}
