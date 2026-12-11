"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { AdminShell } from "@/components/AdminShell";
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

export default function DashboardPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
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
    return () => {
      active = false;
    };
  }, []);

  return (
    <AdminShell
      title="Dashboard"
      subtitle="Live overview of SpiceCraft Kitchen orders, categories, and menu items"
    >
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <p className="kpi-label">Total Revenue</p>
            <p className="kpi-value">
              {loading ? "—" : `₹${data?.metrics.totalRevenue ?? 0}`}
            </p>
            <p className="kpi-meta">From {data?.metrics.totalOrders ?? 0} orders</p>
          </div>
          <div className="kpi-icon">
            <DashboardIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Active Orders</p>
            <p className="kpi-value">
              {loading ? "—" : data?.metrics.activeOrders ?? 0}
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
              {loading ? "—" : data?.metrics.totalFoods ?? 0}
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
              {loading ? "—" : data?.metrics.totalCategories ?? 0}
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
              <p className="card-subtitle">Latest kitchen orders &amp; payment status</p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className="badge-red">
                {data?.recentOrders.length ?? 0} Orders
              </span>
              <Link href="/orders" className="btn-outline">
                View All
              </Link>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(data?.recentOrders ?? []).map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.id}</strong>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{order.customerName}</div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                        {order.customerPhone}
                      </div>
                    </td>
                    <td style={{ maxWidth: 240 }}>{order.itemsSummary}</td>
                    <td>
                      <strong>₹{Math.round(order.totalAmount)}</strong>
                    </td>
                    <td>
                      <span
                        className={
                          order.status === "delivered"
                            ? "badge-white"
                            : "badge-solid-red"
                        }
                      >
                        {order.status === "preparing"
                          ? "Preparing"
                          : order.status === "delivered"
                            ? "Delivered"
                            : order.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {!loading && (data?.recentOrders.length ?? 0) === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                      No orders placed yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Recently Added Products</h3>
            <p className="card-subtitle">
              Newest products published to the customer menu
            </p>
          </div>
          <Link href="/products" className="btn-primary">
            View Product Page
          </Link>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Type</th>
                <th>Prep Time</th>
                <th>Price</th>
                <th>Availability</th>
              </tr>
            </thead>
            <tbody>
              {(data?.recentFoods ?? []).map((food) => (
                <tr key={food.id}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={food.imageUrl}
                        alt={food.name}
                        className="thumb-img"
                      />
                      <div>
                        <div style={{ fontWeight: 700 }}>{food.name}</div>
                        <div
                          style={{
                            fontSize: 12,
                            color: "var(--text-muted)",
                            maxWidth: 280,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {food.description}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="badge-red">{food.category}</span>
                  </td>
                  <td>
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
                  <td>{food.prepTime}</td>
                  <td>
                    <strong>₹{food.price}</strong>
                  </td>
                  <td>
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
