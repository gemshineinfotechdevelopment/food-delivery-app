import { NextRequest, NextResponse } from "next/server";

import { verifyServerDemoOtp } from "@/lib/otp-store";
import { parseRequestBody, verifyOtpSchema } from "@/lib/validation";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

export async function POST(request: NextRequest) {
  try {
    const parsed = await parseRequestBody(request, verifyOtpSchema, {
      invalidJsonError: "Invalid request payload.",
      extraErrorFields: { authenticated: false },
    });
    if (!parsed.ok) return parsed.response;

    const result = await verifyServerDemoOtp(parsed.data);

    if (!result.authenticated || !result.user) {
      return NextResponse.json(
        {
          authenticated: false,
          attemptCount: result.attemptCount,
          remainingAttemptsBeforeLock: result.remainingAttemptsBeforeLock,
          locked: result.locked,
          lockedUntil: result.lockedUntil,
          lockRemainingSeconds: result.lockRemainingSeconds,
          expired: Boolean(result.expired),
          serverTime: result.serverTime,
          error: result.error ?? "Incorrect OTP. Please try again.",
        },
        { status: result.status },
      );
    }

    return NextResponse.json({
      authenticated: true,
      isNewUser: Boolean(result.isNewUser),
      attemptCount: 0,
      remainingAttemptsBeforeLock: 4,
      locked: false,
      lockedUntil: null,
      lockRemainingSeconds: 0,
      serverTime: result.serverTime,
      message: result.message,
      user: {
        id: result.user.id,
        phoneKey: result.user.phoneKey,
        phone: result.user.phone,
        name: result.user.name,
        email: result.user.email,
        accountStatus: result.user.accountStatus,
        createdAt: result.user.createdAt,
        updatedAt: result.user.updatedAt,
      },
    });
  } catch {
    return NextResponse.json(
      { authenticated: false, error: "Invalid request payload." },
      { status: 400 },
    );
  }
}
