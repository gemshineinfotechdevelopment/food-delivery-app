import { connection, NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import { handleUpdateMealSchedule } from "@/lib/meal-controller";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;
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
