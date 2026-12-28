"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { AdminShell } from "@/components/AdminShell";
import {
  CategoriesIcon,
  CloseIcon,
  DashboardIcon,
  FoodIcon,
  ReportIcon,
  SalesReportIcon,
} from "@/components/Icons";
import type {
  AdminOrderSummary,
  OrderStatus,
  SalesReportData,
} from "@/lib/admin-types";

const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: "placed", label: "Order Placed" },
  { value: "confirmed", label: "Confirmed" },
  { value: "preparing", label: "Preparing" },
  { value: "outForDelivery", label: "Out for Delivery" },
  { value: "delivered", label: "Delivered" },
];

const PAGE_SIZE = 10;

function formatCurrency(value: number): string {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

export default function SalesPage() {
  const [report, setReport] = useState<SalesReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] =
    useState<AdminOrderSummary | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedOrder) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSelectedOrder(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedOrder]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/sales-report")
      .then((res) => res.json())
      .then((json: SalesReportData) => {
        if (active) {
          setReport(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setFeedback("Unable to load sales data.");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const paymentMethods = useMemo(() => {
    const methods = new Set<string>();
    for (const order of report?.orders ?? []) {
      if (order.paymentMethod) methods.add(order.paymentMethod);
    }
    return Array.from(methods);
  }, [report?.orders]);

  const filteredOrders = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    return (report?.orders ?? []).filter((order) => {
      if (statusFilter !== "all" && order.status !== statusFilter) {
        return false;
      }
      if (paymentFilter !== "all" && order.paymentMethod !== paymentFilter) {
        return false;
      }
      if (!trimmed) return true;
      return (
        order.id.toLowerCase().includes(trimmed) ||
        order.customerName.toLowerCase().includes(trimmed) ||
        order.customerPhone.toLowerCase().includes(trimmed) ||
        order.itemsSummary.toLowerCase().includes(trimmed)
      );
    });
  }, [report?.orders, query, statusFilter, paymentFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, safePage]);

  const filteredRevenue = useMemo(
    () => filteredOrders.reduce((sum, order) => sum + order.totalAmount, 0),
    [filteredOrders],
  );

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    setUpdatingOrderId(orderId);
    setFeedback(null);
    try {
      const response = await fetch("/api/admin/sales-report", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: orderId, status: nextStatus }),
      });
      if (!response.ok) {
        setFeedback("Could not update order status.");
        return;
      }
      const data = (await response.json()) as { report: SalesReportData };
      setReport(data.report);
      setFeedback(`Updated order ${orderId} status.`);
    } catch {
      setFeedback("Network error while updating order status.");
    } finally {
      setUpdatingOrderId(null);
    }
  }

  const summary = report?.summary;

  return (
    <AdminShell
      title="Sales"
      subtitle="Live order sales, revenue summary, and fulfillment status management"
      action={
        <Link href="/report" className="btn-primary">
          <ReportIcon />
          <span>View Report</span>
        </Link>
      }
    >
      {feedback && (
        <div className="alert-banner">
          <span>{feedback}</span>
          <button
            type="button"
            className="btn-outline"
            onClick={() => setFeedback(null)}
            style={{ padding: "4px 10px", fontSize: 12 }}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <p className="kpi-label">Total Sales Revenue</p>
            <p className="kpi-value">
              {loading ? "—" : formatCurrency(summary?.totalRevenue ?? 0)}
            </p>
            <p className="kpi-meta">
              Across {summary?.totalOrders ?? 0} total orders
            </p>
          </div>
          <div className="kpi-icon">
            <SalesReportIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Delivered Sales</p>
            <p className="kpi-value">
              {loading ? "—" : formatCurrency(summary?.deliveredRevenue ?? 0)}
            </p>
            <p className="kpi-meta">
              {summary?.deliveredOrders ?? 0} delivered order(s)
            </p>
          </div>
          <div className="kpi-icon">
            <DashboardIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Average Order Value</p>
            <p className="kpi-value">
              {loading ? "—" : formatCurrency(summary?.averageOrderValue ?? 0)}
            </p>
            <p className="kpi-meta">Per customer checkout</p>
          </div>
          <div className="kpi-icon">
            <FoodIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">In-Progress Sales</p>
            <p className="kpi-value">
              {loading ? "—" : formatCurrency(summary?.pendingRevenue ?? 0)}
            </p>
            <p className="kpi-meta">
              {summary?.pendingOrders ?? 0} active order(s)
            </p>
          </div>
          <div className="kpi-icon">
            <CategoriesIcon />
          </div>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Order Sales List</h3>
            <p className="card-subtitle">
              Showing {filteredOrders.length} order(s) • Filtered total{" "}
              <strong>{formatCurrency(filteredRevenue)}</strong>
            </p>
          </div>
          {(query || statusFilter !== "all" || paymentFilter !== "all") && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setQuery("");
                setStatusFilter("all");
                setPaymentFilter("all");
                setPage(1);
              }}
            >
              Reset Filters
            </button>
          )}
        </div>

        <div className="toolbar">
          <div
            className="toolbar-filters"
            style={{ width: "100%", justifyContent: "space-between" }}
          >
            <input
              type="search"
              className="input"
              placeholder="Search order ID, customer, phone, or dish..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              style={{ flex: "1 1 320px", minWidth: 260, maxWidth: "none" }}
            />
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 10,
              }}
            >
              <select
                className="select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                style={{ width: 175, flex: "0 0 auto" }}
                aria-label="Filter by status"
              >
                <option value="all">All Statuses</option>
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                className="select"
                value={paymentFilter}
                onChange={(e) => {
                  setPaymentFilter(e.target.value);
                  setPage(1);
                }}
                style={{ width: 215, flex: "0 0 auto" }}
                aria-label="Filter by payment method"
              >
                <option value="all">All Payment Methods</option>
                {paymentMethods.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 110 }}>Order ID</th>
                <th style={{ minWidth: 165 }}>Date</th>
                <th style={{ minWidth: 165 }}>Customer</th>
                <th style={{ minWidth: 220 }}>Items Ordered</th>
                <th style={{ minWidth: 175 }}>Payment</th>
                <th style={{ textAlign: "right", width: 115 }}>Amount</th>
                <th style={{ textAlign: "right", width: 175 }}>Status</th>
                <th style={{ textAlign: "right", width: 95 }}>Detail</th>
              </tr>
            </thead>
            <tbody>
              {paginatedOrders.map((order) => (
                <tr key={order.id}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <strong>{order.id}</strong>
                  </td>
                  <td
                    style={{ whiteSpace: "nowrap", color: "var(--text-muted)" }}
                  >
                    {order.orderDate}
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
                  <td style={{ maxWidth: 280 }}>{order.itemsSummary}</td>
                  <td>
                    <span className="badge-white">{order.paymentMethod}</span>
                  </td>
                  <td
                    style={{
                      textAlign: "right",
                      whiteSpace: "nowrap",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    <strong>₹{order.totalAmount.toFixed(2)}</strong>
                  </td>
                  <td>
                    <select
                      className="select"
                      value={order.status}
                      disabled={updatingOrderId === order.id}
                      onChange={(e) =>
                        handleStatusChange(
                          order.id,
                          e.target.value as OrderStatus,
                        )
                      }
                      style={{
                        width: 160,
                        marginLeft: "auto",
                        display: "block",
                        padding: "6px 10px",
                        fontSize: 12.5,
                      }}
                      aria-label={`Status for ${order.id}`}
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: "6px 12px", fontSize: 13 }}
                      onClick={() => setSelectedOrder(order)}
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && paginatedOrders.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    style={{ textAlign: "center", color: "var(--text-muted)" }}
                  >
                    No orders match your selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {filteredOrders.length > PAGE_SIZE && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 16,
              paddingTop: 14,
              borderTop: "1px solid var(--border-light)",
              gap: 12,
            }}
          >
            <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
              Page {safePage} of {totalPages}
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="btn-outline"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn-outline"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {selectedOrder && (
        <div
          className="modal-backdrop"
          onClick={() => setSelectedOrder(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Order details for order ${selectedOrder.id}`}
        >
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 500 }}
          >
            <div className="modal-header">
              <div>
                <h3 className="card-title">Order Details</h3>
                <p className="card-subtitle">
                  Order #{selectedOrder.id} • {selectedOrder.orderDate}
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="modal-body">
              <div className="order-detail-grid">
                <div className="order-detail-row">
                  <span className="order-detail-label">Items Ordered</span>
                  <span className="order-detail-value">
                    {selectedOrder.itemsSummary || "—"}
                  </span>
                </div>
                <div className="order-detail-row">
                  <span className="order-detail-label">Payment</span>
                  <span className="order-detail-value">
                    {selectedOrder.paymentMethod || "—"}
                  </span>
                </div>
                <div className="order-detail-row">
                  <span className="order-detail-label">Amount</span>
                  <span
                    className="order-detail-value"
                    style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
                  >
                    ₹{selectedOrder.totalAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  marginTop: 18,
                }}
              >
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setSelectedOrder(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
