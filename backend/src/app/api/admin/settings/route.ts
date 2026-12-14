import { connection, NextRequest, NextResponse } from "next/server";

import { getRequestPanelSession } from "@/lib/admin-auth";
import { getSettings, updateSettings } from "@/lib/admin-store";

export async function GET() {
  await connection();
  return NextResponse.json({ settings: await getSettings() });
}

export async function PUT(request: NextRequest) {
  const session = await getRequestPanelSession(request, ["super-admin"]);
  if (!session) {
    return NextResponse.json(
      { error: "Settings can only be updated by Super Admin." },
      { status: 403 },
    );
  }
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const updated = await updateSettings({
      ...(typeof body.restaurantName === "string"
        ? { restaurantName: body.restaurantName.trim() }
        : {}),
      ...(typeof body.tagline === "string"
        ? { tagline: body.tagline.trim() }
        : {}),
      ...(typeof body.supportPhone === "string"
        ? { supportPhone: body.supportPhone.trim() }
        : {}),
      ...(typeof body.supportEmail === "string"
        ? { supportEmail: body.supportEmail.trim() }
        : {}),
      ...(typeof body.about === "string" ? { about: body.about.trim() } : {}),
      ...(typeof body.deliveryTime === "string"
        ? { deliveryTime: body.deliveryTime.trim() }
        : {}),
      ...(typeof body.freeDeliveryMinOrder === "number"
        ? { freeDeliveryMinOrder: body.freeDeliveryMinOrder }
        : {}),
      ...(typeof body.deliveryFee === "number"
        ? { deliveryFee: body.deliveryFee }
        : {}),
      ...(typeof body.taxPercent === "number"
        ? { taxPercent: body.taxPercent }
        : {}),
      ...(typeof body.acceptingOrders === "boolean"
        ? { acceptingOrders: body.acceptingOrders }
        : {}),
      ...(typeof body.autoConfirmOrders === "boolean"
        ? { autoConfirmOrders: body.autoConfirmOrders }
        : {}),
      ...(typeof body.showUnavailableItems === "boolean"
        ? { showUnavailableItems: body.showUnavailableItems }
        : {}),
    });

    return NextResponse.json({ settings: updated });
  } catch {
    return NextResponse.json(
      { error: "Invalid settings payload." },
      { status: 400 },
    );
  }
}
