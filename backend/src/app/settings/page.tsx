"use client";

import { useEffect, useState, type FormEvent } from "react";

import { AdminShell } from "@/components/AdminShell";
import { EditIcon, PlusIcon, TrashIcon } from "@/components/Icons";
import type {
  AdminCoupon,
  AdminSettings,
  CouponDiscountType,
} from "@/lib/admin-types";

const DEFAULT_SETTINGS: AdminSettings = {
  restaurantName: "SpiceCraft Kitchen",
  tagline: "Artisanal Flavors • Delivered Fresh",
  supportPhone: "+91 80 4123 9876",
  supportEmail: "care@spicecraftkitchen.in",
  about: "",
  deliveryTime: "25-30 mins",
  freeDeliveryMinOrder: 299,
  deliveryFee: 30,
  taxPercent: 5,
  acceptingOrders: true,
  autoConfirmOrders: true,
  showUnavailableItems: false,
};

export default function SettingsPage() {
  const [savedSettings, setSavedSettings] =
    useState<AdminSettings>(DEFAULT_SETTINGS);
  const [settings, setSettings] = useState<AdminSettings>(DEFAULT_SETTINGS);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Coupon codes state
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [showCouponForm, setShowCouponForm] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [couponTitle, setCouponTitle] = useState("");
  const [couponDescription, setCouponDescription] = useState("");
  const [couponDiscountType, setCouponDiscountType] =
    useState<CouponDiscountType>("percentage");
  const [couponDiscountPercent, setCouponDiscountPercent] = useState("20");
  const [couponMaxDiscount, setCouponMaxDiscount] = useState("100");
  const [couponMinOrder, setCouponMinOrder] = useState("200");
  const [couponBadgeText, setCouponBadgeText] = useState("SAVE BIG");
  const [couponIsActive, setCouponIsActive] = useState(true);
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [togglingCouponId, setTogglingCouponId] = useState<string | null>(null);

  async function loadCoupons() {
    try {
      const res = await fetch("/api/admin/coupons");
      const json = (await res.json()) as { coupons?: AdminCoupon[] };
      if (Array.isArray(json.coupons)) {
        setCoupons(json.coupons);
      }
    } catch {
      // Ignore silent fetch error
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/settings")
      .then((res) => res.json())
      .then((json: { settings: AdminSettings }) => {
        if (active && json.settings) {
          setSavedSettings(json.settings);
          setSettings(json.settings);
        }
      })
      .catch(() => {});
    fetch("/api/admin/coupons")
      .then((res) => res.json())
      .then((json: { coupons?: AdminCoupon[] }) => {
        if (active && Array.isArray(json.coupons)) {
          setCoupons(json.coupons);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function resetCouponForm() {
    setShowCouponForm(false);
    setEditingCouponId(null);
    setCouponCode("");
    setCouponTitle("");
    setCouponDescription("");
    setCouponDiscountType("percentage");
    setCouponDiscountPercent("20");
    setCouponMaxDiscount("100");
    setCouponMinOrder("200");
    setCouponBadgeText("SAVE BIG");
    setCouponIsActive(true);
  }

  function openNewCouponForm() {
    resetCouponForm();
    setNotice(null);
    setError(null);
    setShowCouponForm(true);
  }

  function openEditCouponForm(coupon: AdminCoupon) {
    setEditingCouponId(coupon.id);
    setCouponCode(coupon.code);
    setCouponTitle(coupon.title);
    setCouponDescription(coupon.description);
    setCouponDiscountType(coupon.discountType);
    setCouponDiscountPercent(String(coupon.discountPercent));
    setCouponMaxDiscount(String(coupon.maxDiscount));
    setCouponMinOrder(String(coupon.minOrder));
    setCouponBadgeText(coupon.badgeText);
    setCouponIsActive(coupon.isActive);
    setShowCouponForm(true);
    setNotice(null);
    setError(null);
  }

  async function handleSaveCoupon(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const normalizedCode = couponCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "");
    if (normalizedCode.length < 3) {
      setError("Coupon code must be at least 3 letters or numbers.");
      return;
    }

    const maxDiscount = Number(couponMaxDiscount);
    const minOrder = Number(couponMinOrder);
    const discountPercent =
      couponDiscountType === "flat" ? 100 : Number(couponDiscountPercent);

    if (!Number.isFinite(maxDiscount) || maxDiscount <= 0) {
      setError("Please enter a valid discount amount greater than 0.");
      return;
    }
    if (!Number.isFinite(minOrder) || minOrder < 0) {
      setError("Please enter a valid minimum spend amount.");
      return;
    }
    if (
      couponDiscountType === "percentage" &&
      (!Number.isFinite(discountPercent) ||
        discountPercent <= 0 ||
        discountPercent > 100)
    ) {
      setError("Discount percentage must be between 1 and 100.");
      return;
    }

    setSavingCoupon(true);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: editingCouponId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingCouponId ? { id: editingCouponId } : {}),
          code: normalizedCode,
          title: couponTitle.trim(),
          description: couponDescription.trim(),
          discountType: couponDiscountType,
          discountPercent,
          maxDiscount,
          minOrder,
          badgeText: couponBadgeText.trim() || "OFFER",
          isActive: couponIsActive,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to save coupon code.");
      } else {
        setNotice(
          editingCouponId
            ? `Updated coupon code "${normalizedCode}" (Min spend ₹${minOrder}).`
            : `Added coupon code "${normalizedCode}" (Min spend ₹${minOrder}).`,
        );
        resetCouponForm();
        await loadCoupons();
      }
    } catch {
      setError("Network error while saving coupon code.");
    } finally {
      setSavingCoupon(false);
    }
  }

  async function handleToggleCouponActive(coupon: AdminCoupon) {
    setTogglingCouponId(coupon.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: coupon.id, isActive: !coupon.isActive }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to update coupon status.");
      } else {
        setNotice(
          `Coupon "${coupon.code}" ${!coupon.isActive ? "enabled" : "disabled"}.`,
        );
        await loadCoupons();
      }
    } catch {
      setError("Network error while updating coupon status.");
    } finally {
      setTogglingCouponId(null);
    }
  }

  async function handleDeleteCoupon(coupon: AdminCoupon) {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/coupons?id=${encodeURIComponent(coupon.id)}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        if (editingCouponId === coupon.id) resetCouponForm();
        setNotice(`Deleted coupon "${coupon.code}".`);
        await loadCoupons();
      } else {
        const json = (await res.json()) as { error?: string };
        setError(json.error ?? "Failed to delete coupon.");
      }
    } catch {
      setError("Network error while deleting coupon.");
    }
  }

  function handleStartEdit() {
    setNotice(null);
    setError(null);
    setSettings(savedSettings);
    setIsEditing(true);
  }

  function handleCancelEdit() {
    setSettings(savedSettings);
    setError(null);
    setIsEditing(false);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!isEditing) return;

    setSaving(true);
    setNotice(null);
    setError(null);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const json = (await res.json()) as {
        settings?: AdminSettings;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to update settings.");
      } else {
        if (json.settings) {
          setSavedSettings(json.settings);
          setSettings(json.settings);
        } else {
          setSavedSettings(settings);
        }
        setIsEditing(false);
        setNotice("Restaurant and delivery settings saved successfully.");
      }
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell
      title="Settings"
      subtitle={
        isEditing
          ? "Editing restaurant profile, delivery charges, taxes, and order controls"
          : "View restaurant profile, delivery charges, taxes, and order controls"
      }
      action={
        isEditing ? (
          <button
            type="button"
            className="btn-outline"
            onClick={handleCancelEdit}
            disabled={saving}
          >
            Cancel Edit
          </button>
        ) : (
          <button
            type="button"
            className="btn-primary"
            onClick={handleStartEdit}
          >
            <EditIcon />
            <span>Edit Settings</span>
          </button>
        )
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

      <form
        onSubmit={handleSave}
        style={{ display: "flex", flexDirection: "column", gap: 20 }}
      >
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Restaurant Profile</h3>
              <p className="card-subtitle">
                Brand details displayed in customer headers and support dialogs
              </p>
            </div>
            <span className={isEditing ? "badge-solid-red" : "badge-white"}>
              {isEditing ? "Editing Enabled" : "Read Only"}
            </span>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="set-name">
                Restaurant Name
              </label>
              <input
                id="set-name"
                className="input"
                disabled={!isEditing}
                value={settings.restaurantName}
                onChange={(e) =>
                  setSettings({ ...settings, restaurantName: e.target.value })
                }
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="set-tagline">
                Tagline
              </label>
              <input
                id="set-tagline"
                className="input"
                disabled={!isEditing}
                value={settings.tagline}
                onChange={(e) =>
                  setSettings({ ...settings, tagline: e.target.value })
                }
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="set-phone">
                Support Phone
              </label>
              <input
                id="set-phone"
                className="input"
                disabled={!isEditing}
                value={settings.supportPhone}
                onChange={(e) =>
                  setSettings({ ...settings, supportPhone: e.target.value })
                }
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="set-email">
                Support Email
              </label>
              <input
                id="set-email"
                type="email"
                className="input"
                disabled={!isEditing}
                value={settings.supportEmail}
                onChange={(e) =>
                  setSettings({ ...settings, supportEmail: e.target.value })
                }
              />
            </div>

            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="set-about">
                About Kitchen
              </label>
              <textarea
                id="set-about"
                className="textarea"
                disabled={!isEditing}
                value={settings.about}
                onChange={(e) =>
                  setSettings({ ...settings, about: e.target.value })
                }
              />
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Delivery &amp; Pricing Rules</h3>
              <p className="card-subtitle">
                Manage estimated delivery ETA, fees, and GST/tax calculation
              </p>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="set-eta">
                Estimated Delivery Time
              </label>
              <input
                id="set-eta"
                className="input"
                disabled={!isEditing}
                value={settings.deliveryTime}
                onChange={(e) =>
                  setSettings({ ...settings, deliveryTime: e.target.value })
                }
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="set-free">
                Free Delivery Minimum Order (₹)
              </label>
              <input
                id="set-free"
                type="number"
                min="0"
                className="input"
                disabled={!isEditing}
                value={settings.freeDeliveryMinOrder}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    freeDeliveryMinOrder: Number(e.target.value),
                  })
                }
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="set-fee">
                Standard Delivery Fee (₹)
              </label>
              <input
                id="set-fee"
                type="number"
                min="0"
                className="input"
                disabled={!isEditing}
                value={settings.deliveryFee}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    deliveryFee: Number(e.target.value),
                  })
                }
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="set-tax">
                Tax Percentage (%)
              </label>
              <input
                id="set-tax"
                type="number"
                min="0"
                step="0.5"
                className="input"
                disabled={!isEditing}
                value={settings.taxPercent}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    taxPercent: Number(e.target.value),
                  })
                }
              />
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Kitchen Controls</h3>
              <p className="card-subtitle">
                Quick toggles for live order intake and menu visibility
              </p>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 14px",
                borderRadius: 12,
                border: "1px solid var(--border-light)",
                background: "var(--bg-subtle)",
              }}
            >
              <div>
                <div className="form-toggle-title">
                  Accepting Customer Orders
                </div>
                <div className="form-toggle-subtitle">
                  Turn off temporarily during peak kitchen rushes
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.acceptingOrders}
                disabled={!isEditing}
                onClick={() =>
                  setSettings({
                    ...settings,
                    acceptingOrders: !settings.acceptingOrders,
                  })
                }
                className={`toggle-switch ${settings.acceptingOrders ? "toggle-switch-on" : ""}`}
              >
                <span className="toggle-knob" />
              </button>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 14px",
                borderRadius: 12,
                border: "1px solid var(--border-light)",
                background: "var(--bg-subtle)",
              }}
            >
              <div>
                <div className="form-toggle-title">
                  Auto-Confirm Incoming Orders
                </div>
                <div className="form-toggle-subtitle">
                  Automatically move placed orders straight to confirmed status
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.autoConfirmOrders}
                disabled={!isEditing}
                onClick={() =>
                  setSettings({
                    ...settings,
                    autoConfirmOrders: !settings.autoConfirmOrders,
                  })
                }
                className={`toggle-switch ${settings.autoConfirmOrders ? "toggle-switch-on" : ""}`}
              >
                <span className="toggle-knob" />
              </button>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 14px",
                borderRadius: 12,
                border: "1px solid var(--border-light)",
                background: "var(--bg-subtle)",
              }}
            >
              <div>
                <div className="form-toggle-title">
                  Show Paused / Out-of-Stock Dishes
                </div>
                <div className="form-toggle-subtitle">
                  Keep paused items visible as unavailable on customer screens
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showUnavailableItems}
                disabled={!isEditing}
                onClick={() =>
                  setSettings({
                    ...settings,
                    showUnavailableItems: !settings.showUnavailableItems,
                  })
                }
                className={`toggle-switch ${settings.showUnavailableItems ? "toggle-switch-on" : ""}`}
              >
                <span className="toggle-knob" />
              </button>
            </div>
          </div>

          {isEditing && (
            <div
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
                onClick={handleCancelEdit}
                disabled={saving}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? "Saving Settings..." : "Save Settings"}
              </button>
            </div>
          )}
        </section>
      </form>

      <section className="card" style={{ marginTop: 22 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">Coupon Codes &amp; Purchase Discounts</h3>
            <p className="card-subtitle">
              Configure promo codes and minimum purchase rules (e.g. spend ₹200+
              to unlock discount in customer cart)
            </p>
          </div>
          {showCouponForm ? (
            <button
              type="button"
              className="btn-outline"
              onClick={resetCouponForm}
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={openNewCouponForm}
            >
              <PlusIcon />
              <span>Add Coupon</span>
            </button>
          )}
        </div>

        {showCouponForm && (
          <form
            onSubmit={handleSaveCoupon}
            className="form-grid"
            style={{
              marginBottom: 20,
              padding: 16,
              borderRadius: 12,
              border: "1px solid var(--border-light)",
              background: "var(--bg-subtle)",
            }}
          >
            <div className="form-field">
              <label className="form-label" htmlFor="coupon-code">
                Coupon Code *
              </label>
              <input
                id="coupon-code"
                className="input"
                placeholder="e.g. SAVE20"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="coupon-min-order">
                Minimum Spend (₹) *
              </label>
              <input
                id="coupon-min-order"
                type="number"
                min={0}
                className="input"
                value={couponMinOrder}
                onChange={(e) => setCouponMinOrder(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="coupon-type">
                Discount Type *
              </label>
              <select
                id="coupon-type"
                className="select"
                value={couponDiscountType}
                onChange={(e) =>
                  setCouponDiscountType(e.target.value as CouponDiscountType)
                }
              >
                <option value="percentage">Percentage (%)</option>
                <option value="flat">Flat Amount (₹)</option>
              </select>
            </div>

            {couponDiscountType === "percentage" && (
              <div className="form-field">
                <label className="form-label" htmlFor="coupon-percent">
                  Discount Percentage (%) *
                </label>
                <input
                  id="coupon-percent"
                  type="number"
                  min={1}
                  max={100}
                  className="input"
                  value={couponDiscountPercent}
                  onChange={(e) => setCouponDiscountPercent(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-field">
              <label className="form-label" htmlFor="coupon-max-discount">
                {couponDiscountType === "flat"
                  ? "Flat Discount Amount (₹) *"
                  : "Max Discount Cap (₹) *"}
              </label>
              <input
                id="coupon-max-discount"
                type="number"
                min={1}
                className="input"
                value={couponMaxDiscount}
                onChange={(e) => setCouponMaxDiscount(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="coupon-badge">
                Badge Label
              </label>
              <input
                id="coupon-badge"
                className="input"
                placeholder="e.g. SAVE BIG"
                value={couponBadgeText}
                onChange={(e) => setCouponBadgeText(e.target.value.toUpperCase())}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="coupon-title">
                Offer Title
              </label>
              <input
                id="coupon-title"
                className="input"
                placeholder="e.g. 20% OFF Above ₹200"
                value={couponTitle}
                onChange={(e) => setCouponTitle(e.target.value)}
              />
            </div>

            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="coupon-description">
                Offer Description
              </label>
              <input
                id="coupon-description"
                className="input"
                placeholder="e.g. Spend more than ₹200 and get 20% off (up to ₹100)"
                value={couponDescription}
                onChange={(e) => setCouponDescription(e.target.value)}
              />
            </div>

            <div
              className="form-field-full"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={couponIsActive}
                  onClick={() => setCouponIsActive((v) => !v)}
                  className={`toggle-switch ${couponIsActive ? "toggle-switch-on" : ""}`}
                >
                  <span className="toggle-knob" />
                </button>
                <span style={{ fontSize: 13, fontWeight: 600 }}>
                  {couponIsActive ? "Active for customers" : "Disabled"}
                </span>
              </div>
              <button
                type="submit"
                className="btn-primary"
                disabled={savingCoupon}
              >
                {savingCoupon
                  ? "Saving..."
                  : editingCouponId
                    ? "Update Coupon"
                    : "Create Coupon"}
              </button>
            </div>
          </form>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Offer</th>
                <th>Discount</th>
                <th>Min Spend</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((coupon) => (
                <tr key={coupon.id}>
                  <td>
                    <span className="badge-red" style={{ fontWeight: 700 }}>
                      {coupon.code}
                    </span>
                  </td>
                  <td>
                    <div className="table-cell-title">{coupon.title}</div>
                    <div className="table-cell-sub">{coupon.description}</div>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {coupon.discountType === "flat"
                      ? `Flat ₹${coupon.maxDiscount} OFF`
                      : `${coupon.discountPercent}% OFF (up to ₹${coupon.maxDiscount})`}
                  </td>
                  <td style={{ whiteSpace: "nowrap", fontWeight: 600 }}>
                    ₹{coupon.minOrder}+
                  </td>
                  <td>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={coupon.isActive}
                      aria-label={`Toggle ${coupon.code}`}
                      disabled={togglingCouponId === coupon.id}
                      onClick={() => void handleToggleCouponActive(coupon)}
                      className={`toggle-switch ${coupon.isActive ? "toggle-switch-on" : ""}`}
                    >
                      <span className="toggle-knob" />
                    </button>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Edit ${coupon.code}`}
                        onClick={() => openEditCouponForm(coupon)}
                      >
                        <EditIcon />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        aria-label={`Delete ${coupon.code}`}
                        onClick={() => void handleDeleteCoupon(coupon)}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {coupons.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    style={{ textAlign: "center", color: "var(--text-muted)" }}
                  >
                    No coupon codes configured yet. Click &quot;Add Coupon&quot; to create one.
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
