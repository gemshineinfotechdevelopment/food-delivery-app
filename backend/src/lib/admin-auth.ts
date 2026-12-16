import { NextRequest, NextResponse } from "next/server";

export type PanelRole = "super-admin" | "admin";

export interface PanelSessionPayload {
  role: PanelRole;
  email: string;
  exp: number;
}

export const PANEL_SESSION_COOKIE = "sc_panel_session";

const DEV_FALLBACK_SECRET = "spicecraft-kitchen-local-dev-secret-2026";
const PLACEHOLDER_SECRETS = new Set([
  "change-this-secret-in-production",
  DEV_FALLBACK_SECRET,
]);

export function isProductionEnv(): boolean {
  return (
    process.env.NODE_ENV === "production" ||
    process.env.APP_ENV?.trim().toLowerCase() === "production"
  );
}

function getAuthSecret(): string | null {
  const explicit = process.env.ADMIN_AUTH_SECRET?.trim() ?? "";
  if (explicit && !PLACEHOLDER_SECRETS.has(explicit)) {
    return explicit;
  }

  if (isProductionEnv()) {
    return null;
  }

  return (
    explicit ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    DEV_FALLBACK_SECRET
  );
}

export function authenticateCredentials(
  email: string,
  password: string,
): { ok: true; role: PanelRole; email: string } | { ok: false; error: string } {
  if (isProductionEnv()) {
    return {
      ok: false,
      error: "Supabase Auth is required in production.",
    };
  }

  const normalizedEmail = email.trim().toLowerCase();
  const credentials: Record<PanelRole, { email: string; password: string }> = {
    "super-admin": {
      email:
        process.env.SUPER_ADMIN_EMAIL?.trim() || "superadmin@spicecraft.in",
      password: process.env.SUPER_ADMIN_PASSWORD?.trim() || "SuperAdmin@123",
    },
    admin: {
      email: process.env.ADMIN_EMAIL?.trim() || "admin@spicecraft.in",
      password: process.env.ADMIN_PASSWORD?.trim() || "Admin@123",
    },
  };

  for (const role of ["super-admin", "admin"] as const) {
    const account = credentials[role];
    if (
      normalizedEmail === account.email.toLowerCase() &&
      password === account.password
    ) {
      return { ok: true, role, email: account.email };
    }
  }

  return { ok: false, error: "Invalid email or password." };
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + "=".repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function signValue(data: string): Promise<string | null> {
  const secret = getAuthSecret();
  if (!secret) {
    return null;
  }
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(data),
  );
  return toBase64Url(new Uint8Array(sig));
}

export async function createSessionToken(
  role: PanelRole,
  email: string,
  ttlSeconds = 60 * 60 * 24 * 7,
): Promise<string> {
  const payload: PanelSessionPayload = {
    role,
    email,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encodedPayload = toBase64Url(
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  const signature = await signValue(encodedPayload);
  if (!signature) {
    throw new Error(
      "ADMIN_AUTH_SECRET must be set to a strong secret in production.",
    );
  }
  return `${encodedPayload}.${signature}`;
}

export async function verifySessionToken(
  token: string | undefined | null,
): Promise<PanelSessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = await signValue(encodedPayload);
  if (!expectedSig || signature.length !== expectedSig.length) return null;
  let diff = 0;
  for (let i = 0; i < signature.length; i++) {
    diff |= signature.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }
  if (diff !== 0) return null;

  const bytes = fromBase64Url(encodedPayload);
  if (!bytes) return null;

  try {
    const parsed = JSON.parse(
      new TextDecoder().decode(bytes),
    ) as PanelSessionPayload;
    if (
      !parsed ||
      (parsed.role !== "super-admin" && parsed.role !== "admin") ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getRequestPanelSession(
  request: NextRequest,
  allowedRoles: PanelRole[] = ["super-admin", "admin"],
): Promise<PanelSessionPayload | null> {
  const token = request.cookies.get(PANEL_SESSION_COOKIE)?.value;
  const verified = await verifySessionToken(token);
  if (!verified || !allowedRoles.includes(verified.role)) {
    return null;
  }
  return verified;
}

export async function requirePanelSession(
  request: NextRequest,
  allowedRoles: PanelRole[] = ["super-admin", "admin"],
): Promise<
  | { session: PanelSessionPayload; response?: undefined }
  | { session?: undefined; response: NextResponse }
> {
  const token = request.cookies.get(PANEL_SESSION_COOKIE)?.value;
  const verified = await verifySessionToken(token);
  if (!verified) {
    return {
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      ),
    };
  }
  if (!allowedRoles.includes(verified.role)) {
    return {
      response: NextResponse.json(
        { error: "Insufficient permissions for this action." },
        { status: 403 },
      ),
    };
  }
  return { session: verified };
}

export async function createAuthenticatedSessionResponse(
  request: NextRequest,
  user: { role: PanelRole; email: string },
): Promise<NextResponse> {
  const token = await createSessionToken(user.role, user.email);
  const response = NextResponse.json({
    authenticated: true,
    role: user.role,
    email: user.email,
    redirectTo: user.role === "super-admin" ? "/" : "/admin",
  });

  const forwardedProto = request.headers.get("x-forwarded-proto") ?? "";
  const isHttps =
    request.nextUrl.protocol === "https:" ||
    forwardedProto.split(",")[0]?.trim() === "https";

  response.cookies.set(PANEL_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
