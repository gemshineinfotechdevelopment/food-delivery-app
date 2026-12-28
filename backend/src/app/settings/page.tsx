"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";

import { AdminShell } from "@/components/AdminShell";
import { EditIcon, PlusIcon, TrashIcon } from "@/components/Icons";
import type { AdminCoupon, AdminSettings } from "@/lib/admin-types";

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

function SettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [savedSettings, setSavedSettings] =
    useState<AdminSettings>(DEFAULT_SETTINGS);
  const [settings, setSettings] = useState<AdminSettings>(DEFAULT_SETTINGS);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Coupon codes state
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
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
    const couponSaved = searchParams.get("couponSaved");
    if (!couponSaved) return;
    const couponMode = searchParams.get("couponMode");
    const minOrder = searchParams.get("minOrder");
    const minOrderLabel = minOrder ? ` (Min spend ₹${minOrder})` : "";
    setNotice(
      couponMode === "updated"
        ? `Updated coupon code "${couponSaved}"${minOrderLabel}.`
        : `Added coupon code "${couponSaved}"${minOrderLabel}.`,
    );
    router.replace("/settings", { scroll: false });
  }, [router, searchParams]);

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

  async function handleToggleCouponActive(coupon: AdminCoupon) {
    if (!isEditing) return;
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
          <Link href="/settings/coupons" className="btn-primary">
            <PlusIcon />
            <span>Add Coupon</span>
          </Link>
        </div>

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
                      title={
                        !isEditing
                          ? 'Click "Edit Settings" to change coupon status'
                          : undefined
                      }
                      disabled={!isEditing || togglingCouponId === coupon.id}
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
                      <Link
                        href={`/settings/coupons?id=${encodeURIComponent(coupon.id)}`}
                        className="icon-btn"
                        aria-label={`Edit ${coupon.code}`}
                      >
                        <EditIcon />
                      </Link>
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

export default function SettingsPage() {
  return (
    <Suspense fallback={null}>
      <SettingsContent />
    </Suspense>
  );
}
