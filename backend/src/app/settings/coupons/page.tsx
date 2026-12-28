"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";

import { AdminShell } from "@/components/AdminShell";
import { ArrowLeftIcon } from "@/components/Icons";
import type { AdminCoupon, CouponDiscountType } from "@/lib/admin-types";

function CouponFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editingCouponId = (searchParams.get("id") ?? "").trim() || null;

  const [loadingExisting, setLoadingExisting] = useState(
    Boolean(editingCouponId),
  );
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

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editingCouponId) {
      setLoadingExisting(false);
      return;
    }

    let active = true;
    setLoadingExisting(true);
    setError(null);

    fetch("/api/admin/coupons")
      .then((res) => res.json())
      .then((json: { coupons?: AdminCoupon[]; error?: string }) => {
        if (!active) return;
        const found = (json.coupons ?? []).find(
          (c) => c.id === editingCouponId,
        );
        if (!found) {
          setError("Coupon not found. It may have been deleted.");
          return;
        }
        setCouponCode(found.code);
        setCouponTitle(found.title);
        setCouponDescription(found.description);
        setCouponDiscountType(found.discountType);
        setCouponDiscountPercent(String(found.discountPercent));
        setCouponMaxDiscount(String(found.maxDiscount));
        setCouponMinOrder(String(found.minOrder));
        setCouponBadgeText(found.badgeText);
        setCouponIsActive(found.isActive);
      })
      .catch(() => {
        if (active) {
          setError("Failed to load coupon details.");
        }
      })
      .finally(() => {
        if (active) {
          setLoadingExisting(false);
        }
      });

    return () => {
      active = false;
    };
  }, [editingCouponId]);

  const parsedMinOrder = Number(couponMinOrder);
  const parsedMaxDiscount = Number(couponMaxDiscount);
  const parsedPercent = Number(couponDiscountPercent);
  const previewMinOrder =
    Number.isFinite(parsedMinOrder) && parsedMinOrder >= 0
      ? Math.round(parsedMinOrder)
      : 200;
  const previewMaxDiscount =
    Number.isFinite(parsedMaxDiscount) && parsedMaxDiscount > 0
      ? Math.round(parsedMaxDiscount)
      : 100;
  const previewPercent =
    couponDiscountType === "flat"
      ? 100
      : Number.isFinite(parsedPercent) && parsedPercent > 0
        ? Math.min(100, Math.round(parsedPercent))
        : 20;

  const previewCode =
    couponCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "") || "SAVE20";
  const previewBadge = couponBadgeText.trim().toUpperCase() || "OFFER";
  const previewTitle =
    couponTitle.trim() ||
    (couponDiscountType === "flat"
      ? `Flat ₹${previewMaxDiscount} OFF`
      : `${previewPercent}% OFF Above ₹${previewMinOrder}`);
  const previewDescription =
    couponDescription.trim() ||
    (couponDiscountType === "flat"
      ? `Spend ₹${previewMinOrder}+ and get flat ₹${previewMaxDiscount} off`
      : `Spend ₹${previewMinOrder}+ and get ${previewPercent}% off (up to ₹${previewMaxDiscount})`);

  async function handleSaveCoupon(e: FormEvent) {
    e.preventDefault();
    setError(null);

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

    setSaving(true);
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
        return;
      }

      const mode = editingCouponId ? "updated" : "created";
      router.push(
        `/settings?couponSaved=${encodeURIComponent(normalizedCode)}&couponMode=${mode}&minOrder=${encodeURIComponent(String(minOrder))}`,
      );
      router.refresh();
    } catch {
      setError("Network error while saving coupon code.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell
      title={editingCouponId ? "Edit Coupon" : "Add Coupon"}
      subtitle={
        editingCouponId
          ? "Update coupon code rules, discount limits, and customer visibility"
          : "Configure a new promo code and required discount rules for customers"
      }
      onBack={() => router.push("/settings")}
      backLabel="Back to Settings"
      action={
        <Link href="/settings" className="btn-outline">
          <ArrowLeftIcon />
          <span>Back to Settings</span>
        </Link>
      }
    >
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

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Required Coupon Details</h3>
              <p className="card-subtitle">
                Fields marked with * are required to validate discounts in
                customer cart and backend checkout.
              </p>
            </div>
            <span className={couponIsActive ? "badge-solid-red" : "badge-white"}>
              {couponIsActive ? "Active" : "Disabled"}
            </span>
          </div>

          {loadingExisting ? (
            <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
              Loading coupon details...
            </p>
          ) : (
            <form onSubmit={handleSaveCoupon} className="form-grid">
              <div className="form-field">
                <label className="form-label" htmlFor="coupon-code">
                  Coupon Code *
                </label>
                <input
                  id="coupon-code"
                  className="input"
                  placeholder="e.g. SAVE20"
                  minLength={3}
                  maxLength={24}
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  required
                />
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  3–24 characters (letters, numbers, hyphen or underscore)
                </span>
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
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Minimum item subtotal required before GST and delivery fee
                </span>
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
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {couponDiscountType === "flat"
                    ? "Exact rupee amount deducted from the customer's bill"
                    : "Maximum rupee savings allowed per order"}
                </span>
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
                  onChange={(e) =>
                    setCouponBadgeText(e.target.value.toUpperCase())
                  }
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="coupon-title">
                  Offer Title
                </label>
                <input
                  id="coupon-title"
                  className="input"
                  placeholder={
                    couponDiscountType === "flat"
                      ? `e.g. Flat ₹${previewMaxDiscount} OFF`
                      : `e.g. ${previewPercent}% OFF Above ₹${previewMinOrder}`
                  }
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
                  placeholder="Auto-generated from discount rules if left blank"
                  value={couponDescription}
                  onChange={(e) => setCouponDescription(e.target.value)}
                />
              </div>

              <div
                className="form-field-full"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  paddingTop: 10,
                  borderTop: "1px solid var(--border-light)",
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
                    {couponIsActive
                      ? "Active for customers (shown in Flutter app)"
                      : "Disabled (hidden from customers)"}
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Link href="/settings" className="btn-outline">
                    Cancel
                  </Link>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={saving}
                  >
                    {saving
                      ? "Saving..."
                      : editingCouponId
                        ? "Update Coupon"
                        : "Create Coupon"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Customer Offer Preview &amp; Rule Summary</h3>
              <p className="card-subtitle">
                How this coupon appears in the customer app and affects order
                billing
              </p>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              padding: 16,
              borderRadius: 12,
              border: "1px solid var(--border-light)",
              background: "var(--bg-subtle)",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="badge-solid-red">{previewBadge}</span>
                <span className="badge-red" style={{ fontWeight: 700 }}>
                  {previewCode}
                </span>
              </div>
              <div className="table-cell-title">{previewTitle}</div>
              <div className="table-cell-sub">{previewDescription}</div>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 4,
                fontSize: 13,
              }}
            >
              <div>
                <strong>Discount:</strong>{" "}
                {couponDiscountType === "flat"
                  ? `Flat ₹${previewMaxDiscount} OFF`
                  : `${previewPercent}% OFF (capped at ₹${previewMaxDiscount})`}
              </div>
              <div>
                <strong>Minimum Spend:</strong> ₹{previewMinOrder}+ subtotal
              </div>
              <div>
                <strong>Status:</strong>{" "}
                {couponIsActive ? "Visible & redeemable" : "Disabled"}
              </div>
            </div>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

export default function CouponFormPage() {
  return (
    <Suspense fallback={null}>
      <CouponFormContent />
    </Suspense>
  );
}
