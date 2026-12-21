import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  PANEL_SESSION_COOKIE,
  createSessionToken,
  requirePanelSession,
  verifySessionToken,
} from "@/lib/admin-auth";

const TEST_SECRET = "test-strong-secret-for-vitest-0123456789abcdef";

function makeRequestWithCookie(token?: string): NextRequest {
  const headers = new Headers();
  if (token) {
    headers.set("cookie", `${PANEL_SESSION_COOKIE}=${token}`);
  }
  return new NextRequest("http://localhost:3000/api/admin/orders", { headers });
}

describe("admin-auth session tokens", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("ADMIN_AUTH_SECRET", TEST_SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("creates and verifies a valid admin session token", async () => {
    const token = await createSessionToken("admin", "admin@spicecraft.in", 300);
    const verified = await verifySessionToken(token);

    expect(verified).not.toBeNull();
    expect(verified?.role).toBe("admin");
    expect(verified?.email).toBe("admin@spicecraft.in");
  });

  it("rejects tampered signatures and malformed tokens", async () => {
    const token = await createSessionToken(
      "admin",
      "admin@spicecraft.in",
      300,
    );
    const [payload] = token.split(".");
    const tamperedSig = `${payload}.invalidsignature`;

    expect(await verifySessionToken(tamperedSig)).toBeNull();
    expect(await verifySessionToken("not-a-token")).toBeNull();
    expect(await verifySessionToken("")).toBeNull();
    expect(await verifySessionToken(null)).toBeNull();
  });

  it("rejects tokens signed with a different secret", async () => {
    const token = await createSessionToken(
      "super-admin",
      "superadmin@spicecraft.in",
      300,
    );
    vi.stubEnv("ADMIN_AUTH_SECRET", "different-secret-9876543210fedcba");

    expect(await verifySessionToken(token)).toBeNull();
  });

  it("rejects expired tokens", async () => {
    const expiredToken = await createSessionToken(
      "super-admin",
      "superadmin@spicecraft.in",
      -10,
    );
    expect(await verifySessionToken(expiredToken)).toBeNull();
  });

  it("refuses to sign tokens in production without a strong secret", async () => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("ADMIN_AUTH_SECRET", "");

    await expect(
      createSessionToken("super-admin", "superadmin@spicecraft.in"),
    ).rejects.toThrow("ADMIN_AUTH_SECRET");
  });
});

describe("requirePanelSession", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("ADMIN_AUTH_SECRET", TEST_SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 401 when session cookie is missing", async () => {
    const result = await requirePanelSession(makeRequestWithCookie(), [
      "super-admin",
      "admin",
    ]);

    expect(result.session).toBeUndefined();
    expect(result.response?.status).toBe(401);
  });

  it("returns 403 when admin accesses a super-admin-only route", async () => {
    const token = await createSessionToken("admin", "admin@spicecraft.in", 300);
    const result = await requirePanelSession(makeRequestWithCookie(token), [
      "super-admin",
    ]);

    expect(result.session).toBeUndefined();
    expect(result.response?.status).toBe(403);
  });

  it("allows super-admin on super-admin routes", async () => {
    const token = await createSessionToken(
      "super-admin",
      "superadmin@spicecraft.in",
      300,
    );
    const result = await requirePanelSession(makeRequestWithCookie(token), [
      "super-admin",
    ]);

    expect(result.response).toBeUndefined();
    expect(result.session?.role).toBe("super-admin");
  });
});
