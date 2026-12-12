"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AdminShell } from "@/components/AdminShell";
import { ArrowLeftIcon, MealTimeIcon, PlusIcon } from "@/components/Icons";
import type { AdminCategory, AdminMealTime } from "@/lib/admin-types";

interface MealTimeWithMeta extends AdminMealTime {
  productCount?: number;
  isOpenNow?: boolean;
}

type ActiveForm = "category" | "mealTime" | null;

function formatTime12h(value: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return value;
  const hour24 = Number.parseInt(match[1], 10);
  const minute = match[2];
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minute} ${period}`;
}

export default function CategoriesPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [mealTimes, setMealTimes] = useState<MealTimeWithMeta[]>([]);
  const [search, setSearch] = useState("");

  // Active inline form state (no popup modal)
  const [activeForm, setActiveForm] = useState<ActiveForm>(null);

  // Category form state
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [catName, setCatName] = useState("");
  const [catSubtitle, setCatSubtitle] = useState("");
  const [catImageUrl, setCatImageUrl] = useState("");
  const [catMealTimeIds, setCatMealTimeIds] = useState<string[]>([]);
  const [catIsActive, setCatIsActive] = useState(true);

  // Meal Time form state
  const [editingMealTimeId, setEditingMealTimeId] = useState<string | null>(
    null,
  );
  const [mealTimeName, setMealTimeName] = useState("");
  const [mealTimeStart, setMealTimeStart] = useState("08:00");
  const [mealTimeEnd, setMealTimeEnd] = useState("11:30");
  const [mealTimeIsActive, setMealTimeIsActive] = useState(true);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [catsRes, mealRes] = await Promise.all([
      fetch("/api/admin/categories"),
      fetch("/api/admin/meal-times"),
    ]);
    const catsJson = (await catsRes.json()) as { categories?: AdminCategory[] };
    const mealJson = (await mealRes.json()) as {
      mealTimes?: MealTimeWithMeta[];
    };
    setCategories(catsJson.categories ?? []);
    setMealTimes(mealJson.mealTimes ?? []);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function resetForms() {
    setActiveForm(null);
    setEditingCategoryId(null);
    setCatName("");
    setCatSubtitle("");
    setCatImageUrl("");
    setCatMealTimeIds([]);
    setCatIsActive(true);
    setEditingMealTimeId(null);
    setMealTimeName("");
    setMealTimeStart("08:00");
    setMealTimeEnd("11:30");
    setMealTimeIsActive(true);
    setFormError(null);
  }

  function openAddCategory() {
    resetForms();
    const defaultMealIds = mealTimes
      .filter((mt) => mt.id === "lunch" || mt.id === "dinner")
      .map((mt) => mt.id);
    setCatMealTimeIds(
      defaultMealIds.length > 0
        ? defaultMealIds
        : mealTimes.slice(0, 1).map((mt) => mt.id),
    );
    setNotice(null);
    setActiveForm("category");
  }

  function startEditCategory(category: AdminCategory) {
    resetForms();
    setEditingCategoryId(category.id);
    setCatName(category.name);
    setCatSubtitle(category.subtitle);
    setCatImageUrl(category.imageUrl);
    setCatMealTimeIds(category.mealTimeIds ?? []);
    setCatIsActive(category.isActive);
    setNotice(null);
    setActiveForm("category");
  }

  function toggleCategoryMealTime(mealTimeId: string) {
    setCatMealTimeIds((prev) =>
      prev.includes(mealTimeId)
        ? prev.filter((id) => id !== mealTimeId)
        : [...prev, mealTimeId],
    );
  }

  function openAddMealTime() {
    resetForms();
    setNotice(null);
    setActiveForm("mealTime");
  }

  function startEditMealTime(mealTime: MealTimeWithMeta) {
    resetForms();
    setEditingMealTimeId(mealTime.id);
    setMealTimeName(mealTime.name);
    setMealTimeStart(mealTime.startTime || "08:00");
    setMealTimeEnd(mealTime.endTime || "11:30");
    setMealTimeIsActive(mealTime.isActive);
    setNotice(null);
    setActiveForm("mealTime");
  }

  async function handleCategorySubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    if (!catName.trim()) {
      setFormError("Please enter a category name.");
      return;
    }

    if (catMealTimeIds.length === 0) {
      setFormError("Please select at least one meal time for this category.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: editingCategoryId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingCategoryId ? { id: editingCategoryId } : {}),
          name: catName,
          subtitle: catSubtitle,
          imageUrl: catImageUrl,
          mealTimeIds: catMealTimeIds,
          isActive: catIsActive,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(json.error ?? "Failed to save category.");
      } else {
        setNotice(
          editingCategoryId
            ? `Updated category "${catName.trim()}".`
            : `Added category "${catName.trim()}".`,
        );
        resetForms();
        await loadData();
      }
    } catch {
      setFormError("Network error while saving category.");
    } finally {
      setSaving(false);
    }
  }

  async function handleMealTimeSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    const trimmed = mealTimeName.trim();
    if (!trimmed) {
      setFormError("Please enter a meal time name.");
      return;
    }

    if (!mealTimeStart || !mealTimeEnd || mealTimeStart === mealTimeEnd) {
      setFormError("Please choose valid and distinct start and end times.");
      return;
    }

    const isDuplicate = mealTimes.some(
      (mt) =>
        mt.id !== editingMealTimeId &&
        mt.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (isDuplicate) {
      setFormError(`Meal time "${trimmed}" already exists.`);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/meal-times", {
        method: editingMealTimeId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingMealTimeId ? { id: editingMealTimeId } : {}),
          name: trimmed,
          startTime: mealTimeStart,
          endTime: mealTimeEnd,
          isActive: mealTimeIsActive,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(json.error ?? "Failed to save meal time.");
      } else {
        setNotice(
          editingMealTimeId
            ? `Updated meal time "${trimmed}" (${formatTime12h(mealTimeStart)} – ${formatTime12h(mealTimeEnd)}).`
            : `Added meal time "${trimmed}" (${formatTime12h(mealTimeStart)} – ${formatTime12h(mealTimeEnd)}).`,
        );
        resetForms();
        await loadData();
      }
    } catch {
      setFormError("Network error while saving meal time.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleCategoryActive(category: AdminCategory) {
    await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: category.id, isActive: !category.isActive }),
    });
    await loadData();
  }

  async function handleDeleteCategory(category: AdminCategory) {
    const res = await fetch(
      `/api/admin/categories?id=${encodeURIComponent(category.id)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      if (editingCategoryId === category.id) resetForms();
      setNotice(`Removed category "${category.name}".`);
      await loadData();
    }
  }

  async function handleToggleMealTimeActive(mealTime: MealTimeWithMeta) {
    await fetch("/api/admin/meal-times", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: mealTime.id, isActive: !mealTime.isActive }),
    });
    await loadData();
  }

  async function handleDeleteMealTime(mealTime: MealTimeWithMeta) {
    const res = await fetch(
      `/api/admin/meal-times?id=${encodeURIComponent(mealTime.id)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      if (editingMealTimeId === mealTime.id) resetForms();
      setNotice(`Deleted meal time "${mealTime.name}".`);
      await loadData();
    }
  }

  const filteredCategories = categories.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.subtitle.toLowerCase().includes(q) ||
      c.mealTimes.some((mt) => mt.toLowerCase().includes(q))
    );
  });

  const subtitleText =
    activeForm === "category"
      ? editingCategoryId
        ? "Update category details, meal times, and menu visibility"
        : "Create a new menu category and assign its default meal times"
      : activeForm === "mealTime"
        ? editingMealTimeId
          ? "Update meal time name, serving hours, and availability"
          : "Create a meal slot with automatic serving hours"
        : "Click any meal time card to view its dishes and manage serving hours";

  return (
    <AdminShell
      title="Categories"
      subtitle={subtitleText}
      action={
        activeForm ? (
          <button type="button" className="btn-outline" onClick={resetForms}>
            <ArrowLeftIcon />
            <span>Back to Categories</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn-primary"
            onClick={openAddCategory}
          >
            <PlusIcon />
            <span>Add New Category</span>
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

      {activeForm === "category" ? (
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                {editingCategoryId ? "Edit Category" : "Add New Category"}
              </h3>
              <p className="card-subtitle">
                {editingCategoryId
                  ? "Update category details and default meal times"
                  : "Products added under this category automatically inherit these meal times"}
              </p>
            </div>
            <button type="button" className="btn-outline" onClick={resetForms}>
              Cancel
            </button>
          </div>

          {formError && (
            <div className="alert-banner">
              <span>{formError}</span>
              <button
                type="button"
                className="btn-danger-ghost"
                onClick={() => setFormError(null)}
              >
                Close
              </button>
            </div>
          )}

          <form onSubmit={handleCategorySubmit} className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="cat-name">
                Category Name *
              </label>
              <input
                id="cat-name"
                className="input"
                placeholder="e.g. Biryani, South Indian"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="cat-subtitle">
                Subtitle
              </label>
              <input
                id="cat-subtitle"
                className="input"
                placeholder="e.g. Veg, Chicken & Mutton dum biryani"
                value={catSubtitle}
                onChange={(e) => setCatSubtitle(e.target.value)}
              />
            </div>

            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="cat-img">
                Image URL
              </label>
              <input
                id="cat-img"
                className="input"
                placeholder="https://images.unsplash.com/..."
                value={catImageUrl}
                onChange={(e) => setCatImageUrl(e.target.value)}
              />
            </div>

            <div className="form-field form-field-full">
              <span className="form-label">
                Default Meal Times *{" "}
                <span
                  style={{
                    fontWeight: 500,
                    color: "var(--text-muted)",
                    fontSize: 12,
                  }}
                >
                  (New products in this category automatically go into these meal times)
                </span>
              </span>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 10,
                  marginTop: 2,
                }}
              >
                {mealTimes.map((mt) => {
                  const checked = catMealTimeIds.includes(mt.id);
                  return (
                    <label
                      key={mt.id}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "9px 14px",
                        borderRadius: 10,
                        border: checked
                          ? "1.5px solid var(--red-primary)"
                          : "1.5px solid #e5d5d5",
                        background: checked ? "var(--bg-red-soft)" : "#ffffff",
                        color: checked
                          ? "var(--red-primary)"
                          : "var(--text-dark)",
                        fontSize: 13.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCategoryMealTime(mt.id)}
                        style={{ accentColor: "#dc2626", cursor: "pointer" }}
                      />
                      <span>
                        {mt.name} ({formatTime12h(mt.startTime)} –{" "}
                        {formatTime12h(mt.endTime)})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div
              className="form-field-full"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid var(--border-light)",
                background: "var(--bg-subtle)",
              }}
            >
              <div>
                <div className="form-toggle-title">Visible on Menu</div>
                <div className="form-toggle-subtitle">
                  Show this category to customers
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={catIsActive}
                onClick={() => setCatIsActive((v) => !v)}
                className={`toggle-switch ${catIsActive ? "toggle-switch-on" : ""}`}
              >
                <span className="toggle-knob" />
              </button>
            </div>

            <div
              className="form-field-full"
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
                marginTop: 6,
              }}
            >
              <button
                type="button"
                className="btn-outline"
                onClick={resetForms}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                <PlusIcon />
                <span>
                  {saving
                    ? "Saving..."
                    : editingCategoryId
                      ? "Save Category"
                      : "Create Category"}
                </span>
              </button>
            </div>
          </form>
        </section>
      ) : activeForm === "mealTime" ? (
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                {editingMealTimeId ? "Edit Meal Time" : "Add New Meal Time"}
              </h3>
              <p className="card-subtitle">
                {editingMealTimeId
                  ? "Update serving hours — dishes outside these hours are automatically hidden from customers"
                  : "Set a unique name and serving hours (e.g. Breakfast: 8:00 AM to 11:30 AM)"}
              </p>
            </div>
            <button type="button" className="btn-outline" onClick={resetForms}>
              Cancel
            </button>
          </div>

          {formError && (
            <div className="alert-banner">
              <span>{formError}</span>
              <button
                type="button"
                className="btn-danger-ghost"
                onClick={() => setFormError(null)}
              >
                Close
              </button>
            </div>
          )}

          <form onSubmit={handleMealTimeSubmit} className="form-grid">
            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="meal-time-name">
                Meal Time Name *
              </label>
              <input
                id="meal-time-name"
                className="input"
                placeholder="e.g. Breakfast, Lunch, Dinner, Evening Snacks"
                value={mealTimeName}
                onChange={(e) => setMealTimeName(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="meal-time-start">
                Start Time *
              </label>
              <input
                id="meal-time-start"
                type="time"
                className="input"
                value={mealTimeStart}
                onChange={(e) => setMealTimeStart(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="meal-time-end">
                End Time *
              </label>
              <input
                id="meal-time-end"
                type="time"
                className="input"
                value={mealTimeEnd}
                onChange={(e) => setMealTimeEnd(e.target.value)}
                required
              />
            </div>

            <div
              className="form-field-full"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid var(--border-light)",
                background: "var(--bg-subtle)",
              }}
            >
              <div>
                <div className="form-toggle-title">Active Meal Time</div>
                <div className="form-toggle-subtitle">
                  Dishes in this meal time only show during{" "}
                  {formatTime12h(mealTimeStart)} – {formatTime12h(mealTimeEnd)}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={mealTimeIsActive}
                onClick={() => setMealTimeIsActive((v) => !v)}
                className={`toggle-switch ${mealTimeIsActive ? "toggle-switch-on" : ""}`}
              >
                <span className="toggle-knob" />
              </button>
            </div>

            <div
              className="form-field-full"
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
                marginTop: 6,
              }}
            >
              <button
                type="button"
                className="btn-outline"
                onClick={resetForms}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                <PlusIcon />
                <span>
                  {saving
                    ? "Saving..."
                    : editingMealTimeId
                      ? "Save Meal Time"
                      : "Create Meal Time"}
                </span>
              </button>
            </div>
          </form>
        </section>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          {/* Meal Times inside Categories Section */}
          <section className="card">
            <div className="toolbar">
              <div>
                <h3 className="card-title">Meal Times ({mealTimes.length})</h3>
                <p className="card-subtitle">
                  Time-based serving windows — dishes are hidden automatically once their window ends. Click any card to view its dishes.
                </p>
              </div>
              <button
                type="button"
                className="btn-outline"
                onClick={openAddMealTime}
              >
                <PlusIcon />
                <span>Add Meal Time</span>
              </button>
            </div>

            <div className="cards-grid-4">
              {mealTimes.map((mealTime) => {
                const dishCount = mealTime.productCount ?? 0;
                const statusLabel = !mealTime.isActive
                  ? "Disabled"
                  : mealTime.isOpenNow
                    ? "Live Now"
                    : "Off Hours";

                return (
                  <article
                    key={mealTime.id}
                    onClick={() =>
                      router.push(
                        `/categories/meal-time?id=${encodeURIComponent(mealTime.id)}`,
                      )
                    }
                    style={{
                      background: "#ffffff",
                      border: mealTime.isActive
                        ? "1px solid var(--red-border)"
                        : "1px solid var(--border-light)",
                      borderRadius: 16,
                      padding: 14,
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                      gap: 12,
                      boxShadow: "var(--shadow-sm)",
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: 10,
                          minWidth: 0,
                          flex: 1,
                        }}
                      >
                        <div
                          className="kpi-icon"
                          style={{ width: 38, height: 38 }}
                        >
                          <MealTimeIcon />
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <h4
                            style={{
                              margin: 0,
                              fontSize: 15.5,
                              lineHeight: 1.3,
                              fontWeight: 700,
                              color: "var(--text-dark)",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {mealTime.name}
                          </h4>
                          <div
                            style={{
                              fontSize: 12.5,
                              lineHeight: 1.35,
                              color: "var(--red-primary)",
                              fontWeight: 600,
                              marginTop: 3,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatTime12h(mealTime.startTime)} –{" "}
                            {formatTime12h(mealTime.endTime)}
                          </div>
                          <div
                            style={{
                              fontSize: 12,
                              lineHeight: 1.35,
                              color: "var(--text-muted)",
                              fontWeight: 500,
                              marginTop: 2,
                            }}
                          >
                            {dishCount} dish{dishCount === 1 ? "" : "es"} • Click to open
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={mealTime.isActive}
                        aria-label={`Toggle ${mealTime.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleMealTimeActive(mealTime);
                        }}
                        className={`toggle-switch ${mealTime.isActive ? "toggle-switch-on" : ""}`}
                      >
                        <span className="toggle-knob" />
                      </button>
                    </div>

                    <div
                      style={{
                        marginTop: "auto",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingTop: 10,
                        borderTop: "1px solid var(--border-light)",
                        gap: 8,
                      }}
                    >
                      <span
                        className={
                          mealTime.isOpenNow && mealTime.isActive
                            ? "badge-solid-red"
                            : "badge-white"
                        }
                      >
                        {statusLabel}
                      </span>

                      <div
                        style={{ display: "flex", alignItems: "center", gap: 6 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="btn-outline"
                          style={{ padding: "6px 10px", fontSize: 12.5 }}
                          onClick={() => startEditMealTime(mealTime)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-danger-ghost"
                          style={{ padding: "6px 10px", fontSize: 12.5 }}
                          onClick={() => handleDeleteMealTime(mealTime)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Menu Categories Table */}
          <section className="card">
            <div className="toolbar">
              <div>
                <h3 className="card-title">
                  All Categories ({filteredCategories.length})
                </h3>
                <p className="card-subtitle">
                  Each category automatically assigns its default meal times to new products
                </p>
              </div>
              <div
                className="toolbar-filters"
                style={{ justifyContent: "flex-end" }}
              >
                <input
                  className="input"
                  style={{ maxWidth: 240 }}
                  placeholder="Search categories..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th style={{ minWidth: 290 }}>Default Meal Times</th>
                    <th style={{ width: 120 }}>Status</th>
                    <th style={{ width: 170, textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCategories.map((category) => (
                    <tr key={category.id}>
                      <td>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 12,
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={category.imageUrl}
                            alt={category.name}
                            className="thumb-img"
                          />
                          <div>
                            <div className="table-cell-title">
                              {category.name}
                            </div>
                            <div className="table-cell-sub">
                              {category.subtitle}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="meal-pill-group">
                          {(category.mealTimes ?? []).map((mtName) => (
                            <span key={mtName} className="badge-red">
                              {mtName}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleToggleCategoryActive(category)}
                          className={
                            category.isActive
                              ? "badge-solid-red"
                              : "badge-white"
                          }
                          style={{ cursor: "pointer" }}
                        >
                          {category.isActive ? "Active" : "Hidden"}
                        </button>
                      </td>
                      <td>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "flex-end",
                            gap: 8,
                          }}
                        >
                          <button
                            type="button"
                            className="btn-outline"
                            onClick={() => startEditCategory(category)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-danger-ghost"
                            onClick={() => handleDeleteCategory(category)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredCategories.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        style={{
                          textAlign: "center",
                          color: "var(--text-muted)",
                        }}
                      >
                        No matching categories found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </AdminShell>
  );
}
