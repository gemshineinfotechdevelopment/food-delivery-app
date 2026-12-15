import { connection, NextRequest, NextResponse } from "next/server";

import { getRequestPanelSession } from "@/lib/admin-auth";
import type {
  CustomerAccountStatus,
  CustomerCategory,
} from "@/lib/admin-types";
import {
  listCustomersWithRules,
  setCustomerAccountStatus,
  updateCategoryRules,
  updateCustomerDetails,
} from "@/lib/customer-store";

export async function GET(request: NextRequest) {
  await connection();
  const session = await getRequestPanelSession(request, ["super-admin"]);
  if (!session) {
    return NextResponse.json(
      { error: "Customers management is restricted to Super Admin." },
      { status: 403 },
    );
  }

  const { customers, rules } = await listCustomersWithRules();
  const params = request.nextUrl.searchParams;
  const search = (params.get("search") ?? "").trim().toLowerCase();
  const category = (params.get("category") ?? "").trim() as
    | ""
    | "all"
    | CustomerCategory;
  const status = (params.get("status") ?? "").trim() as
    | ""
    | "all"
    | CustomerAccountStatus;
  const sort = (params.get("sort") ?? "recent").trim();

  let filtered = customers.filter((customer) => {
    if (category && category !== "all" && customer.category !== category) {
      return false;
    }
    if (status && status !== "all" && customer.accountStatus !== status) {
      return false;
    }
    if (!search) return true;
    return (
      customer.id.toLowerCase().includes(search) ||
      customer.name.toLowerCase().includes(search) ||
      customer.phone.toLowerCase().includes(search) ||
      customer.email.toLowerCase().includes(search)
    );
  });

  if (sort === "orders_desc") {
    filtered = [...filtered].sort((a, b) => b.totalOrders - a.totalOrders);
  } else if (sort === "orders_asc") {
    filtered = [...filtered].sort((a, b) => a.totalOrders - b.totalOrders);
  } else if (sort === "spent_desc") {
    filtered = [...filtered].sort((a, b) => b.totalSpent - a.totalSpent);
  } else if (sort === "spent_asc") {
    filtered = [...filtered].sort((a, b) => a.totalSpent - b.totalSpent);
  }

  return NextResponse.json({
    customers: filtered,
    rules,
  });
}

export async function PATCH(request: NextRequest) {
  await connection();
  const session = await getRequestPanelSession(request, ["super-admin"]);
  if (!session) {
    return NextResponse.json(
      { error: "Customers management is restricted to Super Admin." },
      { status: 403 },
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action : "update_customer";

    if (action === "update_rules") {
      const regularMinOrders = Number(body.regularMinOrders);
      const vipMinOrders = Number(body.vipMinOrders);
      const vipMinSpent = Number(body.vipMinSpent);
      const inactiveDays = Number(body.inactiveDays);

      if (
        !Number.isFinite(regularMinOrders) ||
        regularMinOrders < 1 ||
        !Number.isFinite(vipMinOrders) ||
        vipMinOrders < 1 ||
        !Number.isFinite(vipMinSpent) ||
        vipMinSpent < 0 ||
        !Number.isFinite(inactiveDays) ||
        inactiveDays < 1
      ) {
        return NextResponse.json(
          { error: "Please provide valid positive rule thresholds." },
          { status: 400 },
        );
      }

      const rules = await updateCategoryRules({
        regularMinOrders,
        vipMinOrders,
        vipMinSpent,
        inactiveDays,
      });
      const updatedList = await listCustomersWithRules();
      return NextResponse.json({
        rules,
        customers: updatedList.customers,
      });
    }

    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json(
        { error: "Customer id is required." },
        { status: 400 },
      );
    }

    if (action === "toggle_block") {
      const nextStatus: CustomerAccountStatus =
        body.accountStatus === "blocked" ? "blocked" : "active";
      const result = await setCustomerAccountStatus(id, nextStatus);
      if (result.error) {
        return NextResponse.json(
          { error: result.error },
          { status: result.status ?? 400 },
        );
      }
      const list = await listCustomersWithRules();
      return NextResponse.json({
        customer: result.customer,
        customers: list.customers,
        rules: list.rules,
      });
    }

    const addresses = Array.isArray(body.addresses)
      ? body.addresses.filter((v): v is string => typeof v === "string")
      : undefined;

    const result = await updateCustomerDetails(id, {
      ...(typeof body.name === "string" ? { name: body.name } : {}),
      ...(typeof body.phone === "string" ? { phone: body.phone } : {}),
      ...(typeof body.email === "string" ? { email: body.email } : {}),
      ...(addresses !== undefined ? { addresses } : {}),
      ...(body.accountStatus === "active" || body.accountStatus === "blocked"
        ? { accountStatus: body.accountStatus }
        : {}),
    });

    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status ?? 400 },
      );
    }

    const list = await listCustomersWithRules();
    return NextResponse.json({
      customer: result.customer,
      customers: list.customers,
      rules: list.rules,
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }
}
