"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import { AdminShell, type PanelRole } from "@/components/AdminShell";
import { PaginationBar } from "@/components/PaginationBar";
import {
  CloseIcon,
  CustomersIcon,
  EditIcon,
  OrdersIcon,
  PlusIcon,
  SettingsIcon,
} from "@/components/Icons";
import type {
  CustomerAccountStatus,
  CustomerCategory,
  CustomerCategoryRules,
  CustomerSummary,
  OrderStatus,
} from "@/lib/admin-types";

const CATEGORY_META: Record<
  CustomerCategory,
  { label: string; badgeClass: string }
> = {
  new: { label: "New Customer", badgeClass: "cust-badge cust-badge-new" },
  regular: {
    label: "Regular Customer",
    badgeClass: "cust-badge cust-badge-regular",
  },
  vip: { label: "VIP Customer", badgeClass: "cust-badge cust-badge-vip" },
  inactive: {
    label: "Inactive Customer",
    badgeClass: "cust-badge cust-badge-inactive",
  },
  blocked: {
    label: "Blocked Customer",
    badgeClass: "cust-badge cust-badge-blocked",
  },
};

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  placed: "Order Placed",
  confirmed: "Confirmed",
  preparing: "Preparing",
  outForDelivery: "Out for Delivery",
  delivered: "Delivered",
};

const DEFAULT_RULES: CustomerCategoryRules = {
  regularMinOrders: 2,
  vipMinOrders: 5,
  vipMinSpent: 2000,
  inactiveDays: 30,
};

function formatCurrency(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function CustomersView({ role = "super-admin" }: { role?: PanelRole }) {
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [rules, setRules] = useState<CustomerCategoryRules>(DEFAULT_RULES);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // List filters & pagination
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | CustomerCategory
  >("all");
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
  const [editEmail, setEditEmail] = useState("");
  const [editAddresses, setEditAddresses] = useState<string[]>([""]);
  const [editStatus, setEditStatus] =
    useState<CustomerAccountStatus>("active");
  const [savingEdit, setSavingEdit] = useState(false);

  // Category Rules modal state
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [draftRules, setDraftRules] =
    useState<CustomerCategoryRules>(DEFAULT_RULES);
  const [savingRules, setSavingRules] = useState(false);

  // Row block toggle busy ID
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/customers");
      const json = (await res.json()) as {
        customers?: CustomerSummary[];
        rules?: CustomerCategoryRules;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to load customer records.");
        return;
      }
      setCustomers(json.customers ?? []);
      if (json.rules) {
        setRules(json.rules);
        setDraftRules(json.rules);
      }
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
      if (categoryFilter !== "all" && customer.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        customer.id.toLowerCase().includes(q) ||
        customer.name.toLowerCase().includes(q) ||
        customer.phone.toLowerCase().includes(q) ||
        customer.deliveryAddress.toLowerCase().includes(q) ||
        customer.addresses.some((addr) => addr.toLowerCase().includes(q))
      );
    });
  }, [customers, search, categoryFilter]);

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
  const vipRegularCount = customers.filter(
    (c) => c.category === "vip" || c.category === "regular",
  ).length;
  const blockedCount = customers.filter(
    (c) => c.accountStatus === "blocked",
  ).length;

  function openEditModal(customer: CustomerSummary) {
    setEditingCustomer(customer);
    setEditName(customer.name);
    setEditPhone(customer.phone);
    setEditEmail(customer.email);
    setEditAddresses(
      customer.addresses.length > 0
        ? customer.addresses
        : [customer.deliveryAddress || ""],
    );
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
      const cleanedAddresses = editAddresses
        .map((addr) => addr.trim())
        .filter((addr) => addr.length > 0);
      const res = await fetch("/api/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_customer",
          id: editingCustomer.id,
          name: editName.trim(),
          phone: editPhone.trim(),
          email: editEmail.trim(),
          addresses: cleanedAddresses,
          accountStatus: editStatus,
        }),
      });
      const json = (await res.json()) as {
        customers?: CustomerSummary[];
        rules?: CustomerCategoryRules;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Unable to save customer changes.");
      } else {
        if (json.customers) setCustomers(json.customers);
        if (json.rules) setRules(json.rules);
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
        rules?: CustomerCategoryRules;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Unable to update account status.");
      } else {
        if (json.customers) setCustomers(json.customers);
        if (json.rules) setRules(json.rules);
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

  async function handleSaveRules(e: FormEvent) {
    e.preventDefault();
    setSavingRules(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_rules",
          ...draftRules,
        }),
      });
      const json = (await res.json()) as {
        customers?: CustomerSummary[];
        rules?: CustomerCategoryRules;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to update category rules.");
      } else {
        if (json.customers) setCustomers(json.customers);
        if (json.rules) {
          setRules(json.rules);
          setDraftRules(json.rules);
        }
        setRulesModalOpen(false);
        setNotice("Customer categorization rules updated.");
      }
    } catch {
      setError("Network error while updating category rules.");
    } finally {
      setSavingRules(false);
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

                  <div className="form-field form-field-full">
                    <label className="form-label" htmlFor="cust-address">
                      Delivery Address
                    </label>
                    <textarea
                      id="cust-address"
                      className="textarea"
                      rows={2}
                      placeholder="Enter customer delivery address..."
                      value={editAddresses[0] ?? ""}
                      onChange={(e) =>
                        setEditAddresses((prev) => [
                          e.target.value,
                          ...prev.slice(1),
                        ])
                      }
                    />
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

        {rulesModalOpen && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-card" style={{ maxWidth: 520 }}>
              <div className="modal-header">
                <div>
                  <h3 className="card-title">Customer Category Rules</h3>
                  <p className="card-subtitle">
                    Configure automatic customer segmentation thresholds
                  </p>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  aria-label="Close rules modal"
                  onClick={() => setRulesModalOpen(false)}
                >
                  <CloseIcon />
                </button>
              </div>

              <form onSubmit={handleSaveRules} className="modal-body">
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label" htmlFor="rule-regular-orders">
                      Regular Customer (Min Orders)
                    </label>
                    <input
                      id="rule-regular-orders"
                      type="number"
                      min={1}
                      className="input"
                      value={draftRules.regularMinOrders}
                      onChange={(e) =>
                        setDraftRules((r) => ({
                          ...r,
                          regularMinOrders: Number(e.target.value) || 1,
                        }))
                      }
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="rule-vip-orders">
                      VIP Customer (Min Orders)
                    </label>
                    <input
                      id="rule-vip-orders"
                      type="number"
                      min={1}
                      className="input"
                      value={draftRules.vipMinOrders}
                      onChange={(e) =>
                        setDraftRules((r) => ({
                          ...r,
                          vipMinOrders: Number(e.target.value) || 1,
                        }))
                      }
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="rule-vip-spent">
                      VIP Customer (Min Total Spent ₹)
                    </label>
                    <input
                      id="rule-vip-spent"
                      type="number"
                      min={0}
                      className="input"
                      value={draftRules.vipMinSpent}
                      onChange={(e) =>
                        setDraftRules((r) => ({
                          ...r,
                          vipMinSpent: Number(e.target.value) || 0,
                        }))
                      }
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="rule-inactive-days">
                      Inactive Customer (Days Without Order)
                    </label>
                    <input
                      id="rule-inactive-days"
                      type="number"
                      min={1}
                      className="input"
                      value={draftRules.inactiveDays}
                      onChange={(e) =>
                        setDraftRules((r) => ({
                          ...r,
                          inactiveDays: Number(e.target.value) || 1,
                        }))
                      }
                      required
                    />
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 14,
                    padding: "10px 12px",
                    borderRadius: 10,
                    background: "#f9fafb",
                    border: "1px solid #e5e7eb",
                    fontSize: 12.5,
                    color: "var(--text-muted)",
                    lineHeight: 1.5,
                  }}
                >
                  <strong>Priority:</strong> Blocked accounts &rarr; Inactive (no order in{" "}
                  {draftRules.inactiveDays}+ days) &rarr; VIP ({draftRules.vipMinOrders}+ orders or{" "}
                  {formatCurrency(draftRules.vipMinSpent)}+ spent) &rarr; Regular (
                  {draftRules.regularMinOrders}+ orders) &rarr; New Customer.
                </div>

                <div
                  className="modal-actions"
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 10,
                    marginTop: 18,
                  }}
                >
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => setRulesModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={savingRules}
                  >
                    {savingRules ? "Saving..." : "Save Rules"}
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
    const catMeta = CATEGORY_META[selectedCustomer.category];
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
              <p className="kpi-label">Category</p>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                <span className={catMeta.badgeClass}>{catMeta.label}</span>
              </div>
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
              <p className="cust-info-label">Customer Category</p>
              <span className={catMeta.badgeClass}>{catMeta.label}</span>
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <p className="cust-info-label">Delivery Address</p>
              {selectedCustomer.addresses.length > 0 ? (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    marginTop: 4,
                  }}
                >
                  {selectedCustomer.addresses.map((addr, idx) => (
                    <div key={`${addr}-${idx}`} className="cust-address-item">
                      <span className="cust-info-value" style={{ fontWeight: 500 }}>
                        {addr}
                      </span>
                      {idx === 0 && (
                        <span className="badge-red" style={{ flexShrink: 0 }}>
                          Primary
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="cust-info-value" style={{ color: "var(--text-muted)" }}>
                  {selectedCustomer.deliveryAddress?.trim() || "Not provided"}
                </p>
              )}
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
      subtitle="Manage restaurant customers, automatic segments, and order activity"
      action={
        <button
          type="button"
          className="btn-outline"
          onClick={() => {
            setDraftRules(rules);
            setRulesModalOpen(true);
          }}
        >
          <SettingsIcon />
          <span>Category Rules</span>
        </button>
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

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <p className="kpi-label">Total Customers</p>
            <p className="kpi-value">{loading ? "—" : customers.length}</p>
            <p className="kpi-meta">Deduplicated from orders</p>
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
            <p className="kpi-label">Regular & VIP</p>
            <p className="kpi-value">{loading ? "—" : vipRegularCount}</p>
            <p className="kpi-meta">
              {rules.regularMinOrders}+ orders or {formatCurrency(rules.vipMinSpent)}+ spent
            </p>
          </div>
          <div className="kpi-icon">
            <PlusIcon />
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

        <div className="cust-filters-bar">
          <input
            className="input"
            placeholder="Search by customer name, phone, or address..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <select
            className="select"
            aria-label="Filter by customer category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value as "all" | CustomerCategory);
              setPage(1);
            }}
          >
            <option value="all">All Categories</option>
            <option value="new">New Customer</option>
            <option value="regular">Regular Customer</option>
            <option value="vip">VIP Customer</option>
            <option value="inactive">Inactive Customer</option>
            <option value="blocked">Blocked Customer</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer ID</th>
                <th>Customer Name</th>
                <th>Phone Number</th>
                <th>Last Order Date</th>
                <th>Category</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedCustomers.map((customer) => {
                const cat = CATEGORY_META[customer.category];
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
                    <td>
                      <span className={cat.badgeClass}>{cat.label}</span>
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
                    colSpan={6}
                    style={{ textAlign: "center", color: "var(--text-muted)" }}
                  >
                    No customers match your search or filter.
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td
                    colSpan={6}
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
