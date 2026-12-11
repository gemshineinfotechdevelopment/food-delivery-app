import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "food-delivery-backend",
    message: "SpiceCraft Kitchen Admin & API server is running",
  });
}
