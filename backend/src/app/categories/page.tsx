"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AdminShell } from "@/components/AdminShell";
import { ArrowLeftIcon, MealTimeIcon, PlusIcon } from "@/components/Icons";
import type { AdminCategory, AdminMealTime } from "@/lib/admin-types";

interface MealTimeWithCount extends AdminMealTime {
  productCount?: number;
}

type ActiveForm = "category" | "mealTime" | null;

export default function CategoriesPage() {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [mealTimes, setMealTimes] = useState<MealTimeWithCount[]>([]);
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
  const [catIsActive, setCatIsActive] = useState(true);

  // Meal Time form state
  const [editingMealTimeId, setEditingMealTimeId] = useState<string | null>(
    null,
  );
  const [mealTimeName, setMealTimeName] = useState("");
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
      mealTimes?: MealTimeWithCount[];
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
    setCatIsActive(true);
    setEditingMealTimeId(null);
    setMealTimeName("");
    setMealTimeIsActive(true);
    setFormError(null);
  }

  function openAddCategory() {
    resetForms();
    setNotice(null);
    setActiveForm("category");
  }

  function startEditCategory(category: AdminCategory) {
    resetForms();
    setEditingCategoryId(category.id);
    setCatName(category.name);
    setCatSubtitle(category.subtitle);
    setCatImageUrl(category.imageUrl);
    setCatIsActive(category.isActive);
    setNotice(null);
    setActiveForm("category");
  }

  function openAddMealTime() {
    resetForms();
    setNotice(null);
    setActiveForm("mealTime");
  }

  function startEditMealTime(mealTime: MealTimeWithCount) {
    resetForms();
    setEditingMealTimeId(mealTime.id);
    setMealTimeName(mealTime.name);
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
          isActive: mealTimeIsActive,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(json.error ?? "Failed to save meal time.");
      } else {
        setNotice(
          editingMealTimeId
            ? `Updated meal time "${trimmed}".`
            : `Added meal time "${trimmed}".`,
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

  async function handleToggleMealTimeActive(mealTime: MealTimeWithCount) {
    await fetch("/api/admin/meal-times", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: mealTime.id, isActive: !mealTime.isActive }),
    });
    await loadData();
  }

  async function handleDeleteMealTime(mealTime: MealTimeWithCount) {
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
      c.name.toLowerCase().includes(q) || c.subtitle.toLowerCase().includes(q)
    );
  });

  const subtitleText =
    activeForm === "category"
      ? editingCategoryId
        ? "Update category details and menu visibility"
        : "Create a new menu category"
      : activeForm === "mealTime"
        ? editingMealTimeId
          ? "Update meal time name and availability"
          : "Create a new meal slot (e.g. Breakfast, Lunch, Dinner)"
        : "Manage menu categories and meal times (Breakfast, Lunch, Dinner, Evening Snacks)";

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
                  ? "Update category details and menu visibility"
                  : "Organize dishes under clean kitchen categories"}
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
                <div style={{ fontSize: 13, fontWeight: 700 }}>
                  Visible on Menu
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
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
                  ? "Rename or toggle visibility for this meal time"
                  : "Meal time names must be unique (e.g. Breakfast, Lunch, Dinner, Evening Snacks)"}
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
                <div style={{ fontSize: 13, fontWeight: 700 }}>
                  Active Meal Time
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  Available for selection in Add/Edit Product forms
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
                <h3 className="card-title">
                  Meal Times ({mealTimes.length})
                </h3>
                <p className="card-subtitle">
                  Breakfast, Lunch, Dinner, Evening Snacks — enable, edit, or add serving times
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

            <div className="cards-grid-3">
              {mealTimes.map((mealTime) => (
                <article
                  key={mealTime.id}
                  style={{
                    background: "#ffffff",
                    border: mealTime.isActive
                      ? "1px solid var(--red-border)"
                      : "1px solid var(--border-light)",
                    borderRadius: 16,
                    padding: 16,
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                    boxShadow: "var(--shadow-sm)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 10 }}
                    >
                      <div
                        className="kpi-icon"
                        style={{ width: 38, height: 38 }}
                      >
                        <MealTimeIcon />
                      </div>
                      <div>
                        <h4
                          style={{
                            margin: 0,
                            fontSize: 15,
                            fontWeight: 800,
                            color: "var(--text-dark)",
                          }}
                        >
                          {mealTime.name}
                        </h4>
                        <span
                          style={{
                            fontSize: 12,
                            color: "var(--text-muted)",
                            fontWeight: 600,
                          }}
                        >
                          {mealTime.productCount ?? 0} product
                          {(mealTime.productCount ?? 0) === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={mealTime.isActive}
                      aria-label={`Toggle ${mealTime.name}`}
                      onClick={() => handleToggleMealTimeActive(mealTime)}
                      className={`toggle-switch ${mealTime.isActive ? "toggle-switch-on" : ""}`}
                    >
                      <span className="toggle-knob" />
                    </button>
                  </div>

                  <div
                    style={{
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
                        mealTime.isActive ? "badge-solid-red" : "badge-white"
                      }
                    >
                      {mealTime.isActive ? "Enabled" : "Disabled"}
                    </span>

                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        className="btn-outline"
                        onClick={() => startEditMealTime(mealTime)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-danger-ghost"
                        onClick={() => handleDeleteMealTime(mealTime)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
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
                  Toggle visibility, edit details, or delete categories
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
                    <th>Status</th>
                    <th>Actions</th>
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
                            <div style={{ fontWeight: 700 }}>
                              {category.name}
                            </div>
                            <div
                              style={{
                                fontSize: 12,
                                color: "var(--text-muted)",
                              }}
                            >
                              {category.subtitle}
                            </div>
                          </div>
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
                        <div style={{ display: "flex", gap: 8 }}>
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
                        colSpan={3}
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
