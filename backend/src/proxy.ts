import { NextResponse, type NextRequest } from "next/server";

import {
  PANEL_SESSION_COOKIE,
  verifySessionToken,
} from "@/lib/admin-auth";

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;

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
    const hasInviteParams =
      searchParams.has("token_hash") || searchParams.has("code");
    if (session && !hasInviteParams) {
      return applySecurityHeaders(
        NextResponse.redirect(
          new URL(session.role === "admin" ? "/admin" : "/", request.url),
        ),
      );
    }
    return applySecurityHeaders(NextResponse.next());
  }

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    if (searchParams.has("token_hash") || searchParams.has("code")) {
      loginUrl.search = search;
    } else if (pathname !== "/" && pathname !== "/admin") {
      loginUrl.searchParams.set("next", `${pathname}${search}`);
    }
    return applySecurityHeaders(NextResponse.redirect(loginUrl));
  }

  // Regular Admin can only access /admin/* routes
  if (session.role === "admin" && !isAdminPath(pathname)) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/admin", request.url)),
    );
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
