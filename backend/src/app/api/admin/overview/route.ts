import { connection, NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import { getOverviewData } from "@/lib/admin-store";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;

  const overview = await getOverviewData();
  if (auth.session.role === "admin") {
    return NextResponse.json({
      ...overview,
      metrics: {
        ...overview.metrics,
        totalRevenue: 0,
      },
      recentOrders: overview.recentOrders.map((order) => ({
        ...order,
        totalAmount: 0,
      })),
    });
  }

  return NextResponse.json(overview);
}
