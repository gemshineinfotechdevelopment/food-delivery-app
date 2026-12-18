"use client";

import { useCallback, useEffect, useState } from "react";

import { AdminShell, type PanelRole } from "@/components/AdminShell";
import { DashboardIcon, OrdersIcon, SettingsIcon } from "@/components/Icons";
import type { AdminOrderSummary, OrderStatus } from "@/lib/admin-types";

const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: "placed", label: "Order Placed" },
  { value: "confirmed", label: "Confirmed" },
  { value: "preparing", label: "Preparing" },
  { value: "outForDelivery", label: "Out for Delivery" },
  { value: "delivered", label: "Delivered" },
];

const STATUS_LABELS: Record<OrderStatus, string> = {
  placed: "Order Placed",
  confirmed: "Confirmed",
  preparing: "Preparing",
  outForDelivery: "Out for Delivery",
  delivered: "Delivered",
};

export function OrdersView({ role = "super-admin" }: { role?: PanelRole }) {
  const [orders, setOrders] = useState<AdminOrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isSuperAdmin = role === "super-admin";

  const loadOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/orders");
      const json = (await res.json()) as { orders?: AdminOrderSummary[] };
      setOrders(json.orders ?? []);
    } catch {
      setError("Failed to load orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();

    function handleIncomingOrder() {
      void loadOrders();
    }
    window.addEventListener("spicecraft:new-order", handleIncomingOrder);
    const pollTimer = window.setInterval(() => {
      void loadOrders();
    }, 10000);
    return () => {
      window.removeEventListener("spicecraft:new-order", handleIncomingOrder);
      window.clearInterval(pollTimer);
    };
  }, [loadOrders]);

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    setUpdatingId(orderId);
    setNotice(null);
    setError(null);

    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: orderId, status: nextStatus }),
      });
      const json = (await res.json()) as {
        orders?: AdminOrderSummary[];
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Unable to update order status.");
      } else {
        if (json.orders) {
          setOrders(json.orders);
        } else {
          await loadOrders();
        }
        window.dispatchEvent(
          new CustomEvent("spicecraft:order-status-updated", {
            detail: { id: orderId, status: nextStatus },
          }),
        );
        setNotice(
          `Order ${orderId} updated to "${STATUS_LABELS[nextStatus]}".`,
        );
      }
    } catch {
      setError("Network error while updating order status.");
    } finally {
      setUpdatingId(null);
    }
  }

  const totalRevenue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const activeCount = orders.filter((o) => o.status !== "delivered").length;
  const deliveredCount = orders.filter((o) => o.status === "delivered").length;

  const filteredOrders = orders.filter((order) => {
    if (statusFilter !== "all" && order.status !== statusFilter) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      order.id.toLowerCase().includes(q) ||
      order.customerName.toLowerCase().includes(q) ||
      order.customerPhone.toLowerCase().includes(q) ||
      order.itemsSummary.toLowerCase().includes(q)
    );
  });

  return (
    <AdminShell
      role={role}
      title="Orders"
      subtitle="Track incoming customer orders and update live kitchen progress"
    >
      {notice && (
        <div className="alert-banner">
          <span>{notice}</span>
          <button
            type="button"
            className="btn-danger-ghost"
            onClick={() => setNotice(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="alert-banner">
          <span>{error}</span>
          <button
            type="button"
            className="btn-danger-ghost"
            onClick={() => setError(null)}
          >
            Close
          </button>
        </div>
      )}

      <div
        className={isSuperAdmin ? "kpi-grid" : "kpi-grid kpi-grid-3"}
      >
        <div className="kpi-card">
          <div>
            <p className="kpi-label">Total Orders</p>
            <p className="kpi-value">{loading ? "—" : orders.length}</p>
            <p className="kpi-meta">All customer orders</p>
          </div>
          <div className="kpi-icon">
            <OrdersIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Active Orders</p>
            <p className="kpi-value">{loading ? "—" : activeCount}</p>
            <p className="kpi-meta">Currently in progress</p>
          </div>
          <div className="kpi-icon">
            <SettingsIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Delivered</p>
            <p className="kpi-value">{loading ? "—" : deliveredCount}</p>
            <p className="kpi-meta">Completed orders</p>
          </div>
          <div className="kpi-icon">
            <OrdersIcon />
          </div>
        </div>

        {isSuperAdmin && (
          <div className="kpi-card">
            <div>
              <p className="kpi-label">Order Revenue</p>
              <p className="kpi-value">
                {loading ? "—" : `₹${Math.round(totalRevenue)}`}
              </p>
              <p className="kpi-meta">Gross order value</p>
            </div>
            <div className="kpi-icon">
              <DashboardIcon />
            </div>
          </div>
        )}
      </div>

      <section className="card">
        <div className="toolbar">
          <div>
            <h3 className="card-title">
              Customer Orders ({filteredOrders.length})
            </h3>
            <p className="card-subtitle">
              Search by order ID or customer, filter by stage, and update status
            </p>
          </div>

          <div
            className="toolbar-filters"
            style={{ justifyContent: "flex-end" }}
          >
            <input
              className="input"
              style={{ maxWidth: 240 }}
              placeholder="Search order ID, customer, dish..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="select"
              style={{ maxWidth: 185 }}
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | OrderStatus)
              }
            >
              <option value="all">All Statuses</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Payment</th>
                {isSuperAdmin && <th>Total</th>}
                <th>Status</th>
                <th>Update Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <div className="table-cell-title">{order.id}</div>
                    <div className="table-cell-sub">{order.orderDate}</div>
                  </td>
                  <td>
                    <div className="table-cell-title">{order.customerName}</div>
                    <div className="table-cell-sub">{order.customerPhone}</div>
                  </td>
                  <td style={{ maxWidth: 260 }}>{order.itemsSummary}</td>
                  <td>
                    <span className="badge-white">{order.paymentMethod}</span>
                  </td>
                  {isSuperAdmin && (
                    <td>
                      <strong>₹{Math.round(order.totalAmount)}</strong>
                    </td>
                  )}
                  <td>
                    <span
                      className={
                        order.status === "delivered"
                          ? "badge-white"
                          : "badge-solid-red"
                      }
                    >
                      {STATUS_LABELS[order.status]}
                    </span>
                  </td>
                  <td>
                    <select
                      className="select"
                      aria-label={`Update status for ${order.id}`}
                      style={{ minWidth: 160, padding: "7px 10px" }}
                      value={order.status}
                      disabled={updatingId === order.id}
                      onChange={(e) =>
                        handleStatusChange(
                          order.id,
                          e.target.value as OrderStatus,
                        )
                      }
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
              {!loading && filteredOrders.length === 0 && (
                <tr>
                  <td
                    colSpan={isSuperAdmin ? 7 : 6}
                    style={{ textAlign: "center", color: "var(--text-muted)" }}
                  >
                    No orders match your search or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}
