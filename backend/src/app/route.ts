import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "food-delivery-backend",
    message: "Food Delivery Next.js API is running",
  });
}
