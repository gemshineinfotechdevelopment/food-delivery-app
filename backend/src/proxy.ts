import { NextResponse, type NextRequest } from "next/server";

import {
  PANEL_SESSION_COOKIE,
  verifySessionToken,
} from "@/lib/admin-auth";

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const session = await verifySessionToken(
    request.cookies.get(PANEL_SESSION_COOKIE)?.value,
  );

  if (pathname === "/login") {
    if (session) {
      return NextResponse.redirect(
        new URL(session.role === "admin" ? "/admin" : "/", request.url),
      );
    }
    return NextResponse.next();
  }

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/" && pathname !== "/admin") {
      loginUrl.searchParams.set("next", `${pathname}${search}`);
    }
    return NextResponse.redirect(loginUrl);
  }

  // Regular Admin can only access /admin/* routes
  if (session.role === "admin" && !isAdminPath(pathname)) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
