import { connection, NextRequest, NextResponse } from "next/server";

import { getRequestPanelSession } from "@/lib/admin-auth";
import { getSalesReportData, updateOrderStatus } from "@/lib/admin-store";
import type { OrderStatus } from "@/lib/admin-types";

const ALLOWED_STATUSES = new Set<OrderStatus>([
  "placed",
  "confirmed",
  "preparing",
  "outForDelivery",
  "delivered",
]);

export async function GET(request: NextRequest) {
  await connection();
  const session = await getRequestPanelSession(request, ["super-admin"]);
  if (!session) {
    return NextResponse.json(
      { error: "Sales and reports are restricted to Super Admin." },
      { status: 403 },
    );
  }
  return NextResponse.json(await getSalesReportData());
}

export async function PATCH(request: NextRequest) {
  await connection();
  const session = await getRequestPanelSession(request, ["super-admin"]);
  if (!session) {
    return NextResponse.json(
      { error: "Sales and reports are restricted to Super Admin." },
      { status: 403 },
    );
  }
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

    return NextResponse.json({
      order: updated,
      report: await getSalesReportData(),
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }
}
