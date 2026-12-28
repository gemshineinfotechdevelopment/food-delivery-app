"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import { AdminShell, type PanelRole } from "@/components/AdminShell";
import { AvailabilitySwitch } from "@/components/AvailabilitySwitch";
import {
  ArrowLeftIcon,
  CloseIcon,
  EditIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from "@/components/Icons";
import { ProductImageUpload } from "@/components/ProductImageUpload";
import type { AdminCategory, AdminFoodItem } from "@/lib/admin-types";
import { suggestNextCategoryNumber } from "@/lib/category-numbering";

export function CategoriesView({ role = "super-admin" }: { role?: PanelRole }) {
  const router = useRouter();
  const canEditOrDelete = role === "super-admin";
  const basePath = role === "admin" ? "/admin/categories" : "/categories";

  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [products, setProducts] = useState<AdminFoodItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "hidden">(
    "all",
  );

  // Add / Edit Category form
  const [showForm, setShowForm] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [catName, setCatName] = useState("");
  const [catNumber, setCatNumber] = useState("");
  const [catSubtitle, setCatSubtitle] = useState("");
  const [catImageUrl, setCatImageUrl] = useState("");
  const [catIsActive, setCatIsActive] = useState(true);

  const [confirmDeleteCat, setConfirmDeleteCat] =
    useState<AdminCategory | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingCatId, setTogglingCatId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [catsRes, foodsRes] = await Promise.all([
        fetch("/api/admin/categories"),
        fetch("/api/admin/foods"),
      ]);
      const [catsJson, foodsJson] = (await Promise.all([
        catsRes.json(),
        foodsRes.json(),
      ])) as [{ categories?: AdminCategory[] }, { foods?: AdminFoodItem[] }];
      setCategories(catsJson.categories ?? []);
      setProducts(foodsJson.foods ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const productCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.category_id, (map.get(p.category_id) ?? 0) + 1);
    }
    return map;
  }, [products]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((c) => {
      if (statusFilter === "active" && !c.isActive) return false;
      if (statusFilter === "hidden" && c.isActive) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        String(c.categoryNumber ?? "").includes(q)
      );
    });
  }, [categories, search, statusFilter]);

  function resetForm() {
    setShowForm(false);
    setEditingCategoryId(null);
    setCatName("");
    setCatNumber("");
    setCatSubtitle("");
    setCatImageUrl("");
    setCatIsActive(true);
    setImageUploading(false);
    setFormError(null);
  }

  function openAddCategory() {
    resetForm();
    setCatNumber(String(suggestNextCategoryNumber(categories)));
    setNotice(null);
    setShowForm(true);
  }

  function startEditCategory(category: AdminCategory) {
    if (!canEditOrDelete) return;
    resetForm();
    setEditingCategoryId(category.id);
    setCatName(category.name);
    setCatNumber(
      category.categoryNumber !== undefined
        ? String(category.categoryNumber)
        : "",
    );
    setCatSubtitle(category.subtitle);
    setCatImageUrl(category.imageUrl);
    setCatIsActive(category.isActive);
    setNotice(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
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

    const parsedNum = Number.parseInt(catNumber.trim(), 10);
    if (!Number.isInteger(parsedNum) || parsedNum <= 0) {
      setFormError("Please enter a valid unique Category ID number (e.g. 10, 20, 30).");
      return;
    }

    const duplicateNumber = categories.find(
      (c) => c.id !== editingCategoryId && c.categoryNumber === parsedNum,
    );
    if (duplicateNumber) {
      setFormError(
        `Category ID ${parsedNum} is already used by "${duplicateNumber.name}". Choose a unique number.`,
      );
      return;
    }

    if (imageUploading) {
      setFormError("Please wait for the image upload to finish.");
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
          categoryNumber: parsedNum,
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
        resetForm();
        await loadData();
      }
    } catch {
      setFormError("Network error while saving category.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleCategoryActive(
    category: AdminCategory,
    nextActive: boolean,
  ) {
    setTogglingCatId(category.id);
    setNotice(null);
    setCategories((prev) =>
      prev.map((c) =>
        c.id === category.id ? { ...c, isActive: nextActive } : c,
      ),
    );
    try {
      const res = await fetch("/api/admin/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: category.id, isActive: nextActive }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setNotice(json.error ?? `Unable to update "${category.name}".`);
        await loadData();
      } else {
        setNotice(
          `Category "${category.name}" turned ${nextActive ? "ON" : "OFF"}${nextActive ? " (visible to customers)." : " (category & its dishes hidden from customers)."}`,
        );
      }
    } finally {
      setTogglingCatId(null);
    }
  }

  async function handleConfirmDeleteCategory() {
    if (!canEditOrDelete || !confirmDeleteCat) return;
    const count = productCountByCategory.get(confirmDeleteCat.id) ?? 0;
    if (count > 0) {
      setNotice(
        `Move or delete the ${count} product(s) inside "${confirmDeleteCat.name}" before deleting this category.`,
      );
      setConfirmDeleteCat(null);
      return;
    }

    setDeletingId(confirmDeleteCat.id);
    try {
      const res = await fetch(
        `/api/admin/categories?id=${encodeURIComponent(confirmDeleteCat.id)}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        if (editingCategoryId === confirmDeleteCat.id) resetForm();
        setNotice(`Deleted category "${confirmDeleteCat.name}".`);
        setConfirmDeleteCat(null);
        await loadData();
      } else {
        const json = (await res.json()) as { error?: string };
        setNotice(
          json.error ?? `Unable to delete category "${confirmDeleteCat.name}".`,
        );
        setConfirmDeleteCat(null);
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <AdminShell
      role={role}
      title="Categories"
      onBack={showForm ? resetForm : undefined}
      backLabel="All Categories"
      subtitle={
        showForm
          ? editingCategoryId
            ? "Update category details and visibility"
            : "Create a new menu category"
          : "All Categories • Click any category card to manage its dishes"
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
                  ? "Update category details and menu visibility"
                  : "Enter the details for the new menu category"}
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
                placeholder="e.g. Rice, Biryani, Snacks"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="cat-number">
                Unique Category ID Number *
              </label>
              <input
                id="cat-number"
                type="number"
                min={1}
                step={1}
                className="input"
                placeholder="e.g. 10, 20, 30"
                value={catNumber}
                onChange={(e) =>
                  setCatNumber(e.target.value.replace(/[^0-9]/g, ""))
                }
                required
              />
              <span
                style={{
                  display: "block",
                  marginTop: 4,
                  fontSize: 11.5,
                  color: "var(--text-muted)",
                }}
              >
                Products in this category get sequential IDs:{" "}
                <strong>
                  {catNumber
                    ? `${Number(catNumber) * 10 + 1}, ${Number(catNumber) * 10 + 2}, ... ${Number(catNumber) * 10 + 10}, ${Number(catNumber) * 10 + 11}`
                    : "101, 102, ... 110, 111"}
                </strong>
                .
              </span>
            </div>

            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="cat-subtitle">
                Subtitle
              </label>
              <input
                id="cat-subtitle"
                className="input"
                placeholder="Short description of this category"
                value={catSubtitle}
                onChange={(e) => setCatSubtitle(e.target.value)}
              />
            </div>

            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="product-image-upload">
                Category Image
              </label>
              <ProductImageUpload
                value={catImageUrl}
                onChange={setCatImageUrl}
                onUploadingChange={setImageUploading}
                disabled={saving}
                folder="categories"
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
                <div className="form-toggle-title">Active on Menu</div>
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
              <button
                type="submit"
                className="btn-primary"
                disabled={saving || imageUploading}
              >
                <PlusIcon />
                <span>
                  {imageUploading
                    ? "Uploading Image..."
                    : saving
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
        <>
          <section className="card" style={{ marginBottom: 18 }}>
            <div className="toolbar" style={{ marginBottom: 0 }}>
              <div>
                <h3 className="card-title">
                  All Categories ({filteredCategories.length})
                </h3>
                <p className="card-subtitle">
                  Select a category card to view, add, edit, or delete its products
                </p>
              </div>
              <div
                className="toolbar-filters"
                style={{ justifyContent: "flex-end", gap: 10 }}
              >
                <div className="products-search-wrap" style={{ minWidth: 220 }}>
                  <span className="products-search-icon" aria-hidden="true">
                    <SearchIcon />
                  </span>
                  <input
                    type="search"
                    className="input products-search-input"
                    placeholder="Search categories..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <select
                  className="select"
                  aria-label="Filter category status"
                  style={{ maxWidth: 165 }}
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as "all" | "active" | "hidden",
                    )
                  }
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="hidden">Hidden</option>
                </select>
              </div>
            </div>
          </section>

          {loading ? (
            <section className="card">
              <div className="products-state-box">
                <span className="upload-spinner" aria-hidden="true" />
                <p className="products-state-title">Loading categories...</p>
              </div>
            </section>
          ) : filteredCategories.length === 0 ? (
            <section className="card">
              <div className="products-state-box">
                <p className="products-state-title">No categories found</p>
                <p className="products-state-sub">
                  Try clearing your search or create a new category.
                </p>
              </div>
            </section>
          ) : (
            <div className="cat-cards-grid">
              {filteredCategories.map((category) => {
                const count = productCountByCategory.get(category.id) ?? 0;
                const targetHref = `${basePath}/${encodeURIComponent(category.id)}`;

                return (
                  <article
                    key={category.id}
                    className="cat-card"
                    role="link"
                    tabIndex={0}
                    onClick={() => router.push(targetHref)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        router.push(targetHref);
                      }
                    }}
                  >
                    <div className="cat-card-media">
                      {category.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={category.imageUrl}
                          alt={category.name}
                          className="cat-card-img"
                        />
                      ) : (
                        <div
                          style={{
                            width: "100%",
                            height: "100%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "#6d28d9",
                            fontWeight: 600,
                            fontSize: 13,
                          }}
                        >
                          {category.name}
                        </div>
                      )}

                      <div
                        className="cat-card-status-float"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <AvailabilitySwitch
                          checked={category.isActive}
                          disabled={togglingCatId === category.id}
                          label={`Toggle ${category.name} availability`}
                          onChange={(nextActive) =>
                            void handleToggleCategoryActive(category, nextActive)
                          }
                        />
                      </div>
                    </div>

                    <div className="cat-card-body">
                      <div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                            flexWrap: "wrap",
                          }}
                        >
                          <h3 className="card-title" style={{ margin: 0 }}>
                            {category.name}
                          </h3>
                          {category.categoryNumber !== undefined && (
                            <span
                              className="badge-red"
                              style={{ fontWeight: 700, fontSize: 12 }}
                            >
                              ID: {category.categoryNumber}
                            </span>
                          )}
                        </div>
                        {category.subtitle && (
                          <p
                            className="card-subtitle"
                            style={{ marginTop: 4 }}
                          >
                            {category.subtitle}
                          </p>
                        )}
                      </div>

                      <div className="cat-card-meta-row">
                        <span className="cat-card-count-badge">
                          {count} {count === 1 ? "Product" : "Products"}
                        </span>
                        <span
                          style={{
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: "#6d28d9",
                          }}
                        >
                          View Products &rarr;
                        </span>
                      </div>

                      {canEditOrDelete && (
                        <div
                          className="cat-card-footer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="cust-action-btn"
                            onClick={() => startEditCategory(category)}
                          >
                            <EditIcon />
                            <span style={{ marginLeft: 5 }}>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="cust-action-btn cust-action-btn-danger"
                            onClick={() => setConfirmDeleteCat(category)}
                          >
                            <TrashIcon />
                            <span style={{ marginLeft: 5 }}>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {canEditOrDelete && confirmDeleteCat && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-cat-title"
        >
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <div>
                <h3 id="delete-cat-title" className="card-title">
                  Delete Category?
                </h3>
                <p className="card-subtitle">
                  Are you sure you want to delete{" "}
                  <strong>{confirmDeleteCat.name}</strong>?
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Cancel delete category"
                onClick={() => setConfirmDeleteCat(null)}
              >
                <CloseIcon />
              </button>
            </div>
            <div className="confirm-modal-actions">
              <button
                type="button"
                className="btn-outline"
                disabled={Boolean(deletingId)}
                onClick={() => setConfirmDeleteCat(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={Boolean(deletingId)}
                onClick={() => void handleConfirmDeleteCategory()}
              >
                {deletingId ? "Deleting..." : "Delete Category"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
