import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({
  getSupabaseServerClient: () => null,
  createSupabaseAuthClient: () => null,
  isSupabaseConfigured: () => false,
}));

describe("Authentication — Mobile validation & OTP lifecycle", () => {
  let tempDir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("EXPOSE_DEMO_OTP", "false");
    vi.stubEnv("OTP_HASH_SECRET", "vitest-otp-secret-key-0123456789abcdef");
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sc-auth-test-"));
    cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(tempDir);
  });

  afterEach(async () => {
    const { setOtpDeliveryTransport } = await import("@/lib/otp-store");
    setOtpDeliveryTransport(null);
    vi.unstubAllEnvs();
    cwdSpy.mockRestore();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("accepts valid 10-digit Indian mobile numbers (with or without +91) and dispatches 6-digit OTP", async () => {
    const { issueServerDemoOtp, setOtpDeliveryTransport } = await import(
      "@/lib/otp-store"
    );

    const captured: Array<{ phoneKey: string; otp: string }> = [];
    setOtpDeliveryTransport(({ phoneKey, otp }) => {
      captured.push({ phoneKey, otp });
    });

    const baseTime = Date.parse("2026-12-28T10:00:00.000Z");
    const res = await issueServerDemoOtp({
      rawPhone: "+91 98765 43210",
      nowMs: baseTime,
    });

    expect(res.status).toBe(200);
    expect(res.payload.sent).toBe(true);
    expect(res.payload.phoneKey).toBe("9876543210");
    expect(res.payload.formattedPhone).toBe("+91 98765 43210");
    expect(captured).toHaveLength(1);
    expect(captured[0].otp).toMatch(/^\d{6}$/);
  });

  it("rejects invalid mobile numbers (short, non-numeric, or starting with 0-5)", async () => {
    const { issueServerDemoOtp, verifyServerDemoOtp } = await import(
      "@/lib/otp-store"
    );

    for (const badPhone of ["", "12345", "5876543210", "0123456789", "abcdefghij"]) {
      const sendRes = await issueServerDemoOtp({ rawPhone: badPhone });
      expect(sendRes.status).toBe(400);
      expect(sendRes.payload.sent).toBe(false);

      const verifyRes = await verifyServerDemoOtp({
        rawPhone: badPhone,
        otp: "123456",
      });
      expect(verifyRes.status).toBe(400);
      expect(verifyRes.authenticated).toBe(false);
    }
  });

  it("authenticates user when correct OTP is entered before expiry and resets attempts", async () => {
    const {
      issueServerDemoOtp,
      setOtpDeliveryTransport,
      verifyServerDemoOtp,
    } = await import("@/lib/otp-store");

    let sentOtp = "";
    setOtpDeliveryTransport(({ otp }) => {
      sentOtp = otp;
    });

    const t0 = Date.parse("2026-12-28T10:00:00.000Z");
    await issueServerDemoOtp({ rawPhone: "9876543210", nowMs: t0 });

    const verify = await verifyServerDemoOtp({
      rawPhone: "9876543210",
      otp: sentOtp,
      nowMs: t0 + 30_000,
    });

    expect(verify.status).toBe(200);
    expect(verify.authenticated).toBe(true);
    expect(verify.attemptCount).toBe(0);
    expect(verify.user?.phoneKey).toBe("9876543210");
  });

  it("tracks incorrect OTP attempts and enforces 5-min and 1-hour lockouts", async () => {
    const {
      issueServerDemoOtp,
      setOtpDeliveryTransport,
      verifyServerDemoOtp,
    } = await import("@/lib/otp-store");

    let sentOtp = "";
    setOtpDeliveryTransport(({ otp }) => {
      sentOtp = otp;
    });

    const t0 = Date.parse("2026-12-28T10:00:00.000Z");
    await issueServerDemoOtp({ rawPhone: "9123456789", nowMs: t0 });
    const wrongOtp = sentOtp === "000000" ? "111111" : "000000";

    // Attempts 1..3 show warning without lockout
    for (let i = 1; i <= 3; i += 1) {
      const r = await verifyServerDemoOtp({
        rawPhone: "9123456789",
        otp: wrongOtp,
        nowMs: t0 + i * 1_000,
      });
      expect(r.status).toBe(401);
      expect(r.authenticated).toBe(false);
      expect(r.attemptCount).toBe(i);
      expect(r.locked).toBe(false);
    }

    // Attempt 4 triggers 5-minute lock
    const lock4 = await verifyServerDemoOtp({
      rawPhone: "9123456789",
      otp: wrongOtp,
      nowMs: t0 + 4_000,
    });
    expect(lock4.status).toBe(429);
    expect(lock4.locked).toBe(true);
    expect(lock4.lockRemainingSeconds).toBe(300);

    // Even valid OTP during lock is blocked
    const blockedValid = await verifyServerDemoOtp({
      rawPhone: "9123456789",
      otp: sentOtp,
      nowMs: t0 + 60_000,
    });
    expect(blockedValid.status).toBe(429);
    expect(blockedValid.authenticated).toBe(false);

    // Attempt 5 after 5-minute lock triggers 1-hour lock
    const tAfterShortLock = t0 + 4_000 + 301_000;
    await issueServerDemoOtp({ rawPhone: "9123456789", nowMs: tAfterShortLock });
    const wrongOtp2 = sentOtp === "000000" ? "222222" : "000000";
    const lock5 = await verifyServerDemoOtp({
      rawPhone: "9123456789",
      otp: wrongOtp2,
      nowMs: tAfterShortLock + 1_000,
    });
    expect(lock5.status).toBe(429);
    expect(lock5.locked).toBe(true);
    expect(lock5.lockRemainingSeconds).toBe(3600);
  });

  it("rejects an expired OTP after 2 minutes even when the exact OTP code is entered", async () => {
    const {
      OTP_EXPIRY_MS,
      issueServerDemoOtp,
      setOtpDeliveryTransport,
      verifyServerDemoOtp,
    } = await import("@/lib/otp-store");

    let sentOtp = "";
    setOtpDeliveryTransport(({ otp }) => {
      sentOtp = otp;
    });

    const t0 = Date.parse("2026-12-28T10:00:00.000Z");
    await issueServerDemoOtp({ rawPhone: "9988776655", nowMs: t0 });

    const expiredRes = await verifyServerDemoOtp({
      rawPhone: "9988776655",
      otp: sentOtp,
      nowMs: t0 + OTP_EXPIRY_MS + 1_000,
    });

    expect(expiredRes.status).toBe(410);
    expect(expiredRes.authenticated).toBe(false);
    expect(expiredRes.expired).toBe(true);
  });
});
