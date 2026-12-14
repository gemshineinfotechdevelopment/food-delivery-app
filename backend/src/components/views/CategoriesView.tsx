"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AdminShell, type PanelRole } from "@/components/AdminShell";
import { ArrowLeftIcon, PlusIcon } from "@/components/Icons";
import type { AdminCategory, AdminMealTime } from "@/lib/admin-types";

function formatTime12h(value: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return value;
  const hour24 = Number.parseInt(match[1], 10);
  const minute = match[2];
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minute} ${period}`;
}

export function CategoriesView({ role = "super-admin" }: { role?: PanelRole }) {
  const canEditOrDelete = role === "super-admin";
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [mealTimes, setMealTimes] = useState<AdminMealTime[]>([]);
  const [search, setSearch] = useState("");

  // Inline form state (no popup modal)
  const [showForm, setShowForm] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [catName, setCatName] = useState("");
  const [catSubtitle, setCatSubtitle] = useState("");
  const [catImageUrl, setCatImageUrl] = useState("");
  const [catMealTimeIds, setCatMealTimeIds] = useState<string[]>([]);
  const [catIsActive, setCatIsActive] = useState(true);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [catsRes, mealRes] = await Promise.all([
      fetch("/api/admin/categories"),
      fetch("/api/admin/meal-times"),
    ]);
    const catsJson = (await catsRes.json()) as { categories?: AdminCategory[] };
    const mealJson = (await mealRes.json()) as { mealTimes?: AdminMealTime[] };
    setCategories(catsJson.categories ?? []);
    setMealTimes(mealJson.mealTimes ?? []);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function resetForm() {
    setShowForm(false);
    setEditingCategoryId(null);
    setCatName("");
    setCatSubtitle("");
    setCatImageUrl("");
    setCatMealTimeIds([]);
    setCatIsActive(true);
    setFormError(null);
  }

  function openAddCategory() {
    resetForm();
    const defaultMealIds = mealTimes
      .filter((mt) => mt.id === "lunch" || mt.id === "dinner")
      .map((mt) => mt.id);
    setCatMealTimeIds(
      defaultMealIds.length > 0
        ? defaultMealIds
        : mealTimes.slice(0, 1).map((mt) => mt.id),
    );
    setNotice(null);
    setShowForm(true);
  }

  function startEditCategory(category: AdminCategory) {
    if (!canEditOrDelete) return;
    resetForm();
    setEditingCategoryId(category.id);
    setCatName(category.name);
    setCatSubtitle(category.subtitle);
    setCatImageUrl(category.imageUrl);
    setCatMealTimeIds(category.mealTimeIds ?? []);
    setCatIsActive(category.isActive);
    setNotice(null);
    setShowForm(true);
  }

  function toggleCategoryMealTime(mealTimeId: string) {
    setCatMealTimeIds((prev) =>
      prev.includes(mealTimeId)
        ? prev.filter((id) => id !== mealTimeId)
        : [...prev, mealTimeId],
    );
  }

  async function handleCategorySubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    if (editingCategoryId && !canEditOrDelete) {
      setFormError("Editing categories is restricted to Super Admin.");
      return;
    }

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
        resetForm();
        await loadData();
      }
    } catch {
      setFormError("Network error while saving category.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleCategoryActive(category: AdminCategory) {
    if (!canEditOrDelete) return;
    await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: category.id, isActive: !category.isActive }),
    });
    await loadData();
  }

  async function handleDeleteCategory(category: AdminCategory) {
    if (!canEditOrDelete) return;
    const res = await fetch(
      `/api/admin/categories?id=${encodeURIComponent(category.id)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      if (editingCategoryId === category.id) resetForm();
      setNotice(`Removed category "${category.name}".`);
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

  return (
    <AdminShell
      role={role}
      title="Categories"
      subtitle={
        showForm
          ? editingCategoryId
            ? "Update category details, meal times, and menu visibility"
            : "Create a new menu category and assign its default meal times"
          : canEditOrDelete
            ? "Organize menu categories, edit or remove items, and map default meal times"
            : "View menu categories or add a new category"
      }
      action={
        showForm ? (
          <button type="button" className="btn-outline" onClick={resetForm}>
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

      {showForm ? (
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
            <button type="button" className="btn-outline" onClick={resetForm}>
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
                onClick={resetForm}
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
      ) : (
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
                  {canEditOrDelete && (
                    <th style={{ width: 170, textAlign: "right" }}>Actions</th>
                  )}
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
                      {canEditOrDelete ? (
                        <button
                          type="button"
                          onClick={() => handleToggleCategoryActive(category)}
                          className={
                            category.isActive ? "badge-solid-red" : "badge-white"
                          }
                          style={{ cursor: "pointer" }}
                        >
                          {category.isActive ? "Active" : "Hidden"}
                        </button>
                      ) : (
                        <span
                          className={
                            category.isActive ? "badge-solid-red" : "badge-white"
                          }
                        >
                          {category.isActive ? "Active" : "Hidden"}
                        </span>
                      )}
                    </td>
                    {canEditOrDelete && (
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
                    )}
                  </tr>
                ))}
                {filteredCategories.length === 0 && (
                  <tr>
                    <td
                      colSpan={canEditOrDelete ? 4 : 3}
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
      )}
    </AdminShell>
  );
}
