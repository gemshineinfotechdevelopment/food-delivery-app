import { NextRequest, NextResponse } from "next/server";

import { getOtpSecuritySnapshot, issueServerDemoOtp } from "@/lib/otp-store";
import { parseRequestBody, phoneRequestSchema } from "@/lib/validation";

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
    const parsed = await parseRequestBody(request, phoneRequestSchema, {
      invalidJsonError: "Invalid request payload.",
      extraErrorFields: { sent: false },
    });
    if (!parsed.ok) return parsed.response;

    const { payload, status } = await issueServerDemoOtp(parsed.data);

    return NextResponse.json(payload, { status });
  } catch {
    return NextResponse.json(
      { sent: false, error: "Invalid request payload." },
      { status: 400 },
    );
  }
}
