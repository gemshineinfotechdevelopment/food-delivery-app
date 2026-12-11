"use client";

import { useEffect, useState } from "react";

import { AdminShell } from "@/components/AdminShell";
import { ReportIcon, SalesReportIcon } from "@/components/Icons";
import type { SalesReportData } from "@/lib/admin-types";

function formatCurrency(value: number): string {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

export default function ReportPage() {
  const [report, setReport] = useState<SalesReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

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
          setFeedback("Unable to load report data.");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  function handleExportCsv() {
    const orders = report?.orders ?? [];
    if (orders.length === 0) {
      setFeedback("No report records to export.");
      return;
    }

    const escapeCell = (val: string | number) =>
      `"${String(val).replaceAll('"', '""')}"`;

    const headers = [
      "Order ID",
      "Customer",
      "Phone",
      "Items",
      "Payment Method",
      "Order Date",
      "Status",
      "Total (INR)",
    ];

    const rows = orders.map((order) => [
      order.id,
      order.customerName,
      order.customerPhone,
      order.itemsSummary,
      order.paymentMethod,
      order.orderDate,
      order.status,
      order.totalAmount.toFixed(2),
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCell).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "spicecraft-sales-report.csv";
    link.click();
    URL.revokeObjectURL(url);
    setFeedback(`Exported ${orders.length} order(s) to CSV.`);
  }

  const summary = report?.summary;
  const topDishes = report?.topDishes ?? [];
  const maxDishUnits = Math.max(1, ...topDishes.map((d) => d.unitsSold));

  return (
    <AdminShell
      title="Report"
      subtitle="Payment breakdown, fulfillment stages, dish performance, and CSV export"
      action={
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="btn-outline"
            onClick={() => window.print()}
            disabled={loading}
          >
            <ReportIcon />
            <span>Print</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={handleExportCsv}
            disabled={loading}
          >
            <SalesReportIcon />
            <span>Export CSV</span>
          </button>
        </div>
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

      {/* Executive Summary Row */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <p className="kpi-label">Gross Revenue</p>
            <p className="kpi-value">
              {loading ? "—" : formatCurrency(summary?.totalRevenue ?? 0)}
            </p>
            <p className="kpi-meta">{summary?.totalOrders ?? 0} total orders</p>
          </div>
          <div className="kpi-icon">
            <SalesReportIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Completed Sales</p>
            <p className="kpi-value">
              {loading ? "—" : formatCurrency(summary?.deliveredRevenue ?? 0)}
            </p>
            <p className="kpi-meta">
              {summary?.deliveredOrders ?? 0} delivered
            </p>
          </div>
          <div className="kpi-icon">
            <ReportIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Pending Revenue</p>
            <p className="kpi-value">
              {loading ? "—" : formatCurrency(summary?.pendingRevenue ?? 0)}
            </p>
            <p className="kpi-meta">
              {summary?.pendingOrders ?? 0} active orders
            </p>
          </div>
          <div className="kpi-icon">
            <ReportIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Avg Ticket Size</p>
            <p className="kpi-value">
              {loading ? "—" : formatCurrency(summary?.averageOrderValue ?? 0)}
            </p>
            <p className="kpi-meta">Average per order</p>
          </div>
          <div className="kpi-icon">
            <SalesReportIcon />
          </div>
        </div>
      </div>

      {/* Payment & Status Breakdown */}
      <div className="two-col-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Payment Method Report</h3>
              <p className="card-subtitle">
                Revenue share and average ticket by payment type
              </p>
            </div>
            <span className="badge-red">
              {report?.paymentBreakdown.length ?? 0} Modes
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {(report?.paymentBreakdown ?? []).map((entry) => (
              <div key={entry.paymentMethod}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 13,
                    fontWeight: 700,
                    marginBottom: 6,
                    gap: 8,
                  }}
                >
                  <span>
                    {entry.paymentMethod}{" "}
                    <span
                      style={{
                        color: "var(--text-muted)",
                        fontWeight: 500,
                        fontSize: 12,
                      }}
                    >
                      ({entry.orderCount} order{entry.orderCount === 1 ? "" : "s"} • Avg{" "}
                      {formatCurrency(entry.averageOrderValue)})
                    </span>
                  </span>
                  <span style={{ color: "var(--red-primary)" }}>
                    {formatCurrency(entry.revenue)} ({entry.sharePercent}%)
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${Math.max(8, entry.sharePercent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Order Stage Report</h3>
              <p className="card-subtitle">
                Order distribution across fulfillment stages
              </p>
            </div>
            <span className="badge-red">
              {summary?.totalOrders ?? 0} Orders
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {(report?.statusBreakdown ?? []).map((st) => (
              <div key={st.status}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 13,
                    fontWeight: 700,
                    marginBottom: 6,
                    gap: 8,
                  }}
                >
                  <span>
                    {st.label}{" "}
                    <span
                      style={{
                        color: "var(--text-muted)",
                        fontWeight: 500,
                        fontSize: 12,
                      }}
                    >
                      ({st.orderCount} order{st.orderCount === 1 ? "" : "s"})
                    </span>
                  </span>
                  <span style={{ color: "var(--red-primary)" }}>
                    {formatCurrency(st.revenue)} ({st.sharePercent}%)
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.max(st.orderCount > 0 ? 8 : 0, st.sharePercent)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Dish Sales Performance Table */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Dish Sales Report</h3>
            <p className="card-subtitle">
              Units sold and estimated revenue per menu item
            </p>
          </div>
          <span className="badge-red">{topDishes.length} Dishes</span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Dish Name</th>
                <th>Category</th>
                <th>Units Sold</th>
                <th>Volume Share</th>
                <th>Estimated Revenue</th>
              </tr>
            </thead>
            <tbody>
              {topDishes.map((dish, idx) => {
                const pct = Math.round((dish.unitsSold / maxDishUnits) * 100);
                return (
                  <tr key={dish.name}>
                    <td>
                      <strong>{idx + 1}</strong>
                    </td>
                    <td>
                      <strong>{dish.name}</strong>
                    </td>
                    <td>
                      <span className="badge-white">{dish.category}</span>
                    </td>
                    <td>
                      <span className="badge-red">{dish.unitsSold} sold</span>
                    </td>
                    <td style={{ minWidth: 160 }}>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${Math.max(10, pct)}%` }}
                        />
                      </div>
                    </td>
                    <td>
                      <strong>{formatCurrency(dish.estimatedRevenue)}</strong>
                    </td>
                  </tr>
                );
              })}
              {!loading && topDishes.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    style={{ textAlign: "center", color: "var(--text-muted)" }}
                  >
                    No dish sales recorded yet.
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
