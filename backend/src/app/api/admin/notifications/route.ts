import { connection, NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import { listOrders } from "@/lib/admin-store";
import { toOrderNotification } from "@/lib/order-notifications";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;

  const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? "15");
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(Math.trunc(limitParam), 1), 50)
    : 15;

  const orders = await listOrders();
  const activeOrders = orders.filter((o) => o.status !== "delivered");
  const sorted = [...activeOrders].sort((a, b) => {
    const timeA = Date.parse(a.createdAt ?? a.orderDate) || 0;
    const timeB = Date.parse(b.createdAt ?? b.orderDate) || 0;
    return timeB - timeA;
  });

  const notifications = sorted
    .slice(0, limit)
    .map((order) => toOrderNotification(order, auth.session.role));

  return NextResponse.json({
    notifications,
    activeOrderCount: activeOrders.length,
    placedOrderCount: activeOrders.filter((o) => o.status === "placed").length,
    serverTime: new Date().toISOString(),
  });
}
