import { NextRequest, NextResponse } from "next/server";

import { createAuthenticatedSessionResponse } from "@/lib/admin-auth";
import { authenticatePanelUser } from "@/lib/admin-users-store";
import { adminLoginSchema, parseRequestBody } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const parsed = await parseRequestBody(request, adminLoginSchema, {
      invalidJsonError: "Invalid login payload.",
    });
    if (!parsed.ok) return parsed.response;

    const { email, password } = parsed.data;

    const check = await authenticatePanelUser(email, password);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 401 });
    }

    return await createAuthenticatedSessionResponse(request, {
      role: check.role,
      email: check.email,
    });
  } catch (error) {
    const message =
      error instanceof Error &&
      error.message.includes("ADMIN_AUTH_SECRET")
        ? error.message
        : "Invalid login payload.";
    return NextResponse.json(
      { error: message },
      { status: message.includes("ADMIN_AUTH_SECRET") ? 500 : 400 },
    );
  }
}
