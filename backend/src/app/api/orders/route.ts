import { connection, NextRequest, NextResponse } from "next/server";

import { getRequestPanelSession } from "@/lib/admin-auth";
import {
  createOrder,
  listCategories,
  listFoods,
  listMealTimes,
  listOrders,
} from "@/lib/admin-store";
import { listCoupons } from "@/lib/coupon-store";
import {
  isCustomerBlockedByPhone,
  syncCustomerFromOrder,
} from "@/lib/customer-store";
import {
  validateOrderMealAvailability,
  type OrderItemInput,
} from "@/lib/meal-service";
import { calculateAndValidateOrderPricing } from "@/lib/order-pricing";
import { publishNewOrderNotification } from "@/lib/order-notifications";
import { createOrderSchema, parseRequestBody } from "@/lib/validation";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

export async function GET(request: NextRequest) {
  await connection();
  const phone = (request.nextUrl.searchParams.get("phone") ?? "").trim();
  const rawIds = (request.nextUrl.searchParams.get("ids") ?? "").trim();
  const requestedIds = new Set(
    rawIds
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0),
  );
  const rawDigits = phone.replace(/\D/g, "");
  const normalizedPhoneKey =
    rawDigits.length >= 10 ? rawDigits.slice(-10) : rawDigits;
  const panelSession = await getRequestPanelSession(request, [
    "super-admin",
    "admin",
  ]);

  if (
    !panelSession &&
    normalizedPhoneKey.length < 6 &&
    requestedIds.size === 0
  ) {
    return NextResponse.json(
      { error: "Provide a valid phone number or sign in to list orders." },
      { status: 401 },
    );
  }

  const orders = await listOrders();
  const filtered =
    normalizedPhoneKey.length >= 6 || requestedIds.size > 0
      ? orders.filter((o) => {
          const orderDigits = o.customerPhone.replace(/\D/g, "");
          const orderPhoneKey =
            orderDigits.length >= 10 ? orderDigits.slice(-10) : orderDigits;
          const matchesPhone =
            normalizedPhoneKey.length >= 6 &&
            (orderPhoneKey.includes(normalizedPhoneKey) ||
              normalizedPhoneKey.includes(orderPhoneKey));
          const matchesId = requestedIds.has(o.id);
          return matchesPhone || matchesId;
        })
      : orders;
  return NextResponse.json({ orders: filtered });
}

export async function POST(request: NextRequest) {
  await connection();
  try {
    const parsed = await parseRequestBody(request, createOrderSchema, {
      invalidJsonError: "Invalid JSON order payload.",
    });
    if (!parsed.ok) {
      const cloned = parsed.response.clone();
      void cloned
        .json()
        .then((errBody) => console.warn("[POST /api/orders] 400:", errBody))
        .catch(() => {});
      return parsed.response;
    }

    const {
      id,
      customerName,
      customerPhone,
      customerEmail,
      deliveryAddress,
      itemsSummary: rawItemsSummary,
      totalAmount: clientTotalAmount,
      couponCode,
      paymentMethod,
      orderDate,
      items,
    } = parsed.data;

    if (await isCustomerBlockedByPhone(customerPhone)) {
      return NextResponse.json(
        { error: "Customer account is blocked by the restaurant." },
        { status: 403 },
      );
    }

    // Fetch live products, categories, meal times, and coupons directly from PostgreSQL
    const [foods, categories, mealTimes, coupons] = await Promise.all([
      listFoods(),
      listCategories(),
      listMealTimes(),
      listCoupons(),
    ]);

    // 1. Validate meal availability dynamically in Asia/Kolkata
    const availabilityValidation = validateOrderMealAvailability({
      items: items as OrderItemInput[] | undefined,
      itemsSummary: rawItemsSummary,
      foods,
      mealTimes,
    });
    if (!availabilityValidation.ok) {
      return NextResponse.json(
        {
          error: availabilityValidation.error,
          blockedItems: availabilityValidation.blockedItems,
        },
        { status: 409 },
      );
    }

    // 2. Server-side PostgreSQL price validation (never trust client price/totalAmount)
    const pricing = calculateAndValidateOrderPricing({
      items,
      couponCode,
      clientTotalAmount,
      foods,
      categories,
      coupons,
    });
    if (!pricing.ok) {
      return NextResponse.json(
        {
          error: pricing.error,
          priceMismatch: Boolean(pricing.priceMismatch),
          serverPricing: {
            subtotal: pricing.subtotal,
            deliveryCharge: pricing.deliveryCharge,
            tax: pricing.tax,
            discount: pricing.discount,
            totalAmount: pricing.totalAmount,
          },
          validatedItems: pricing.validatedItems,
        },
        { status: pricing.status },
      );
    }

    // Persist order strictly with the server-calculated PostgreSQL totalAmount
    const order = await createOrder({
      id,
      customerName,
      customerPhone,
      itemsSummary: pricing.itemsSummary || rawItemsSummary,
      totalAmount: pricing.totalAmount,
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

    publishNewOrderNotification(order);

    return NextResponse.json(
      {
        order,
        serverPricing: {
          subtotal: pricing.subtotal,
          deliveryCharge: pricing.deliveryCharge,
          tax: pricing.tax,
          discount: pricing.discount,
          totalAmount: pricing.totalAmount,
        },
        validatedItems: pricing.validatedItems,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("[POST /api/orders]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error && error.message.trim().length > 0
            ? error.message
            : "Failed to process order.",
      },
      { status: 500 },
    );
  }
}
