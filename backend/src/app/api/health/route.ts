import { connection, NextResponse } from "next/server";

import { getDatabaseHealth } from "@/lib/admin-store";

export async function GET() {
  await connection();
  const db = await getDatabaseHealth();
  return NextResponse.json({
    status: "ok",
    service: "food-delivery-backend",
    env: process.env.APP_ENV ?? "development",
    database: db.provider,
    supabaseConfigured: db.supabaseConfigured,
    tablesReady: db.tablesReady,
    ...(db.hint ? { hint: db.hint } : {}),
    timestamp: new Date().toISOString(),
  });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}
