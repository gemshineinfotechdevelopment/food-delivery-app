import { NextRequest, NextResponse } from "next/server";

import { authenticateOrCreateCustomerByPhone } from "@/lib/customer-store";
import { parseRequestBody, phoneRequestSchema } from "@/lib/validation";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

export async function POST(request: NextRequest) {
  try {
    const parsed = await parseRequestBody(request, phoneRequestSchema, {
      invalidJsonError: "Invalid request payload.",
    });
    if (!parsed.ok) return parsed.response;

    const result = await authenticateOrCreateCustomerByPhone(parsed.data.rawPhone);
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
