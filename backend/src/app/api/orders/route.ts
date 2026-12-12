import { connection, NextRequest, NextResponse } from "next/server";

import { createOrder, listOrders } from "@/lib/admin-store";

export async function GET(request: NextRequest) {
  await connection();
  const phone = (request.nextUrl.searchParams.get("phone") ?? "").trim();
  const orders = await listOrders();
  const filtered = phone
    ? orders.filter((o) => o.customerPhone.includes(phone))
    : orders;
  return NextResponse.json({ orders: filtered });
}

export async function POST(request: NextRequest) {
  await connection();
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const customerName =
      typeof body.customerName === "string" ? body.customerName.trim() : "";
    const customerPhone =
      typeof body.customerPhone === "string" ? body.customerPhone.trim() : "";
    const itemsSummary =
      typeof body.itemsSummary === "string" ? body.itemsSummary.trim() : "";
    const totalAmount = Number(body.totalAmount);
    const paymentMethod =
      typeof body.paymentMethod === "string"
        ? body.paymentMethod.trim()
        : "Cash on Delivery";
    const id = typeof body.id === "string" ? body.id.trim() : undefined;
    const orderDate =
      typeof body.orderDate === "string" ? body.orderDate.trim() : undefined;

    if (
      !customerName ||
      !customerPhone ||
      !itemsSummary ||
      !Number.isFinite(totalAmount) ||
      totalAmount < 0
    ) {
      return NextResponse.json(
        {
          error:
            "customerName, customerPhone, itemsSummary, and valid totalAmount are required.",
        },
        { status: 400 },
      );
    }

    const order = await createOrder({
      id,
      customerName,
      customerPhone,
      itemsSummary,
      totalAmount,
      paymentMethod,
      orderDate,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Invalid order payload." },
      { status: 400 },
    );
  }
}
