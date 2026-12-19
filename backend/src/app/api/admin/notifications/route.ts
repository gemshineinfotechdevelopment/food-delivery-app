import { connection, NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import { listOrders } from "@/lib/admin-store";
import {
  listCustomersWithRules,
  normalizePhoneKey,
} from "@/lib/customer-store";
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

  let notifications = sorted
    .slice(0, limit)
    .map((order) => toOrderNotification(order, auth.session.role));

  try {
    const { customers } = await listCustomersWithRules();
    const byPhone = new Map(
      customers.map((customer) => [normalizePhoneKey(customer.phone), customer]),
    );
    notifications = notifications.map((item) => {
      const matched = byPhone.get(normalizePhoneKey(item.customerPhone));
      if (!matched) return item;
      return {
        ...item,
        ...(item.customerEmail?.trim()
          ? {}
          : matched.email.trim()
            ? { customerEmail: matched.email.trim() }
            : {}),
        ...(item.deliveryAddress?.trim()
          ? {}
          : matched.deliveryAddress.trim()
            ? { deliveryAddress: matched.deliveryAddress.trim() }
            : {}),
      };
    });
  } catch {
    // Keep base notification details if customer enrichment fails.
  }

  return NextResponse.json({
    notifications,
    activeOrderCount: activeOrders.length,
    placedOrderCount: activeOrders.filter((o) => o.status === "placed").length,
    serverTime: new Date().toISOString(),
  });
}
