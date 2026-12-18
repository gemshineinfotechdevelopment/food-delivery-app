import { connection, NextRequest, NextResponse } from "next/server";

import { requirePanelSession } from "@/lib/admin-auth";
import { listOrders, updateOrderStatus } from "@/lib/admin-store";
import type { OrderStatus } from "@/lib/admin-types";
import { parseRequestBody, updateAdminOrderStatusSchema } from "@/lib/validation";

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
    const parsed = await parseRequestBody(request, updateAdminOrderStatusSchema, {
      invalidJsonError: "Invalid request payload.",
    });
    if (!parsed.ok) return parsed.response;

    const { id, status } = parsed.data;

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
