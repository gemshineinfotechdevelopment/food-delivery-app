import { connection, NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import { listOrders, updateOrderStatus } from "@/lib/admin-store";
import type { OrderStatus } from "@/lib/admin-types";

const ALLOWED_STATUSES = new Set<OrderStatus>([
  "placed",
  "confirmed",
  "preparing",
  "outForDelivery",
  "delivered",
]);

function redactOrdersForRole<T extends { totalAmount: number }>(
  orders: T[],
  role: string,
): T[] {
  if (role !== "admin") return orders;
  return orders.map((order) => ({ ...order, totalAmount: 0 }));
}

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;

  const orders = await listOrders();
  return NextResponse.json({
    orders: redactOrdersForRole(orders, auth.session.role),
  });
}

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await requirePanelSession(request, ["super-admin", "admin"]);
  if (auth.response) return auth.response;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    const status = typeof body.status === "string" ? body.status : "";

    if (!id || !ALLOWED_STATUSES.has(status as OrderStatus)) {
      return NextResponse.json(
        { error: "Valid order id and status are required." },
        { status: 400 },
      );
    }

    const updated = await updateOrderStatus(id, status as OrderStatus);
    if (!updated) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const orders = await listOrders();
    return NextResponse.json({
      order:
        auth.session.role === "admin" ? { ...updated, totalAmount: 0 } : updated,
      orders: redactOrdersForRole(orders, auth.session.role),
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }
}
