import { connection, NextRequest, NextResponse } from "next/server";

import {
  getCustomerProfileByPhone,
  normalizePhoneKey,
  upsertCustomerProfileByPhone,
} from "@/lib/customer-store";

export async function GET(request: NextRequest) {
  await connection();
  const phone = (request.nextUrl.searchParams.get("phone") ?? "").trim();
  const phoneKey = normalizePhoneKey(phone);
  if (phoneKey.replace(/\D/g, "").length < 10) {
    return NextResponse.json(
      { error: "A valid 10-digit mobile number is required." },
      { status: 400 },
    );
  }

  const profile = await getCustomerProfileByPhone(phone);
  return NextResponse.json({
    found: profile.found,
    customer: {
      name: profile.name,
      phone: profile.phone,
      addresses: profile.addresses,
      accountStatus: profile.accountStatus,
    },
  });
}

export async function PUT(request: NextRequest) {
  await connection();
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const phoneKey = normalizePhoneKey(phone);
    if (phoneKey.replace(/\D/g, "").length < 10) {
      return NextResponse.json(
        { error: "A valid 10-digit mobile number is required." },
        { status: 400 },
      );
    }

    const name = typeof body.name === "string" ? body.name.trim() : undefined;
    const addresses = Array.isArray(body.addresses)
      ? body.addresses.filter((v): v is string => typeof v === "string")
      : undefined;

    const saved = await upsertCustomerProfileByPhone({
      phone,
      name,
      addresses,
    });
    return NextResponse.json({ customer: saved });
  } catch {
    return NextResponse.json(
      { error: "Invalid customer profile payload." },
      { status: 400 },
    );
  }
}
