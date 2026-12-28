import { connection, NextResponse } from "next/server";

import { listCoupons } from "@/lib/coupon-store";

export async function GET() {
  await connection();
  const coupons = await listCoupons({ activeOnly: true });
  return NextResponse.json({ coupons });
}
