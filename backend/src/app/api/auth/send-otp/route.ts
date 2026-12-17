import { NextRequest, NextResponse } from "next/server";

import { getOtpSecuritySnapshot, issueServerDemoOtp } from "@/lib/otp-store";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

export async function GET(request: NextRequest) {
  const rawPhone = request.nextUrl.searchParams.get("phone") ?? "";
  const snapshot = await getOtpSecuritySnapshot(rawPhone);
  if (!snapshot) {
    return NextResponse.json(
      { error: "Please enter a valid 10-digit mobile number." },
      { status: 400 },
    );
  }
  return NextResponse.json(snapshot, { status: 200 });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawPhone =
      typeof body.phone === "string"
        ? body.phone
        : typeof body.mobile === "string"
          ? body.mobile
          : typeof body.mobileNumber === "string"
            ? body.mobileNumber
            : "";
    const resend = body.resend === true;

    const { payload, status } = await issueServerDemoOtp({
      rawPhone,
      resend,
    });

    return NextResponse.json(payload, { status });
  } catch {
    return NextResponse.json(
      { sent: false, error: "Invalid request payload." },
      { status: 400 },
    );
  }
}
