import { NextRequest, NextResponse } from "next/server";

import { createAuthenticatedSessionResponse } from "@/lib/admin-auth";
import { completeSupabaseInviteOrRecovery } from "@/lib/admin-users-store";
import { completeInviteSchema, parseRequestBody } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const parsed = await parseRequestBody(request, completeInviteSchema, {
      invalidJsonError: "Unable to complete invite setup.",
    });
    if (!parsed.ok) return parsed.response;

    const { accessToken, tokenHash, type, password } = parsed.data;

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
