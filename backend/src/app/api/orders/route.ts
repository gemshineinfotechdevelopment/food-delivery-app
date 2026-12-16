import { connection, NextRequest, NextResponse } from "next/server";

import { getRequestPanelSession } from "@/lib/admin-auth";
import {
  createOrder,
  listFoods,
  listMealTimes,
  listOrders,
} from "@/lib/admin-store";
import {
  isCustomerBlockedByPhone,
  syncCustomerFromOrder,
} from "@/lib/customer-store";
import {
  validateOrderMealAvailability,
  type OrderItemInput,
} from "@/lib/meal-service";

export async function GET(request: NextRequest) {
  await connection();
  const phone = (request.nextUrl.searchParams.get("phone") ?? "").trim();
  const normalizedPhoneDigits = phone.replace(/\D/g, "");
  const panelSession = await getRequestPanelSession(request, [
    "super-admin",
    "admin",
  ]);

  if (!panelSession && normalizedPhoneDigits.length < 6) {
    return NextResponse.json(
      { error: "Provide a valid phone number or sign in to list orders." },
      { status: 401 },
    );
  }

  const orders = await listOrders();
  const filtered = phone
    ? orders.filter((o) =>
        o.customerPhone.replace(/\D/g, "").includes(normalizedPhoneDigits),
      )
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
    const customerEmail =
      typeof body.customerEmail === "string"
        ? body.customerEmail.trim()
        : undefined;
    const deliveryAddress =
      typeof body.deliveryAddress === "string"
        ? body.deliveryAddress.trim()
        : undefined;
    const items = Array.isArray(body.items)
      ? (body.items as OrderItemInput[])
      : undefined;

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

    if (await isCustomerBlockedByPhone(customerPhone)) {
      return NextResponse.json(
        { error: "Customer account is blocked by the restaurant." },
        { status: 403 },
      );
    }

    // Never trust customer-side availability: validate meal availability dynamically in Asia/Kolkata
    const [foods, mealTimes] = await Promise.all([
      listFoods(),
      listMealTimes(),
    ]);
    const validation = validateOrderMealAvailability({
      items,
      itemsSummary,
      foods,
      mealTimes,
    });
    if (!validation.ok) {
      return NextResponse.json(
        {
          error: validation.error,
          blockedItems: validation.blockedItems,
        },
        { status: 409 },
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
      customerEmail,
      deliveryAddress,
    });

    await syncCustomerFromOrder({
      customerName,
      customerPhone,
      customerEmail,
      deliveryAddress,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Invalid order payload." },
      { status: 400 },
    );
  }
}
