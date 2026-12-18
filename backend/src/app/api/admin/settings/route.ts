import { connection, NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import { getSettings, updateSettings } from "@/lib/admin-store";
import {
  parseRequestBody,
  restaurantSettingsUpdateSchema,
} from "@/lib/validation";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requirePanelSession(request, ["super-admin"]);
  if (auth.response) return auth.response;
  return NextResponse.json({ settings: await getSettings() });
}

export async function PUT(request: NextRequest) {
  const auth = await requirePanelSession(request, ["super-admin"]);
  if (auth.response) return auth.response;
  try {
    const parsed = await parseRequestBody(
      request,
      restaurantSettingsUpdateSchema,
      { invalidJsonError: "Invalid settings payload." },
    );
    if (!parsed.ok) return parsed.response;

    const updated = await updateSettings(parsed.data);

    return NextResponse.json({ settings: updated });
  } catch {
    return NextResponse.json(
      { error: "Invalid settings payload." },
      { status: 400 },
    );
  }
}
