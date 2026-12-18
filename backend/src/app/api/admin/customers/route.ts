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
import { adminCustomersPatchSchema, parseRequestBody } from "@/lib/validation";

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
    const parsed = await parseRequestBody(request, adminCustomersPatchSchema, {
      invalidJsonError: "Invalid request payload.",
    });
    if (!parsed.ok) return parsed.response;

    const data = parsed.data;

    if (data.action === "update_rules") {
      const rules = await updateCategoryRules({
        regularMinOrders: data.regularMinOrders,
        vipMinOrders: data.vipMinOrders,
        vipMinSpent: data.vipMinSpent,
        inactiveDays: data.inactiveDays,
      });
      const updatedList = await listCustomersWithRules();
      return NextResponse.json({
        rules,
        customers: updatedList.customers,
      });
    }

    if (data.action === "toggle_block") {
      const result = await setCustomerAccountStatus(data.id, data.accountStatus);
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

    const result = await updateCustomerDetails(data.id, {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.email !== undefined ? { email: data.email } : {}),
      ...(data.addresses !== undefined ? { addresses: data.addresses } : {}),
      ...(data.accountStatus !== undefined
        ? { accountStatus: data.accountStatus }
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
