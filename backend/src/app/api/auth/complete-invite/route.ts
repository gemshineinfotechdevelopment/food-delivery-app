import { NextRequest, NextResponse } from "next/server";

import { createAuthenticatedSessionResponse } from "@/lib/admin-auth";
import { completeSupabaseInviteOrRecovery } from "@/lib/admin-users-store";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const accessToken =
      typeof body.accessToken === "string" ? body.accessToken.trim() : "";
    const tokenHash =
      typeof body.tokenHash === "string" ? body.tokenHash.trim() : "";
    const type = typeof body.type === "string" ? body.type.trim() : "invite";
    const password = typeof body.password === "string" ? body.password : "";

    const result = await completeSupabaseInviteOrRecovery({
      accessToken: accessToken || undefined,
      tokenHash: tokenHash || undefined,
      type,
      password,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    return await createAuthenticatedSessionResponse(request, {
      role: result.role,
      email: result.email,
    });
  } catch (error) {
    const message =
      error instanceof Error &&
      error.message.includes("ADMIN_AUTH_SECRET")
        ? error.message
        : "Unable to complete invite setup.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
