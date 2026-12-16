import { NextRequest, NextResponse } from "next/server";

import { createAuthenticatedSessionResponse } from "@/lib/admin-auth";
import { authenticatePanelUser } from "@/lib/admin-users-store";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const email = typeof body.email === "string" ? body.email : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email.trim() || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 },
      );
    }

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
