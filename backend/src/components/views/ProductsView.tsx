"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AdminShell, type PanelRole } from "@/components/AdminShell";
import {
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

export function ProductsView({ role = "super-admin" }: { role?: PanelRole }) {
  const canEditOrDelete = role === "super-admin";

  const [products, setProducts] = useState<AdminFoodItem[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [mealTimes, setMealTimes] = useState<AdminMealTime[]>([]);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [dietFilter, setDietFilter] = useState<"all" | FoodType>("all");
  const [mealTimeFilter, setMealTimeFilter] = useState("All");
  const [recommendedOnly, setRecommendedOnly] = useState(false);
  const [bestSellerOnly, setBestSellerOnly] = useState(false);

  // Inline form state (no popup modal)
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [foodType, setFoodType] = useState<FoodType | "">("");
  const [selectedMealTimeIds, setSelectedMealTimeIds] = useState<string[]>([]);
  const [price, setPrice] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isPopular, setIsPopular] = useState(false);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isRecommended, setIsRecommended] = useState(true);

  const [loadingProducts, setLoadingProducts] = useState(true);
  const [confirmDeleteProduct, setConfirmDeleteProduct] =
    useState<AdminFoodItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadCategoriesAndMealTimes = useCallback(async () => {
    const [catsRes, mealRes] = await Promise.all([
      fetch("/api/admin/categories"),
      fetch("/api/admin/meal-times"),
    ]);
    const catsJson = (await catsRes.json()) as { categories: AdminCategory[] };
    const mealJson = (await mealRes.json()) as { mealTimes: AdminMealTime[] };
    const loadedCats = catsJson.categories ?? [];
    setCategories(loadedCats);
    setMealTimes(mealJson.mealTimes ?? []);
    if (loadedCats.length > 0) {
      setCategoryId((prev) => {
        const nextCatId =
          prev && loadedCats.some((c) => c.id === prev)
            ? prev
            : loadedCats[0].id;
        const matchedCat = loadedCats.find((c) => c.id === nextCatId);
        if (!editingId && matchedCat) {
          setSelectedMealTimeIds((prevMeals) =>
            prevMeals.length > 0 ? prevMeals : matchedCat.mealTimeIds ?? [],
          );
        }
        return nextCatId;
      });
    }
  }, [editingId]);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== "All") {
        params.set("category_id", categoryFilter);
      }
      if (dietFilter !== "all") {
        params.set("food_type", dietFilter);
      }
      if (mealTimeFilter !== "All") {
        params.set("meal_time_id", mealTimeFilter);
      }
      if (search.trim()) {
        params.set("search", search.trim());
      }
      const qs = params.toString();
      const foodsRes = await fetch(`/api/admin/foods${qs ? `?${qs}` : ""}`);
      const foodsJson = (await foodsRes.json()) as { foods: AdminFoodItem[] };
      setProducts(foodsJson.foods ?? []);
    } finally {
      setLoadingProducts(false);
    }
  }, [categoryFilter, dietFilter, mealTimeFilter, search]);

  useEffect(() => {
    void loadCategoriesAndMealTimes();
  }, [loadCategoriesAndMealTimes]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("add") === "1") {
      setEditingId(null);
      const preselectedMealTime = params.get("meal_time_id");
      if (preselectedMealTime) {
        setSelectedMealTimeIds([preselectedMealTime]);
      }
      setShowForm(true);
    }
  }, []);

  function resetForm() {
    const defaultCat = categories[0];
    setEditingId(null);
    setName("");
    setFoodType("");
    setSelectedMealTimeIds(defaultCat?.mealTimeIds ?? []);
    setPrice("");
    setImageUrl("");
    setIsPopular(false);
    setIsBestSeller(false);
    setIsRecommended(true);
    setFormError(null);
    if (defaultCat) {
      setCategoryId(defaultCat.id);
    }
  }

  function handleCategoryChange(nextCategoryId: string) {
    setCategoryId(nextCategoryId);
    const matched = categories.find((c) => c.id === nextCategoryId);
    if (matched) {
      setSelectedMealTimeIds(matched.mealTimeIds ?? []);
    }
  }

  function closeForm() {
    setShowForm(false);
    setImageUploading(false);
    resetForm();
  }

  function openAddForm() {
    resetForm();
    setNotice(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startEdit(product: AdminFoodItem) {
    if (!canEditOrDelete) return;
    setEditingId(product.id);
    setName(product.name);
    setCategoryId(product.category_id);
    setFoodType(product.food_type);
    setSelectedMealTimeIds(product.mealTimeIds ?? []);
    setPrice(String(product.price));
    setImageUrl(product.imageUrl);
    setIsPopular(product.isPopular);
    setIsBestSeller(product.isBestSeller);
    setIsRecommended(product.isRecommended);
    setNotice(null);
    setFormError(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleMealTime(mealTimeId: string) {
    setSelectedMealTimeIds((prev) =>
      prev.includes(mealTimeId)
        ? prev.filter((id) => id !== mealTimeId)
        : [...prev, mealTimeId],
    );
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    if (editingId && !canEditOrDelete) {
      setFormError("Only Super Admin can edit existing products.");
      return;
    }

    const parsedPrice = Number(price);
    if (!name.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError("Please enter a valid product name and price.");
      return;
    }

    if (!categoryId) {
      setFormError("Please select a category.");
      return;
    }

    if (foodType !== "veg" && foodType !== "non-veg") {
      setFormError("Food Type is required. Please choose Veg or Non-Veg.");
      return;
    }

    if (selectedMealTimeIds.length === 0) {
      setFormError(
        "Meal Time is required. Please select at least one meal time.",
      );
      return;
    }

    if (imageUploading) {
      setFormError("Please wait for the image upload to finish.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        name,
        category_id: categoryId,
        food_type: foodType,
        mealTimeIds: selectedMealTimeIds,
        price: parsedPrice,
        imageUrl,
        ...(editingId ? {} : { isAvailable: true }),
        isPopular,
        isBestSeller,
        isRecommended,
      };

      const res = await fetch("/api/admin/foods", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        food?: AdminFoodItem;
        error?: string;
      };

      if (!res.ok) {
        setFormError(json.error ?? "Unable to save product.");
      } else {
        const categoryName =
          categories.find((c) => c.id === categoryId)?.name ?? "menu";
        setNotice(
          editingId
            ? `Updated "${json.food?.name ?? name}" (${foodType === "veg" ? "Veg" : "Non-Veg"}).`
            : `Added "${json.food?.name ?? name}" to ${categoryName} (${foodType === "veg" ? "Veg" : "Non-Veg"})!`,
        );
        closeForm();
        await loadProducts();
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
    if (!canEditOrDelete || product.isAvailable === nextAvailable) return;
    const previousAvailable = product.isAvailable;

    setUpdatingStatusId(product.id);
    setProducts((prev) =>
      prev.map((item) =>
        item.id === product.id ? { ...item, isAvailable: nextAvailable } : item,
      ),
    );

    try {
      const res = await fetch("/api/admin/foods", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: product.id, isAvailable: nextAvailable }),
      });
      const json = (await res.json()) as {
        food?: AdminFoodItem;
        error?: string;
      };
      if (!res.ok) {
        setProducts((prev) =>
          prev.map((item) =>
            item.id === product.id
              ? { ...item, isAvailable: previousAvailable }
              : item,
          ),
        );
        setNotice(json.error ?? "Unable to update product status.");
      } else if (json.food) {
        setProducts((prev) =>
          prev.map((item) => (item.id === product.id ? json.food! : item)),
        );
      }
    } catch {
      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id
            ? { ...item, isAvailable: previousAvailable }
            : item,
        ),
      );
      setNotice("Network error while updating product status.");
    } finally {
      setUpdatingStatusId(null);
    }
  }

  async function handleToggleFlag(
    product: AdminFoodItem,
    field: "isRecommended" | "isBestSeller",
  ) {
    if (!canEditOrDelete) return;
    const previousValue = product[field];
    const nextValue = !previousValue;
    const label = field === "isRecommended" ? "Recommended Dishes" : "Best Sellers";

    setUpdatingStatusId(product.id);
    setNotice(null);
    setProducts((prev) =>
      prev.map((item) =>
        item.id === product.id ? { ...item, [field]: nextValue } : item,
      ),
    );
    try {
      const res = await fetch("/api/admin/foods", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: product.id,
          [field]: nextValue,
        }),
      });
      const json = (await res.json()) as {
        food?: AdminFoodItem;
        error?: string;
      };
      if (!res.ok) {
        setProducts((prev) =>
          prev.map((item) =>
            item.id === product.id ? { ...item, [field]: previousValue } : item,
          ),
        );
        setNotice(json.error ?? `Unable to update ${label} status.`);
      } else if (json.food) {
        setProducts((prev) =>
          prev.map((item) => (item.id === product.id ? json.food! : item)),
        );
        setNotice(
          `${product.name} ${nextValue ? "added to" : "removed from"} ${label}.`,
        );
      }
    } catch {
      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id ? { ...item, [field]: previousValue } : item,
        ),
      );
      setNotice(`Network error while updating ${label} status.`);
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
        if (editingId === target.id) {
          closeForm();
        }
        setConfirmDeleteProduct(null);
        setNotice(`Removed "${target.name}" from products.`);
        await loadProducts();
      }
    } finally {
      setDeletingId(null);
    }
  }

  const hasActiveFilters =
    search.trim().length > 0 ||
    categoryFilter !== "All" ||
    mealTimeFilter !== "All" ||
    dietFilter !== "all" ||
    recommendedOnly ||
    bestSellerOnly;

  const recommendedActiveCount = products.filter(
    (p) => p.isRecommended && p.isAvailable,
  ).length;
  const bestSellerActiveCount = products.filter(
    (p) => p.isBestSeller && p.isAvailable,
  ).length;
  const visibleProducts = products.filter((p) => {
    if (recommendedOnly && !p.isRecommended) return false;
    if (bestSellerOnly && !p.isBestSeller) return false;
    return true;
  });

  const isFormOpen = showForm || (canEditOrDelete && Boolean(editingId));

  return (
    <AdminShell
      role={role}
      title={isFormOpen ? "Product" : "Products"}
      fullPage={isFormOpen}
      onBack={isFormOpen ? closeForm : undefined}
      backLabel="Back to Products"
      subtitle={
        isFormOpen
          ? editingId
            ? "Update product details, category, food type, and pricing"
            : "Fill in the product details to publish directly to the menu"
          : "Manage your food items"
      }
      action={
        isFormOpen ? (
          <></>
        ) : (
          <button type="button" className="btn-primary" onClick={openAddForm}>
            <PlusIcon />
            <span>Add New Product</span>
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

      {isFormOpen ? (
        <section className="card product-form-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                {editingId ? "Edit Product" : "Add New Product"}
              </h3>
              <p className="card-subtitle">
                {editingId
                  ? "Update product details, image, and availability"
                  : "Fill in the product details to publish directly to the menu"}
              </p>
            </div>
          </div>

          {formError && (
            <div
              className="alert-banner"
              style={{ marginBottom: 12, padding: "9px 12px", fontSize: 13 }}
            >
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
              <label className="form-label" htmlFor="product-name">
                Product Name *
              </label>
              <input
                id="product-name"
                className="input"
                placeholder="e.g. Chicken Biryani, Veg Biryani, Idly"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="product-category">
                Category *
              </label>
              <select
                id="product-category"
                className="select"
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                required
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="product-food-type">
                Food Type *
              </label>
              <select
                id="product-food-type"
                className="select"
                value={foodType}
                onChange={(e) => setFoodType(e.target.value as FoodType | "")}
                required
              >
                <option value="" disabled>
                  Select food type
                </option>
                <option value="veg">Veg</option>
                <option value="non-veg">Non-Veg</option>
              </select>
            </div>

            <div className="form-field">
              <span className="form-label">
                Menu Time *{" "}
                <span
                  style={{
                    fontWeight: 500,
                    color: "var(--text-muted)",
                    fontSize: 11.5,
                  }}
                >
                  (Auto-filled from{" "}
                  {categories.find((c) => c.id === categoryId)?.name ??
                    "category"}
                  )
                </span>
              </span>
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
                        className={`product-meal-pill ${checked ? "product-meal-pill-active" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMealTime(mt.id)}
                          style={{ accentColor: "#dc2626", cursor: "pointer" }}
                        />
                        <span>
                          {mt.name}
                          {!mt.isActive ? " (Disabled)" : ""}
                        </span>
                      </label>
                    );
                  })}
              </div>
              {mealTimes.filter((mt) => mt.isActive).length === 0 && (
                <p
                  style={{
                    margin: "2px 0 0",
                    fontSize: 12,
                    color: "var(--red-primary)",
                  }}
                >
                  No active meal times found. Enable one in Categories first.
                </p>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="product-price">
                Price (₹) *
              </label>
              <input
                id="product-price"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                className="input"
                placeholder="299"
                value={price}
                onChange={(e) => {
                  const sanitized = e.target.value.replace(/[^0-9.]/g, "");
                  const parts = sanitized.split(".");
                  const nextValue =
                    parts.length > 2
                      ? `${parts[0]}.${parts.slice(1).join("")}`
                      : sanitized;
                  setPrice(nextValue);
                }}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="product-image-upload">
                Product Image
              </label>
              <ProductImageUpload
                value={imageUrl}
                onChange={setImageUrl}
                onUploadingChange={setImageUploading}
                disabled={submitting}
              />
            </div>

            <div className="product-form-footer">
              <div className="product-form-flags">
                <label className="form-check-label">
                  <input
                    type="checkbox"
                    checked={isRecommended}
                    onChange={(e) => setIsRecommended(e.target.checked)}
                  />
                  Recommended
                </label>
                <label className="form-check-label">
                  <input
                    type="checkbox"
                    checked={isBestSeller}
                    onChange={(e) => setIsBestSeller(e.target.checked)}
                  />
                  Best Seller
                </label>
              </div>

              <div className="product-form-actions">
                <button type="button" className="btn-outline" onClick={closeForm}>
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
            </div>
          </form>
        </section>
      ) : (
        <section className="products-board">
          <div className="products-board-top">
            <div>
              <h3 className="card-title" style={{ color: "#0f172a" }}>
                Menu Products
              </h3>
              <p className="card-subtitle" style={{ color: "#64748b" }}>
                Manage availability, meal schedules, and pricing across dishes
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="button"
                onClick={() => setRecommendedOnly((v) => !v)}
                className="products-total-pill"
                style={{
                  cursor: "pointer",
                  border: recommendedOnly
                    ? "1px solid var(--red-primary)"
                    : "1px solid var(--border-light)",
                  background: recommendedOnly ? "var(--bg-red-soft)" : "#ffffff",
                  color: recommendedOnly ? "var(--red-primary)" : "inherit",
                }}
                title="Filter dishes marked as Recommended for the Home Page (up to 10 shown on Home)"
              >
                Recommended: {Math.min(10, recommendedActiveCount)}/10 on Home
                {recommendedActiveCount > 10 ? ` (${recommendedActiveCount} total)` : ""}
              </button>
              <button
                type="button"
                onClick={() => setBestSellerOnly((v) => !v)}
                className="products-total-pill"
                style={{
                  cursor: "pointer",
                  border: bestSellerOnly
                    ? "1px solid var(--red-primary)"
                    : "1px solid var(--border-light)",
                  background: bestSellerOnly ? "var(--bg-red-soft)" : "#ffffff",
                  color: bestSellerOnly ? "var(--red-primary)" : "inherit",
                }}
                title="Filter dishes selected as Best Sellers for the Home Page"
              >
                Best Sellers: {bestSellerActiveCount} on Home
              </button>
              <span className="products-total-pill">
                Total Products: {products.length}
              </span>
            </div>
          </div>

          <div className="products-filters-bar">
            <div className="products-search-wrap">
              <span className="products-search-icon" aria-hidden="true">
                <SearchIcon />
              </span>
              <input
                type="search"
                className="input products-search-input"
                placeholder="Search Products..."
                aria-label="Search Products"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="select products-filter-select"
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              className="select products-filter-select"
              aria-label="Filter by meal time"
              value={mealTimeFilter}
              onChange={(e) => setMealTimeFilter(e.target.value)}
            >
              <option value="All">All Meal Times</option>
              {mealTimes.map((mt) => (
                <option key={mt.id} value={mt.id}>
                  {mt.name}
                </option>
              ))}
            </select>

            <select
              className="select products-filter-select"
              aria-label="Filter by food type"
              value={dietFilter}
              onChange={(e) =>
                setDietFilter(e.target.value as "all" | FoodType)
              }
            >
              <option value="all">All Food Types</option>
              <option value="veg">Veg</option>
              <option value="non-veg">Non-Veg</option>
            </select>

            <div className="products-filters-right">
              {hasActiveFilters ? (
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: "8px 14px", fontSize: 13 }}
                  onClick={() => {
                    setSearch("");
                    setCategoryFilter("All");
                    setMealTimeFilter("All");
                    setDietFilter("all");
                    setRecommendedOnly(false);
                    setBestSellerOnly(false);
                  }}
                >
                  Reset
                </button>
              ) : (
                <span className="products-showing-count">
                  Showing {visibleProducts.length} item
                  {visibleProducts.length === 1 ? "" : "s"}
                </span>
              )}
            </div>
          </div>

          {!loadingProducts && visibleProducts.length > 0 && (
            <div className="products-col-header">
              <span>Product</span>
              <span>Category</span>
              <span>Meal Time</span>
              <span>Food Type</span>
              <span style={{ textAlign: "right" }}>Price</span>
              <span style={{ textAlign: "center" }}>Status</span>
              <span style={{ textAlign: "right" }}>
                {canEditOrDelete ? "Action" : ""}
              </span>
            </div>
          )}

          {loadingProducts ? (
            <div className="products-state-box">
              <span className="upload-spinner" aria-hidden="true" />
              <p className="products-state-title">Loading products...</p>
              <p className="products-state-sub">
                Fetching the latest menu items from the database.
              </p>
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="products-state-box">
              <p className="products-state-title">No products found</p>
              <p className="products-state-sub">
                {hasActiveFilters
                  ? "No food items match your search or selected filters."
                  : "You haven't added any food items yet. Click Add New Product to create your first dish."}
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => {
                    setSearch("");
                    setCategoryFilter("All");
                    setMealTimeFilter("All");
                    setDietFilter("all");
                    setRecommendedOnly(false);
                    setBestSellerOnly(false);
                  }}
                >
                  Clear Filters
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={openAddForm}
                >
                  <PlusIcon />
                  <span>Add New Product</span>
                </button>
              )}
            </div>
          ) : (
            <div className="products-rows">
              {visibleProducts.map((product) => (
                <article key={product.id} className="product-row">
                  <div className="product-row-left">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="product-row-img"
                    />
                    <div className="product-row-info">
                      <h4 className="product-row-name">{product.name}</h4>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                        {canEditOrDelete ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void handleToggleFlag(product, "isRecommended")
                              }
                              disabled={updatingStatusId === product.id}
                              style={{
                                padding: "2px 8px",
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 600,
                                cursor: "pointer",
                                border: product.isRecommended
                                  ? "1px solid #fecaca"
                                  : "1px solid #e5e7eb",
                                background: product.isRecommended
                                  ? "#fef2f2"
                                  : "#ffffff",
                                color: product.isRecommended
                                  ? "#dc2626"
                                  : "#6b7280",
                              }}
                            >
                              {product.isRecommended
                                ? "★ Recommended"
                                : "+ Recommend"}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleToggleFlag(product, "isBestSeller")
                              }
                              disabled={updatingStatusId === product.id}
                              style={{
                                padding: "2px 8px",
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 600,
                                cursor: "pointer",
                                border: product.isBestSeller
                                  ? "1px solid #fecaca"
                                  : "1px solid #e5e7eb",
                                background: product.isBestSeller
                                  ? "#fef2f2"
                                  : "#ffffff",
                                color: product.isBestSeller
                                  ? "#dc2626"
                                  : "#6b7280",
                              }}
                            >
                              {product.isBestSeller
                                ? "★ Best Seller"
                                : "+ Best Seller"}
                            </button>
                          </>
                        ) : (
                          <>
                            {product.isRecommended && (
                              <span
                                style={{
                                  display: "inline-block",
                                  padding: "2px 8px",
                                  borderRadius: 999,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  border: "1px solid #fecaca",
                                  background: "#fef2f2",
                                  color: "#dc2626",
                                }}
                              >
                                ★ Recommended
                              </span>
                            )}
                            {product.isBestSeller && (
                              <span
                                style={{
                                  display: "inline-block",
                                  padding: "2px 8px",
                                  borderRadius: 999,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  border: "1px solid #fecaca",
                                  background: "#fef2f2",
                                  color: "#dc2626",
                                }}
                              >
                                ★ Best Seller
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="product-row-category">
                    <span className="product-cat-badge">
                      {product.category}
                    </span>
                  </div>

                  <div className="product-row-meal-times">
                    <div className="product-meal-badges">
                      {(product.mealTimes ?? []).map((mt) => (
                        <span key={mt} className="product-meal-badge">
                          {mt}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="product-row-food-type">
                    <FoodTypeBadge foodType={product.food_type} />
                  </div>

                  <span className="product-row-price">₹{product.price}</span>

                  <div className="product-row-status">
                    {canEditOrDelete ? (
                      <select
                        aria-label={`Availability status for ${product.name}`}
                        value={product.isAvailable ? "available" : "unavailable"}
                        disabled={updatingStatusId === product.id}
                        onChange={(e) =>
                          void handleAvailabilityChange(
                            product,
                            e.target.value === "available",
                          )
                        }
                        className={`product-status-select ${
                          product.isAvailable
                            ? "product-status-select-available"
                            : "product-status-select-unavailable"
                        }`}
                      >
                        <option value="available">Available</option>
                        <option value="unavailable">Unavailable</option>
                      </select>
                    ) : (
                      <span
                        className={
                          product.isAvailable
                            ? "badge-available"
                            : "badge-unavailable"
                        }
                        style={{ cursor: "default" }}
                      >
                        {product.isAvailable ? "Available" : "Unavailable"}
                      </span>
                    )}
                  </div>

                  <div className="product-icon-actions">
                    {canEditOrDelete && (
                      <>
                        <button
                          type="button"
                          className="product-icon-btn"
                          aria-label={`Edit ${product.name}`}
                          title="Edit product"
                          onClick={() => startEdit(product)}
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
          aria-labelledby="delete-product-title"
        >
          <div className="modal-card" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <div>
                <h3
                  id="delete-product-title"
                  className="card-title"
                  style={{ color: "#0f172a" }}
                >
                  Delete Product
                </h3>
                <p className="card-subtitle" style={{ color: "#64748b" }}>
                  This action cannot be undone.
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close confirmation dialog"
                onClick={() => setConfirmDeleteProduct(null)}
                disabled={Boolean(deletingId)}
              >
                <CloseIcon />
              </button>
            </div>
            <div className="modal-body">
              <p
                style={{
                  margin: "0 0 18px",
                  fontSize: 14,
                  lineHeight: 1.5,
                  color: "#334155",
                }}
              >
                Are you sure you want to delete{" "}
                <strong style={{ color: "#0f172a" }}>
                  {confirmDeleteProduct.name}
                </strong>{" "}
                from the menu?
              </p>
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 10,
                }}
              >
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setConfirmDeleteProduct(null)}
                  disabled={Boolean(deletingId)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => void handleConfirmDeleteProduct()}
                  disabled={Boolean(deletingId)}
                >
                  {deletingId ? "Deleting..." : "Delete Product"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
