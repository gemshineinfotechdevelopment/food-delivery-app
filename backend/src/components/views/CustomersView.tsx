"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import { AdminShell, type PanelRole } from "@/components/AdminShell";
import { PaginationBar } from "@/components/PaginationBar";
import {
  CloseIcon,
  CustomersIcon,
  EditIcon,
  OrdersIcon,
  SettingsIcon,
} from "@/components/Icons";
import type {
  CustomerAccountStatus,
  CustomerSummary,
  OrderStatus,
} from "@/lib/admin-types";

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  placed: "Order Placed",
  confirmed: "Confirmed",
  preparing: "Preparing",
  outForDelivery: "Out for Delivery",
  delivered: "Delivered",
};

function formatCurrency(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function CustomersView({ role = "super-admin" }: { role?: PanelRole }) {
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // List filter & pagination
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Selected customer for Details view
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null,
  );

  // Edit Customer modal state
  const [editingCustomer, setEditingCustomer] =
    useState<CustomerSummary | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editStatus, setEditStatus] =
    useState<CustomerAccountStatus>("active");
  const [savingEdit, setSavingEdit] = useState(false);

  // Row block toggle busy ID
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/customers");
      const json = (await res.json()) as {
        customers?: CustomerSummary[];
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to load customer records.");
        return;
      }
      setCustomers(json.customers ?? []);
    } catch {
      setError("Network error while loading customers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId],
  );

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((customer) => {
      if (!q) return true;
      return (
        customer.id.toLowerCase().includes(q) ||
        customer.name.toLowerCase().includes(q) ||
        customer.phone.toLowerCase().includes(q)
      );
    });
  }, [customers, search]);

  const CUSTOMERS_PAGE_SIZE = 20;
  const totalPages = Math.max(
    1,
    Math.ceil(filteredCustomers.length / CUSTOMERS_PAGE_SIZE),
  );
  const safePage = Math.min(page, totalPages);
  const paginatedCustomers = useMemo(() => {
    const start = (safePage - 1) * CUSTOMERS_PAGE_SIZE;
    return filteredCustomers.slice(start, start + CUSTOMERS_PAGE_SIZE);
  }, [filteredCustomers, safePage]);

  const activeCount = customers.filter(
    (c) => c.accountStatus === "active",
  ).length;
  const blockedCount = customers.filter(
    (c) => c.accountStatus === "blocked",
  ).length;

  function openEditModal(customer: CustomerSummary) {
    setEditingCustomer(customer);
    setEditName(customer.name);
    setEditPhone(customer.phone);
    setEditStatus(customer.accountStatus);
    setError(null);
  }

  async function handleSaveCustomer(e: FormEvent) {
    e.preventDefault();
    if (!editingCustomer) return;

    setSavingEdit(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_customer",
          id: editingCustomer.id,
          name: editName.trim(),
          phone: editPhone.trim(),
          accountStatus: editStatus,
        }),
      });
      const json = (await res.json()) as {
        customers?: CustomerSummary[];
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Unable to save customer changes.");
      } else {
        if (json.customers) setCustomers(json.customers);
        setNotice(`Updated details for ${editName.trim()}.`);
        setEditingCustomer(null);
      }
    } catch {
      setError("Network error while saving customer details.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleBlock(customer: CustomerSummary) {
    const nextStatus: CustomerAccountStatus =
      customer.accountStatus === "blocked" ? "active" : "blocked";
    setTogglingId(customer.id);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_block",
          id: customer.id,
          accountStatus: nextStatus,
        }),
      });
      const json = (await res.json()) as {
        customers?: CustomerSummary[];
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Unable to update account status.");
      } else {
        if (json.customers) setCustomers(json.customers);
        setNotice(
          `${customer.name} is now ${nextStatus === "blocked" ? "Blocked" : "Active"}.`,
        );
      }
    } catch {
      setError("Network error while updating account status.");
    } finally {
      setTogglingId(null);
    }
  }

  function renderModals() {
    return (
      <>
        {editingCustomer && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-card" style={{ maxWidth: 560 }}>
              <div className="modal-header">
                <div>
                  <h3 className="card-title">Edit Customer Details</h3>
                  <p className="card-subtitle">
                    {editingCustomer.id} • Update customer contact info or status
                  </p>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  aria-label="Close edit customer modal"
                  onClick={() => setEditingCustomer(null)}
                >
                  <CloseIcon />
                </button>
              </div>

              <form onSubmit={handleSaveCustomer} className="modal-body">
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label" htmlFor="cust-name">
                      Customer Name *
                    </label>
                    <input
                      id="cust-name"
                      className="input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="cust-phone">
                      Phone Number *
                    </label>
                    <input
                      id="cust-phone"
                      className="input"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="cust-status">
                      Account Status
                    </label>
                    <select
                      id="cust-status"
                      className="select"
                      value={editStatus}
                      onChange={(e) =>
                        setEditStatus(e.target.value as CustomerAccountStatus)
                      }
                    >
                      <option value="active">Active</option>
                      <option value="blocked">Blocked</option>
                    </select>
                  </div>
                </div>

                <div
                  className="modal-actions"
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 10,
                    marginTop: 20,
                  }}
                >
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => setEditingCustomer(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={savingEdit}
                  >
                    {savingEdit ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </>
    );
  }

  // Dedicated Customer Details View
  if (selectedCustomer) {
    const isBlocked = selectedCustomer.accountStatus === "blocked";

    return (
      <AdminShell
        role={role}
        title={selectedCustomer.name}
        subtitle={`Customer ID: ${selectedCustomer.id} • Complete profile, addresses, and order history`}
        onBack={() => setSelectedCustomerId(null)}
        backLabel="Customers"
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-outline"
              onClick={() => openEditModal(selectedCustomer)}
            >
              <EditIcon />
              <span>Edit Customer</span>
            </button>
            <button
              type="button"
              className={isBlocked ? "btn-outline" : "btn-primary"}
              disabled={togglingId === selectedCustomer.id}
              onClick={() => void handleToggleBlock(selectedCustomer)}
            >
              {togglingId === selectedCustomer.id
                ? "Updating..."
                : isBlocked
                  ? "Unblock Customer"
                  : "Block Customer"}
            </button>
          </div>
        }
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

        {/* Customer Summary KPIs */}
        <div
          className="kpi-grid"
          style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}
        >
          <div className="kpi-card">
            <div>
              <p className="kpi-label">Last Order Date</p>
              <p className="kpi-value" style={{ fontSize: 18 }}>
                {selectedCustomer.lastOrderDate}
              </p>
              <p className="kpi-meta">Most recent activity</p>
            </div>
            <div className="kpi-icon">
              <OrdersIcon />
            </div>
          </div>

          <div className="kpi-card">
            <div>
              <p className="kpi-label">Total Orders</p>
              <p className="kpi-value">{selectedCustomer.orders.length}</p>
              <p className="kpi-meta">
                {formatCurrency(selectedCustomer.totalSpent)} total spent
              </p>
            </div>
            <div className="kpi-icon">
              <OrdersIcon />
            </div>
          </div>
        </div>

        {/* Personal Details */}
        <section className="card" style={{ marginBottom: 20 }}>
          <div className="toolbar" style={{ marginBottom: 14 }}>
            <div>
              <h3 className="card-title">Personal Details</h3>
              <p className="card-subtitle">Verified customer contact record</p>
            </div>
            <button
              type="button"
              className="cust-action-btn"
              onClick={() => openEditModal(selectedCustomer)}
            >
              Edit
            </button>
          </div>

          <div className="cust-info-list">
            <div>
              <p className="cust-info-label">Customer ID</p>
              <p className="cust-info-value">{selectedCustomer.id}</p>
            </div>
            <div>
              <p className="cust-info-label">Customer Name</p>
              <p className="cust-info-value">{selectedCustomer.name}</p>
            </div>
            <div>
              <p className="cust-info-label">Phone Number</p>
              <p className="cust-info-value">{selectedCustomer.phone}</p>
            </div>
            <div>
              <p className="cust-info-label">Account Status</p>
              <span
                className={
                  isBlocked ? "cust-badge cust-badge-blocked" : "badge-white"
                }
              >
                {isBlocked ? "Blocked" : "Active"}
              </span>
            </div>
          </div>
        </section>

        {/* Complete Order History */}
        <section className="card" style={{ marginBottom: 20 }}>
          <div className="toolbar">
            <div>
              <h3 className="card-title">
                Complete Order History ({selectedCustomer.orders.length})
              </h3>
              <p className="card-subtitle">
                All orders linked to {selectedCustomer.phone}
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Date</th>
                  <th>Items Ordered</th>
                  <th>Payment</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {selectedCustomer.orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <div className="table-cell-title">{order.id}</div>
                    </td>
                    <td>{order.orderDate}</td>
                    <td style={{ maxWidth: 320 }}>{order.itemsSummary}</td>
                    <td>
                      <span className="badge-white">{order.paymentMethod}</span>
                    </td>
                    <td>
                      <strong>{formatCurrency(order.totalAmount)}</strong>
                    </td>
                    <td>
                      <span className="badge-white">
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </td>
                  </tr>
                ))}
                {selectedCustomer.orders.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      style={{ textAlign: "center", color: "var(--text-muted)" }}
                    >
                      No orders placed yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Payment History */}
        <section className="card">
          <div className="toolbar">
            <div>
              <h3 className="card-title">
                Payment History ({selectedCustomer.paymentHistory.length})
              </h3>
              <p className="card-subtitle">
                Payment method and transaction breakdown
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Date</th>
                  <th>Payment Method</th>
                  <th>Amount</th>
                  <th>Order Status</th>
                </tr>
              </thead>
              <tbody>
                {selectedCustomer.paymentHistory.map((payment) => (
                  <tr key={`${payment.orderId}-pay`}>
                    <td>
                      <div className="table-cell-title">{payment.orderId}</div>
                    </td>
                    <td>{payment.date}</td>
                    <td>{payment.paymentMethod}</td>
                    <td>
                      <strong>{formatCurrency(payment.amount)}</strong>
                    </td>
                    <td>
                      <span className="badge-white">
                        {ORDER_STATUS_LABELS[payment.status]}
                      </span>
                    </td>
                  </tr>
                ))}
                {selectedCustomer.paymentHistory.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      style={{ textAlign: "center", color: "var(--text-muted)" }}
                    >
                      No payment records yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {renderModals()}
      </AdminShell>
    );
  }

  // Main Customer List View
  return (
    <AdminShell
      role={role}
      title="Customers"
      subtitle="Manage restaurant customers, account status, and order activity"
      action={<></>}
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

      <div className="kpi-grid kpi-grid-3">
        <div className="kpi-card">
          <div>
            <p className="kpi-label">Total Customers</p>
            <p className="kpi-value">{loading ? "—" : customers.length}</p>
            <p className="kpi-meta">Registered &amp; order records</p>
          </div>
          <div className="kpi-icon">
            <CustomersIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Active Customers</p>
            <p className="kpi-value">{loading ? "—" : activeCount}</p>
            <p className="kpi-meta">Allowed to place orders</p>
          </div>
          <div className="kpi-icon">
            <OrdersIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Blocked Customers</p>
            <p className="kpi-value">{loading ? "—" : blockedCount}</p>
            <p className="kpi-meta">Restricted accounts</p>
          </div>
          <div className="kpi-icon">
            <SettingsIcon />
          </div>
        </div>
      </div>

      <section className="card">
        <div className="toolbar" style={{ marginBottom: 14 }}>
          <div>
            <h3 className="card-title">
              Customer Directory ({filteredCustomers.length})
            </h3>
            <p className="card-subtitle">
              Click any customer row to view order and payment history
            </p>
          </div>
        </div>

        <div className="cust-filters-bar" style={{ gridTemplateColumns: "1fr" }}>
          <input
            className="input"
            placeholder="Search by customer name or phone number..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer ID</th>
                <th>Customer Name</th>
                <th>Phone Number</th>
                <th>Last Order Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedCustomers.map((customer) => {
                const isBlocked = customer.accountStatus === "blocked";

                return (
                  <tr
                    key={customer.id}
                    className="cust-clickable-row"
                    onClick={() => setSelectedCustomerId(customer.id)}
                  >
                    <td>
                      <div className="table-cell-title">{customer.id}</div>
                    </td>
                    <td>
                      <div className="table-cell-title">{customer.name}</div>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{customer.phone}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {customer.lastOrderDate}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="cust-actions-cell">
                        <button
                          type="button"
                          className="cust-action-btn"
                          onClick={() => setSelectedCustomerId(customer.id)}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className="cust-action-btn"
                          onClick={() => openEditModal(customer)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className={`cust-action-btn ${
                            isBlocked
                              ? "cust-action-btn-success"
                              : "cust-action-btn-danger"
                          }`}
                          disabled={togglingId === customer.id}
                          onClick={() => void handleToggleBlock(customer)}
                        >
                          {togglingId === customer.id
                            ? "..."
                            : isBlocked
                              ? "Unblock"
                              : "Block"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!loading && filteredCustomers.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    style={{ textAlign: "center", color: "var(--text-muted)" }}
                  >
                    No customers match your search.
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td
                    colSpan={5}
                    style={{ textAlign: "center", color: "var(--text-muted)" }}
                  >
                    Loading customer records...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filteredCustomers.length}
          pageSize={CUSTOMERS_PAGE_SIZE}
          itemLabel="customers"
          onPageChange={setPage}
        />
      </section>

      {renderModals()}
    </AdminShell>
  );
}
