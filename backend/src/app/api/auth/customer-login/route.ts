import { NextRequest, NextResponse } from "next/server";

import { authenticateOrCreateCustomerByPhone } from "@/lib/customer-store";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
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

    const result = await authenticateOrCreateCustomerByPhone(rawPhone);
    if (!result.customer) {
      return NextResponse.json(
        { error: result.error ?? "Unable to authenticate mobile number." },
        { status: result.status ?? 400 },
      );
    }

    return NextResponse.json({
      authenticated: true,
      isNewUser: Boolean(result.isNewUser),
      message: result.isNewUser
        ? "Account created and logged in successfully."
        : "Welcome back! Logged in successfully.",
      user: {
        id: result.customer.id,
        phoneKey: result.customer.phoneKey,
        phone: result.customer.phone,
        name: result.customer.name,
        email: result.customer.email,
        accountStatus: result.customer.accountStatus,
        createdAt: result.customer.createdAt,
        updatedAt: result.customer.updatedAt,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }
}
