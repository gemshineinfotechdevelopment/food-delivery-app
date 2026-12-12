import { connection, NextResponse } from "next/server";

import { getOverviewData } from "@/lib/admin-store";

export async function GET() {
  await connection();
  return NextResponse.json(await getOverviewData());
}
