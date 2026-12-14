"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AdminShell, type PanelRole } from "@/components/AdminShell";
import { ArrowLeftIcon, PlusIcon } from "@/components/Icons";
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

  // Inline form state (no popup modal)
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [foodType, setFoodType] = useState<FoodType | "">("");
  const [selectedMealTimeIds, setSelectedMealTimeIds] = useState<string[]>([]);
  const [price, setPrice] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isPopular, setIsPopular] = useState(true);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isRecommended, setIsRecommended] = useState(true);

  const [submitting, setSubmitting] = useState(false);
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
    setIsPopular(true);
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
    resetForm();
  }

  function openAddForm() {
    resetForm();
    setNotice(null);
    setShowForm(true);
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
      setFormError("Editing products is restricted to Super Admin.");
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
        isAvailable: true,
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

  async function handleToggleAvailability(product: AdminFoodItem) {
    if (!canEditOrDelete) return;
    await fetch("/api/admin/foods", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: product.id, isAvailable: !product.isAvailable }),
    });
    await loadProducts();
  }

  async function handleDeleteProduct(product: AdminFoodItem) {
    if (!canEditOrDelete) return;
    const res = await fetch(
      `/api/admin/foods?id=${encodeURIComponent(product.id)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      if (editingId === product.id) {
        closeForm();
      }
      setNotice(`Removed "${product.name}" from products.`);
      await loadProducts();
    }
  }

  const isFormOpen = showForm || (canEditOrDelete && Boolean(editingId));

  return (
    <AdminShell
      role={role}
      title="Product"
      subtitle={
        isFormOpen
          ? editingId
            ? "Update product category, food type, and pricing"
            : "Fill in the product details to publish directly to the menu"
          : canEditOrDelete
            ? "View all menu products, add new dishes, edit details, or remove products"
            : "View all menu products or click Add Product to publish a new dish"
      }
      action={
        isFormOpen ? (
          <button type="button" className="btn-outline" onClick={closeForm}>
            <ArrowLeftIcon />
            <span>Back to Products</span>
          </button>
        ) : (
          <button type="button" className="btn-primary" onClick={openAddForm}>
            <PlusIcon />
            <span>Add Product</span>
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
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                {editingId ? "Edit Product" : "Add New Product"}
              </h3>
              <p className="card-subtitle">
                {editingId
                  ? "Update product category, food type, and pricing"
                  : "Fill in the product details to publish directly to the menu"}
              </p>
            </div>
            <button type="button" className="btn-outline" onClick={closeForm}>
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

          <form onSubmit={handleSaveProduct}>
            <div className="form-grid">
              <div className="form-field form-field-full">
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

              <div className="form-field form-field-full">
                <span className="form-label">
                  Meal Time *{" "}
                  <span
                    style={{
                      fontWeight: 500,
                      color: "var(--text-muted)",
                      fontSize: 12,
                    }}
                  >
                    (Auto-filled from{" "}
                    {categories.find((c) => c.id === categoryId)?.name ??
                      "category"}
                    {" — adjust anytime"})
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
                  {mealTimes
                    .filter(
                      (mt) => mt.isActive || selectedMealTimeIds.includes(mt.id),
                    )
                    .map((mt) => {
                      const checked = selectedMealTimeIds.includes(mt.id);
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
                            background: checked
                              ? "var(--bg-red-soft)"
                              : "#ffffff",
                            color: checked
                              ? "var(--red-primary)"
                              : "var(--text-dark)",
                            fontSize: 13.5,
                            fontWeight: 700,
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                          }}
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
                      margin: "4px 0 0",
                      fontSize: 12,
                      color: "var(--red-primary)",
                    }}
                  >
                    No active meal times found. Enable one in Meal Management first.
                  </p>
                )}
              </div>

              <div className="form-field form-field-full">
                <label className="form-label" htmlFor="product-price">
                  Price (₹) *
                </label>
                <input
                  id="product-price"
                  type="number"
                  min="1"
                  className="input"
                  placeholder="299"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                />
              </div>

              <div className="form-field form-field-full">
                <label className="form-label" htmlFor="product-image">
                  Product Image URL
                </label>
                <input
                  id="product-image"
                  className="input"
                  placeholder="https://images.unsplash.com/..."
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                />
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 14,
                marginTop: 14,
                paddingTop: 14,
                borderTop: "1px solid var(--border-light)",
              }}
            >
              <label className="form-check-label">
                <input
                  type="checkbox"
                  checked={isPopular}
                  onChange={(e) => setIsPopular(e.target.checked)}
                />
                Popular Product
              </label>
              <label className="form-check-label">
                <input
                  type="checkbox"
                  checked={isBestSeller}
                  onChange={(e) => setIsBestSeller(e.target.checked)}
                />
                Best Seller
              </label>
              <label className="form-check-label">
                <input
                  type="checkbox"
                  checked={isRecommended}
                  onChange={(e) => setIsRecommended(e.target.checked)}
                />
                Recommended
              </label>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
                marginTop: 18,
              }}
            >
              <button type="button" className="btn-outline" onClick={closeForm}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={submitting}
              >
                <PlusIcon />
                <span>
                  {submitting
                    ? "Saving..."
                    : editingId
                      ? "Update Product"
                      : "Add Product"}
                </span>
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="card">
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 14,
              marginBottom: 18,
            }}
          >
            <div>
              <h3 className="card-title">Products ({products.length})</h3>
              <p className="card-subtitle">
                Filter by category, meal time, or food type
              </p>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: 10,
              }}
            >
              <input
                className="input"
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="select"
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
                className="select"
                value={dietFilter}
                onChange={(e) =>
                  setDietFilter(e.target.value as "all" | FoodType)
                }
              >
                <option value="all">All Food Types</option>
                <option value="veg">Veg Only</option>
                <option value="non-veg">Non-Veg Only</option>
              </select>
              <select
                className="select"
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
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th style={{ textAlign: "center" }}>Meal Time</th>
                  <th>Food Type</th>
                  <th>Price</th>
                  <th>Status</th>
                  {canEditOrDelete && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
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
                          src={product.imageUrl}
                          alt={product.name}
                          className="thumb-img"
                        />
                        <div>
                          <div className="table-cell-title">
                            {product.name}{" "}
                            {product.badge && (
                              <span
                                className="badge-red"
                                style={{ marginLeft: 6 }}
                              >
                                {product.badge}
                              </span>
                            )}
                          </div>
                          <div
                            className="table-cell-sub"
                            style={{
                              maxWidth: 320,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {product.description}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="badge-red">{product.category}</span>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <div
                        style={{
                          display: "inline-flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                        }}
                      >
                        {(product.mealTimes ?? []).map((mt) => (
                          <span key={mt} className="badge-white">
                            {mt}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <FoodTypeBadge foodType={product.food_type} />
                    </td>
                    <td>
                      <strong>₹{product.price}</strong>
                      {product.originalPrice && (
                        <span
                          style={{
                            marginLeft: 6,
                            fontSize: 12,
                            color: "var(--text-muted)",
                            textDecoration: "line-through",
                          }}
                        >
                          ₹{product.originalPrice}
                        </span>
                      )}
                    </td>
                    <td>
                      {canEditOrDelete ? (
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(product)}
                          className={
                            product.isAvailable
                              ? "badge-solid-red"
                              : "badge-white"
                          }
                          style={{ cursor: "pointer" }}
                        >
                          {product.isAvailable ? "Available" : "Paused"}
                        </button>
                      ) : (
                        <span
                          className={
                            product.isAvailable
                              ? "badge-solid-red"
                              : "badge-white"
                          }
                        >
                          {product.isAvailable ? "Available" : "Paused"}
                        </span>
                      )}
                    </td>
                    {canEditOrDelete && (
                      <td>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            className="btn-outline"
                            onClick={() => startEdit(product)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-danger-ghost"
                            onClick={() => handleDeleteProduct(product)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {products.length === 0 && (
                  <tr>
                    <td
                      colSpan={canEditOrDelete ? 7 : 6}
                      style={{ textAlign: "center", color: "var(--text-muted)" }}
                    >
                      No products match your current filter.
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
