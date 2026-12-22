"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { AdminShell, type PanelRole } from "@/components/AdminShell";
import { PaginationBar } from "@/components/PaginationBar";
import {
  CategoriesIcon,
  DashboardIcon,
  FoodIcon,
  SettingsIcon,
} from "@/components/Icons";
import type {
  AdminFoodItem,
  AdminOrderSummary,
  AdminSettings,
} from "@/lib/admin-types";

interface OverviewResponse {
  metrics: {
    totalRevenue: number;
    totalOrders: number;
    activeOrders: number;
    totalFoods: number;
    availableFoods: number;
    totalCategories: number;
    activeCategories: number;
  };
  recentOrders: AdminOrderSummary[];
  recentFoods: AdminFoodItem[];
  settings: AdminSettings;
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  placed: "Order Placed",
  confirmed: "Confirmed",
  preparing: "Preparing",
  outForDelivery: "Out for Delivery",
  delivered: "Delivered",
};

const RECENT_ORDERS_PAGE_SIZE = 10;

export function DashboardView({ role = "super-admin" }: { role?: PanelRole }) {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [ordersPage, setOrdersPage] = useState(1);

  const isSuperAdmin = role === "super-admin";
  const ordersHref = isSuperAdmin ? "/orders" : "/admin/orders";
  const productsHref = isSuperAdmin ? "/products" : "/admin/products";

  useEffect(() => {
    let active = true;
    const loadOverview = () => {
      fetch("/api/admin/overview")
        .then((res) => res.json())
        .then((json: OverviewResponse) => {
          if (active) {
            setData(json);
            setLoading(false);
          }
        })
        .catch(() => {
          if (active) setLoading(false);
        });
    };

    loadOverview();
    window.addEventListener("spicecraft:new-order", loadOverview);

    return () => {
      active = false;
      window.removeEventListener("spicecraft:new-order", loadOverview);
    };
  }, []);

  const recentOrders = data?.recentOrders ?? [];
  const totalOrderPages = Math.max(
    1,
    Math.ceil(recentOrders.length / RECENT_ORDERS_PAGE_SIZE),
  );
  const safeOrdersPage = Math.min(ordersPage, totalOrderPages);
  const paginatedRecentOrders = recentOrders.slice(
    (safeOrdersPage - 1) * RECENT_ORDERS_PAGE_SIZE,
    safeOrdersPage * RECENT_ORDERS_PAGE_SIZE,
  );

  return (
    <AdminShell
      role={role}
      title="Dashboard"
      subtitle={
        isSuperAdmin
          ? "Live overview of SpiceCraft Kitchen revenue, orders, categories, and menu items"
          : "Live overview of SpiceCraft Kitchen orders, categories, and menu items"
      }
    >
      <div
        className={isSuperAdmin ? "kpi-grid" : "kpi-grid kpi-grid-3"}
      >
        {isSuperAdmin && (
          <div className="kpi-card">
            <div>
              <p className="kpi-label">Total Revenue</p>
              <p className="kpi-value">
                {loading
                  ? "—"
                  : `₹${Math.round(data?.metrics.totalRevenue ?? 0).toLocaleString("en-IN")}`}
              </p>
              <p className="kpi-meta">
                From {data?.metrics.totalOrders ?? 0} orders
              </p>
            </div>
            <div className="kpi-icon">
              <DashboardIcon />
            </div>
          </div>
        )}

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Active Orders</p>
            <p className="kpi-value">
              {loading ? "—" : (data?.metrics.activeOrders ?? 0)}
            </p>
            <p className="kpi-meta">
              {data?.settings.acceptingOrders
                ? "Accepting new orders"
                : "Orders paused"}
            </p>
          </div>
          <div className="kpi-icon">
            <SettingsIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Products</p>
            <p className="kpi-value">
              {loading ? "—" : (data?.metrics.totalFoods ?? 0)}
            </p>
            <p className="kpi-meta">
              {data?.metrics.availableFoods ?? 0} available now
            </p>
          </div>
          <div className="kpi-icon">
            <FoodIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Categories</p>
            <p className="kpi-value">
              {loading ? "—" : (data?.metrics.totalCategories ?? 0)}
            </p>
            <p className="kpi-meta">
              {data?.metrics.activeCategories ?? 0} active on menu
            </p>
          </div>
          <div className="kpi-icon">
            <CategoriesIcon />
          </div>
        </div>
      </div>

      <section className="card" style={{ marginBottom: 22 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">Recent Orders</h3>
            <p className="card-subtitle">
              Latest kitchen orders &amp; order stage
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="badge-red">
              {data?.recentOrders.length ?? 0} Orders
            </span>
            <Link href={ordersHref} className="btn-outline">
              View All
            </Link>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 120 }}>Order ID</th>
                <th style={{ minWidth: 185 }}>Customer</th>
                <th style={{ minWidth: 260 }}>Items</th>
                {isSuperAdmin && (
                  <th style={{ textAlign: "right", width: 110 }}>Total</th>
                )}
                <th style={{ textAlign: "right", width: 140 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRecentOrders.map((order) => (
                <tr key={order.id}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <strong>{order.id}</strong>
                  </td>
                  <td>
                    <div className="table-cell-title">{order.customerName}</div>
                    <div
                      className="table-cell-sub"
                      style={{ whiteSpace: "nowrap" }}
                    >
                      {order.customerPhone}
                    </div>
                  </td>
                  <td style={{ maxWidth: 420 }}>{order.itemsSummary}</td>
                  {isSuperAdmin && (
                    <td
                      style={{
                        textAlign: "right",
                        whiteSpace: "nowrap",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      <strong>
                        ₹{Math.round(order.totalAmount).toLocaleString("en-IN")}
                      </strong>
                    </td>
                  )}
                  <td style={{ textAlign: "right" }}>
                    <span
                      className={
                        order.status === "delivered"
                          ? "badge-white"
                          : "badge-solid-red"
                      }
                    >
                      {ORDER_STATUS_LABELS[order.status] ?? order.status}
                    </span>
                  </td>
                </tr>
              ))}
              {!loading && (data?.recentOrders.length ?? 0) === 0 && (
                <tr>
                  <td
                    colSpan={isSuperAdmin ? 5 : 4}
                    style={{ textAlign: "center", color: "var(--text-muted)" }}
                  >
                    No orders placed yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          currentPage={safeOrdersPage}
          totalPages={totalOrderPages}
          totalItems={recentOrders.length}
          pageSize={RECENT_ORDERS_PAGE_SIZE}
          itemLabel="orders"
          onPageChange={setOrdersPage}
        />
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Recently Added Products</h3>
            <p className="card-subtitle">
              Newest products published to the customer menu
            </p>
          </div>
          <Link href={productsHref} className="btn-primary">
            View Product Page
          </Link>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ minWidth: 260 }}>Product</th>
                <th style={{ minWidth: 135 }}>Category</th>
                <th style={{ width: 115 }}>Type</th>
                <th style={{ width: 120 }}>Prep Time</th>
                <th style={{ textAlign: "right", width: 100 }}>Price</th>
                <th style={{ textAlign: "right", width: 130 }}>Availability</th>
              </tr>
            </thead>
            <tbody>
              {(data?.recentFoods ?? []).map((food) => (
                <tr key={food.id}>
                  <td>
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 12 }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={food.imageUrl}
                        alt={food.name}
                        className="thumb-img"
                      />
                      <div className="table-cell-title">{food.name}</div>
                    </div>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <span className="badge-red">{food.category}</span>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {food.food_type === "veg" || food.isVeg ? (
                      <span className="badge-veg">
                        <span className="diet-symbol diet-symbol-veg">
                          <span className="diet-dot diet-dot-veg" />
                        </span>
                        Veg
                      </span>
                    ) : (
                      <span className="badge-nonveg">
                        <span className="diet-symbol diet-symbol-nonveg">
                          <span className="diet-dot diet-dot-nonveg" />
                        </span>
                        Non-Veg
                      </span>
                    )}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>{food.prepTime}</td>
                  <td
                    style={{
                      textAlign: "right",
                      whiteSpace: "nowrap",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    <strong>₹{food.price}</strong>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <span
                      className={
                        food.isAvailable ? "badge-solid-red" : "badge-white"
                      }
                    >
                      {food.isAvailable ? "In Stock" : "Paused"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </section>
    </AdminShell>
  );
}
