import { NextRequest, NextResponse } from "next/server";

import {
  createSessionToken,
  PANEL_SESSION_COOKIE,
} from "@/lib/admin-auth";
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

    const token = await createSessionToken(check.role, check.email);
    const response = NextResponse.json({
      authenticated: true,
      role: check.role,
      email: check.email,
      redirectTo: check.role === "super-admin" ? "/" : "/admin",
    });

    response.cookies.set(PANEL_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Invalid login payload." },
      { status: 400 },
    );
  }
}
