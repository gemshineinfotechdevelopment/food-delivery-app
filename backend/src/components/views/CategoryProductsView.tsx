"use client";

import Link from "next/link";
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
import type {
  AdminCategory,
  AdminFoodItem,
  AdminMealTime,
  FoodType,
} from "@/lib/admin-types";
import {
  compareProductsByNumber,
  generateNextProductId,
} from "@/lib/category-numbering";

function FoodTypeBadge({ foodType }: { foodType: FoodType }) {
  const isVeg = foodType === "veg";
  return (
    <span className={isVeg ? "badge-veg" : "badge-nonveg"}>
      <span
        className={`diet-symbol ${isVeg ? "diet-symbol-veg" : "diet-symbol-nonveg"}`}
      >
        <span
          className={`diet-dot ${isVeg ? "diet-dot-veg" : "diet-dot-nonveg"}`}
        />
      </span>
      {isVeg ? "Veg" : "Non-Veg"}
    </span>
  );
}

export function CategoryProductsView({
  categoryId,
  role = "super-admin",
}: {
  categoryId: string;
  role?: PanelRole;
}) {
  const router = useRouter();
  const canEditOrDelete = role === "super-admin";
  const allCategoriesHref = role === "admin" ? "/admin/categories" : "/categories";

  const [category, setCategory] = useState<AdminCategory | null>(null);
  const [products, setProducts] = useState<AdminFoodItem[]>([]);
  const [mealTimes, setMealTimes] = useState<AdminMealTime[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [dietFilter, setDietFilter] = useState<"all" | FoodType>("all");
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "all" | "available" | "unavailable"
  >("all");

  // Inline Add / Edit Product form locked to selected categoryId
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [foodType, setFoodType] = useState<FoodType | "">("");
  const [selectedMealTimeIds, setSelectedMealTimeIds] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);
  const [imageUploading, setImageUploading] = useState(false);

  const [confirmDeleteProduct, setConfirmDeleteProduct] =
    useState<AdminFoodItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadCategoryAndProducts = useCallback(async () => {
    try {
      const [catsRes, foodsRes, mealRes] = await Promise.all([
        fetch("/api/admin/categories"),
        fetch(`/api/admin/foods?category_id=${encodeURIComponent(categoryId)}`),
        fetch("/api/admin/meal-times"),
      ]);
      const [catsJson, foodsJson, mealJson] = (await Promise.all([
        catsRes.json(),
        foodsRes.json(),
        mealRes.json(),
      ])) as [
        { categories?: AdminCategory[] },
        { foods?: AdminFoodItem[] },
        { mealTimes?: AdminMealTime[] },
      ];

      const matchedCat =
        (catsJson.categories ?? []).find((c) => c.id === categoryId) ?? null;
      setCategory(matchedCat);
      // Enforce strict category_id isolation so other categories' products never appear
      setProducts(
        (foodsJson.foods ?? []).filter((f) => f.category_id === categoryId),
      );
      setMealTimes(mealJson.mealTimes ?? []);
    } finally {
      setLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    void loadCategoryAndProducts();
  }, [loadCategoryAndProducts]);

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setName("");
    setPrice("");
    setFoodType("");
    setSelectedMealTimeIds([]);
    setImageUrl("");
    setIsAvailable(true);
    setImageUploading(false);
    setFormError(null);
  }

  function openAddProduct() {
    closeForm();
    setSelectedMealTimeIds(
      category?.mealTimeIds?.length
        ? [...category.mealTimeIds]
        : mealTimes.filter((mt) => mt.isActive).slice(0, 1).map((mt) => mt.id),
    );
    setNotice(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startEditProduct(product: AdminFoodItem) {
    if (!canEditOrDelete) return;
    setEditingId(product.id);
    setName(product.name);
    setPrice(String(product.price));
    setFoodType(product.food_type);
    setSelectedMealTimeIds(
      product.mealTimeIds?.length ? [...product.mealTimeIds] : [],
    );
    setImageUrl(product.imageUrl);
    setIsAvailable(product.isAvailable);
    setFormError(null);
    setNotice(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleMealTime(id: string) {
    setSelectedMealTimeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    if (editingId && !canEditOrDelete) {
      setFormError("Only Super Admin can edit products.");
      return;
    }

    const parsedPrice = Number(price);
    if (!name.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError("Please enter a valid product name and price.");
      return;
    }
    if (foodType !== "veg" && foodType !== "non-veg") {
      setFormError("Please select Veg or Non-Veg.");
      return;
    }
    if (selectedMealTimeIds.length === 0) {
      setFormError("Please select at least one meal time.");
      return;
    }
    if (imageUploading) {
      setFormError("Please wait for the image upload to finish.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/foods", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name: name.trim(),
          price: parsedPrice,
          category_id: categoryId,
          food_type: foodType,
          mealTimeIds: selectedMealTimeIds,
          imageUrl,
          isAvailable,
        }),
      });
      const json = (await res.json()) as {
        food?: AdminFoodItem;
        error?: string;
      };
      if (!res.ok) {
        setFormError(json.error ?? "Unable to save product.");
      } else {
        setNotice(
          editingId
            ? `Updated "${name.trim()}" in ${category?.name ?? categoryId}.`
            : `Added "${name.trim()}" to ${category?.name ?? categoryId}.`,
        );
        closeForm();
        await loadCategoryAndProducts();
      }
    } catch {
      setFormError("Network error while saving product.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAvailabilityChange(
    product: AdminFoodItem,
    nextAvailable: boolean,
  ) {
    setUpdatingStatusId(product.id);
    setNotice(null);
    setProducts((prev) =>
      prev.map((item) =>
        item.id === product.id
          ? { ...item, isAvailable: nextAvailable, isActive: nextAvailable }
          : item,
      ),
    );
    try {
      const res = await fetch("/api/admin/foods", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: product.id,
          isAvailable: nextAvailable,
          isActive: nextAvailable,
        }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setNotice(json.error ?? `Unable to update "${product.name}".`);
        await loadCategoryAndProducts();
      } else {
        setNotice(
          `Dish "${product.name}" turned ${nextAvailable ? "ON" : "OFF"}${nextAvailable ? " (visible to customers)." : " (hidden from customers)."}`,
        );
      }
    } finally {
      setUpdatingStatusId(null);
    }
  }

  async function handleConfirmDeleteProduct() {
    if (!canEditOrDelete || !confirmDeleteProduct) return;
    const target = confirmDeleteProduct;
    setDeletingId(target.id);
    try {
      const res = await fetch(
        `/api/admin/foods?id=${encodeURIComponent(target.id)}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        if (editingId === target.id) closeForm();
        setConfirmDeleteProduct(null);
        setNotice(`Deleted "${target.name}".`);
        await loadCategoryAndProducts();
      }
    } finally {
      setDeletingId(null);
    }
  }

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (dietFilter !== "all" && p.food_type !== dietFilter) return false;
        if (availabilityFilter === "available" && !p.isAvailable) return false;
        if (availabilityFilter === "unavailable" && p.isAvailable) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          String(p.productNumber ?? p.id)
            .toLowerCase()
            .includes(q)
        );
      })
      .sort(compareProductsByNumber);
  }, [products, search, dietFilter, availabilityFilter]);

  const categoryTitle = category?.name ?? categoryId;
  const categoryNumberLabel =
    category?.categoryNumber !== undefined
      ? `Category ID: ${category.categoryNumber}`
      : `ID: ${categoryId}`;
  const previewProductId =
    !editingId && category?.categoryNumber !== undefined
      ? generateNextProductId(category.categoryNumber, products, categoryId)
      : null;

  return (
    <AdminShell
      role={role}
      title={showForm ? (editingId ? "Edit Product" : "Add Product") : categoryTitle}
      fullPage={showForm}
      onBack={
        showForm
          ? closeForm
          : () => router.push(allCategoriesHref)
      }
      backLabel={showForm ? `Back to ${categoryTitle}` : "All Categories"}
      subtitle={
        showForm
          ? `${categoryNumberLabel} • ${editingId ? `Product ID: ${editingId}` : `New Product ID: ${previewProductId ?? "auto"}`}`
          : `${categoryNumberLabel} • ${products.length} total ${products.length === 1 ? "product" : "products"} in ${categoryTitle}`
      }
      action={
        showForm ? (
          <button type="button" className="btn-outline" onClick={closeForm}>
            <ArrowLeftIcon />
            <span>Back to {categoryTitle}</span>
          </button>
        ) : category ? (
          <button
            type="button"
            className="btn-primary"
            onClick={openAddProduct}
          >
            <PlusIcon />
            <span>Add Product</span>
          </button>
        ) : null
      }
    >
      {/* Breadcrumb: All Categories / Selected Category */}
      <nav className="cat-breadcrumb" aria-label="Breadcrumb">
        <Link href={allCategoriesHref} className="cat-breadcrumb-link">
          All Categories
        </Link>
        <span aria-hidden="true">/</span>
        <span className="cat-breadcrumb-current">{categoryTitle}</span>
      </nav>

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

      {!loading && !category ? (
        <section className="card">
          <div className="products-state-box">
            <p className="products-state-title">Category not found</p>
            <p className="products-state-sub">
              The selected category does not exist or may have been deleted.
            </p>
            <Link href={allCategoriesHref} className="btn-primary">
              <ArrowLeftIcon />
              <span>Back to All Categories</span>
            </Link>
          </div>
        </section>
      ) : showForm ? (
        <section className="card product-form-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                {editingId
                  ? `Edit Product in ${categoryTitle}`
                  : `Add Product to ${categoryTitle}`}
              </h3>
              <p className="card-subtitle">
                {editingId ? (
                  <>
                    Product ID: <code>{editingId}</code> ({categoryNumberLabel})
                  </>
                ) : (
                  <>
                    {categoryNumberLabel} &rarr; Auto-generated Product ID:{" "}
                    <code>{previewProductId ?? "auto"}</code>
                  </>
                )}
              </p>
            </div>
            <button type="button" className="btn-outline" onClick={closeForm}>
              Cancel
            </button>
          </div>

          {formError && (
            <div className="alert-banner" style={{ marginBottom: 12 }}>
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

          <form onSubmit={handleSaveProduct} className="product-form-stack">
            <div className="form-field">
              <label className="form-label" htmlFor="cat-only-name">
                Product Name *
              </label>
              <input
                id="cat-only-name"
                className="input"
                placeholder="Enter product name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="cat-only-cat-display">
                Selected Category
              </label>
              <input
                id="cat-only-cat-display"
                className="input"
                value={
                  category?.categoryNumber !== undefined
                    ? `${categoryTitle} (ID: ${category.categoryNumber})`
                    : categoryTitle
                }
                disabled
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="cat-only-diet">
                Food Type *
              </label>
              <select
                id="cat-only-diet"
                className="select"
                value={foodType}
                onChange={(e) => setFoodType(e.target.value as FoodType | "")}
                required
              >
                <option value="" disabled>
                  Select Veg or Non-Veg
                </option>
                <option value="veg">Veg</option>
                <option value="non-veg">Non-Veg</option>
              </select>
            </div>

            <div className="form-field">
              <span className="form-label">Menu Time *</span>
              <div className="product-meal-pills">
                {mealTimes
                  .filter(
                    (mt) => mt.isActive || selectedMealTimeIds.includes(mt.id),
                  )
                  .map((mt) => {
                    const checked = selectedMealTimeIds.includes(mt.id);
                    return (
                      <label
                        key={mt.id}
                        className={`product-meal-pill ${
                          checked ? "product-meal-pill-checked" : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMealTime(mt.id)}
                        />
                        <span>{mt.name}</span>
                      </label>
                    );
                  })}
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="cat-only-price">
                Price (₹) *
              </label>
              <input
                id="cat-only-price"
                type="number"
                min={1}
                step="1"
                className="input"
                placeholder="149"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Product Image</label>
              <ProductImageUpload
                value={imageUrl}
                onChange={setImageUrl}
                onUploadingChange={setImageUploading}
                disabled={submitting}
              />
            </div>

            <div
              className="form-field"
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
                <div className="form-toggle-title">Availability Status</div>
                <div className="form-toggle-subtitle">
                  Available to order on customer app
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isAvailable}
                onClick={() => setIsAvailable((v) => !v)}
                className={`toggle-switch ${isAvailable ? "toggle-switch-on" : ""}`}
              >
                <span className="toggle-knob" />
              </button>
            </div>

            <div className="product-form-actions">
              <button
                type="button"
                className="btn-outline"
                onClick={closeForm}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={submitting || imageUploading}
              >
                <PlusIcon />
                <span>
                  {imageUploading
                    ? "Uploading Image..."
                    : submitting
                      ? "Saving..."
                      : editingId
                        ? "Update Product"
                        : "Save Product"}
                </span>
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="cat-group-card">
          <div className="cat-group-header">
            <div className="cat-group-title-wrap">
              {category?.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={category.imageUrl}
                  alt={categoryTitle}
                  className="thumb-img"
                />
              )}
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <h3 className="card-title" style={{ margin: 0 }}>
                    {categoryTitle}
                  </h3>
                  <span className="cat-card-count-badge">
                    Total Products: {products.length}
                  </span>
                </div>
                {category?.subtitle && (
                  <p className="card-subtitle" style={{ marginTop: 2 }}>
                    {category.subtitle}
                  </p>
                )}
              </div>
            </div>

            <div
              className="toolbar-filters"
              style={{ justifyContent: "flex-end", gap: 10 }}
            >
              <div className="products-search-wrap" style={{ minWidth: 200 }}>
                <span className="products-search-icon" aria-hidden="true">
                  <SearchIcon />
                </span>
                <input
                  type="search"
                  className="input products-search-input"
                  placeholder="Search dishes..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                className="select"
                aria-label="Filter food type"
                style={{ maxWidth: 145 }}
                value={dietFilter}
                onChange={(e) =>
                  setDietFilter(e.target.value as "all" | FoodType)
                }
              >
                <option value="all">All Types</option>
                <option value="veg">Veg</option>
                <option value="non-veg">Non-Veg</option>
              </select>

              <select
                className="select"
                aria-label="Filter availability"
                style={{ maxWidth: 155 }}
                value={availabilityFilter}
                onChange={(e) =>
                  setAvailabilityFilter(
                    e.target.value as "all" | "available" | "unavailable",
                  )
                }
              >
                <option value="all">All Statuses</option>
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="products-state-box">
              <span className="upload-spinner" aria-hidden="true" />
              <p className="products-state-title">Loading products...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="products-state-box">
              <p className="products-state-title">
                No products in {categoryTitle}
              </p>
              <p className="products-state-sub">
                {products.length === 0
                  ? `Add your first dish under ${categoryTitle}.`
                  : "No products match your search or selected filters."}
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={openAddProduct}
              >
                <PlusIcon />
                <span>Add Product</span>
              </button>
            </div>
          ) : (
            <div className="cat-products-list">
              {filteredProducts.map((product) => (
                <article key={product.id} className="cat-product-row">
                  <div className="cat-product-main">
                    {product.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="cat-product-thumb"
                      />
                    ) : (
                      <div
                        className="cat-product-thumb"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "var(--text-muted)",
                          fontSize: 11,
                          fontWeight: 600,
                        }}
                      >
                        No Image
                      </div>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div
                        className="table-cell-title"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <span>{product.name}</span>
                        <span
                          className="badge-red"
                          style={{ fontSize: 11, padding: "2px 8px" }}
                        >
                          ID: {product.productNumber ?? product.id}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <FoodTypeBadge foodType={product.food_type} />
                  </div>

                  <div>
                    <strong style={{ fontSize: 15 }}>₹{product.price}</strong>
                  </div>

                  <div>
                    <AvailabilitySwitch
                      checked={product.isAvailable}
                      disabled={updatingStatusId === product.id}
                      label={`Toggle ${product.name} availability`}
                      onChange={(nextAvailable) =>
                        void handleAvailabilityChange(product, nextAvailable)
                      }
                    />
                  </div>

                  <div className="product-icon-actions">
                    {canEditOrDelete && (
                      <>
                        <button
                          type="button"
                          className="product-icon-btn"
                          aria-label={`Edit ${product.name}`}
                          title="Edit product or replace image"
                          onClick={() => startEditProduct(product)}
                        >
                          <EditIcon />
                        </button>
                        <button
                          type="button"
                          className="product-icon-btn product-icon-btn-danger"
                          aria-label={`Delete ${product.name}`}
                          title="Delete product"
                          onClick={() => setConfirmDeleteProduct(product)}
                        >
                          <TrashIcon />
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {canEditOrDelete && confirmDeleteProduct && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-only-delete-title"
        >
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <div>
                <h3 id="cat-only-delete-title" className="card-title">
                  Delete Product?
                </h3>
                <p className="card-subtitle">
                  Are you sure you want to delete{" "}
                  <strong>{confirmDeleteProduct.name}</strong> from{" "}
                  <strong>{categoryTitle}</strong>?
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Cancel delete"
                onClick={() => setConfirmDeleteProduct(null)}
              >
                <CloseIcon />
              </button>
            </div>
            <div className="confirm-modal-actions">
              <button
                type="button"
                className="btn-outline"
                disabled={Boolean(deletingId)}
                onClick={() => setConfirmDeleteProduct(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={Boolean(deletingId)}
                onClick={() => void handleConfirmDeleteProduct()}
              >
                {deletingId ? "Deleting..." : "Delete Product"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
