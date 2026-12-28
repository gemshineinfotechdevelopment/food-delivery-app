import { connection, NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import {
  createCoupon,
  deleteCoupon,
  listCoupons,
  updateCoupon,
} from "@/lib/coupon-store";
import {
  createCouponSchema,
  parseRequestBody,
  updateCouponSchema,
} from "@/lib/validation";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;

  return NextResponse.json({ coupons: await listCoupons() });
}

export async function POST(request: NextRequest) {
  const auth = await requirePanelSession(request, ["super-admin"]);
  if (auth.response) return auth.response;

  try {
    const parsed = await parseRequestBody(request, createCouponSchema, {
      invalidJsonError: "Invalid coupon payload.",
    });
    if (!parsed.ok) return parsed.response;

    const result = await createCoupon(parsed.data);
    if (result.error || !result.coupon) {
      return NextResponse.json(
        { error: result.error ?? "Failed to create coupon." },
        { status: result.status ?? 400 },
      );
    }

    return NextResponse.json({ coupon: result.coupon }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Invalid coupon payload." },
      { status: 400 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requirePanelSession(request, ["super-admin"]);
  if (auth.response) return auth.response;

  try {
    const parsed = await parseRequestBody(request, updateCouponSchema, {
      invalidJsonError: "Invalid coupon payload.",
    });
    if (!parsed.ok) return parsed.response;

    const { id, ...patch } = parsed.data;
    const result = await updateCoupon(id, patch);
    if (result.error || !result.coupon) {
      return NextResponse.json(
        { error: result.error ?? "Failed to update coupon." },
        { status: result.status ?? 400 },
      );
    }

    return NextResponse.json({ coupon: result.coupon });
  } catch {
    return NextResponse.json(
      { error: "Invalid coupon payload." },
      { status: 400 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requirePanelSession(request, ["super-admin"]);
  if (auth.response) return auth.response;

  const id = (request.nextUrl.searchParams.get("id") ?? "").trim();
  if (!id) {
    return NextResponse.json(
      { error: "Coupon id is required." },
      { status: 400 },
    );
  }

  const deleted = await deleteCoupon(id);
  if (!deleted) {
    return NextResponse.json({ error: "Coupon not found." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
