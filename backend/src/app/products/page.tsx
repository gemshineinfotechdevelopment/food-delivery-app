"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AdminShell } from "@/components/AdminShell";
import { PlusIcon } from "@/components/Icons";
import type { AdminCategory, AdminFoodItem, FoodType } from "@/lib/admin-types";

function FoodTypeBadge({ foodType }: { foodType: FoodType }) {
  const isVeg = foodType === "veg";
  return (
    <span className={isVeg ? "badge-veg" : "badge-nonveg"}>
      <span className={`diet-symbol ${isVeg ? "diet-symbol-veg" : "diet-symbol-nonveg"}`}>
        <span className={`diet-dot ${isVeg ? "diet-dot-veg" : "diet-dot-nonveg"}`} />
      </span>
      {isVeg ? "Veg" : "Non-Veg"}
    </span>
  );
}

export default function ProductPage() {
  const [products, setProducts] = useState<AdminFoodItem[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [dietFilter, setDietFilter] = useState<"all" | FoodType>("all");

  // Add / Edit Product form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [foodType, setFoodType] = useState<FoodType | "">("");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [prepTime, setPrepTime] = useState("20 mins");
  const [badge, setBadge] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");
  const [isPopular, setIsPopular] = useState(true);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isRecommended, setIsRecommended] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    const catsRes = await fetch("/api/admin/categories");
    const catsJson = (await catsRes.json()) as { categories: AdminCategory[] };
    const loadedCats = catsJson.categories ?? [];
    setCategories(loadedCats);
    setCategoryId((prev) => {
      if (loadedCats.length === 0) return "";
      if (prev && loadedCats.some((c) => c.id === prev)) return prev;
      return loadedCats[0].id;
    });
  }, []);

  const loadProducts = useCallback(async () => {
    const params = new URLSearchParams();
    if (categoryFilter !== "All") {
      params.set("category_id", categoryFilter);
    }
    if (dietFilter !== "all") {
      params.set("food_type", dietFilter);
    }
    if (search.trim()) {
      params.set("search", search.trim());
    }
    const qs = params.toString();
    const foodsRes = await fetch(`/api/admin/foods${qs ? `?${qs}` : ""}`);
    const foodsJson = (await foodsRes.json()) as { foods: AdminFoodItem[] };
    setProducts(foodsJson.foods ?? []);
  }, [categoryFilter, dietFilter, search]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setFoodType("");
    setPrice("");
    setOriginalPrice("");
    setPrepTime("20 mins");
    setBadge("");
    setImageUrl("");
    setDescription("");
    setIsPopular(true);
    setIsBestSeller(false);
    setIsRecommended(true);
    if (categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }

  function startEdit(product: AdminFoodItem) {
    setEditingId(product.id);
    setName(product.name);
    setCategoryId(product.category_id);
    setFoodType(product.food_type);
    setPrice(String(product.price));
    setOriginalPrice(
      product.originalPrice !== undefined ? String(product.originalPrice) : "",
    );
    setPrepTime(product.prepTime);
    setBadge(product.badge ?? "");
    setImageUrl(product.imageUrl);
    setDescription(product.description);
    setIsPopular(product.isPopular);
    setIsBestSeller(product.isBestSeller);
    setIsRecommended(product.isRecommended);
    setNotice(null);
    setError(null);
    document
      .getElementById("add-product")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const parsedPrice = Number(price);
    if (!name.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError("Please enter a valid product name and price.");
      return;
    }

    if (!categoryId) {
      setError("Please select a category.");
      return;
    }

    if (foodType !== "veg" && foodType !== "non-veg") {
      setError("Food Type is required. Please choose Veg or Non-Veg.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        name,
        category_id: categoryId,
        food_type: foodType,
        price: parsedPrice,
        originalPrice: originalPrice ? Number(originalPrice) : null,
        prepTime,
        badge,
        imageUrl,
        description,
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
        setError(json.error ?? "Unable to save product.");
      } else {
        const categoryName =
          categories.find((c) => c.id === categoryId)?.name ?? "menu";
        setNotice(
          editingId
            ? `Updated "${json.food?.name ?? name}" (${foodType === "veg" ? "Veg" : "Non-Veg"}).`
            : `Added "${json.food?.name ?? name}" to ${categoryName} (${foodType === "veg" ? "Veg" : "Non-Veg"})!`,
        );
        resetForm();
        await loadProducts();
      }
    } catch {
      setError("Network error while saving product.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleAvailability(product: AdminFoodItem) {
    await fetch("/api/admin/foods", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: product.id, isAvailable: !product.isAvailable }),
    });
    await loadProducts();
  }

  async function handleDeleteProduct(product: AdminFoodItem) {
    const res = await fetch(
      `/api/admin/foods?id=${encodeURIComponent(product.id)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      if (editingId === product.id) {
        resetForm();
      }
      setNotice(`Removed "${product.name}" from products.`);
      await loadProducts();
    }
  }

  return (
    <AdminShell
      title="Product"
      subtitle="Add or edit products with category and Veg / Non-Veg food type"
      action={
        <a
          href="#add-product"
          className="btn-primary"
          onClick={() => {
            if (editingId) resetForm();
          }}
        >
          <PlusIcon />
          <span>New Product</span>
        </a>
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

      {/* Add / Edit Product Form */}
      <section id="add-product" className="card" style={{ marginBottom: 22 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">
              {editingId ? "Edit Product" : "Add New Product"}
            </h3>
            <p className="card-subtitle">
              {editingId
                ? "Update product category, Veg / Non-Veg type, pricing, and details"
                : "Assign an independent category and choose Veg or Non-Veg at the product level"}
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {editingId && (
              <button type="button" className="btn-outline" onClick={resetForm}>
                Cancel Edit
              </button>
            )}
            <span className="badge-red">{products.length} Shown</span>
          </div>
        </div>

        <form onSubmit={handleSaveProduct}>
          <div className="form-grid">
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
                onChange={(e) => setCategoryId(e.target.value)}
                required
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field form-field-full">
              <span className="form-label">Food Type *</span>
              <div className="food-type-group" role="radiogroup" aria-label="Food Type">
                <label
                  className={`food-type-option food-type-option-veg ${
                    foodType === "veg" ? "food-type-option-veg-active" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="food_type"
                    value="veg"
                    checked={foodType === "veg"}
                    onChange={() => setFoodType("veg")}
                    required
                  />
                  <span className="diet-symbol diet-symbol-veg">
                    <span className="diet-dot diet-dot-veg" />
                  </span>
                  <span>Veg</span>
                </label>

                <label
                  className={`food-type-option ${
                    foodType === "non-veg" ? "food-type-option-nonveg-active" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="food_type"
                    value="non-veg"
                    checked={foodType === "non-veg"}
                    onChange={() => setFoodType("non-veg")}
                    required
                  />
                  <span className="diet-symbol diet-symbol-nonveg">
                    <span className="diet-dot diet-dot-nonveg" />
                  </span>
                  <span>Non-Veg</span>
                </label>
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="product-price">
                Selling Price (₹) *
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

            <div className="form-field">
              <label className="form-label" htmlFor="product-mrp">
                Original Price / MRP (₹, optional)
              </label>
              <input
                id="product-mrp"
                type="number"
                min="1"
                className="input"
                placeholder="349"
                value={originalPrice}
                onChange={(e) => setOriginalPrice(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="product-prep">
                Preparation Time
              </label>
              <input
                id="product-prep"
                className="input"
                placeholder="20 mins"
                value={prepTime}
                onChange={(e) => setPrepTime(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="product-badge">
                Badge Label (optional)
              </label>
              <input
                id="product-badge"
                className="input"
                placeholder="Bestseller, Chef Special"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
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

            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="product-desc">
                Description
              </label>
              <textarea
                id="product-desc"
                className="textarea"
                placeholder="Describe ingredients, spice level, and accompaniments..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
              marginTop: 16,
              paddingTop: 16,
              borderTop: "1px solid var(--border-light)",
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={isPopular}
                  onChange={(e) => setIsPopular(e.target.checked)}
                />
                Popular Product
              </label>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={isBestSeller}
                  onChange={(e) => setIsBestSeller(e.target.checked)}
                />
                Best Seller
              </label>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={isRecommended}
                  onChange={(e) => setIsRecommended(e.target.checked)}
                />
                Recommended
              </label>
            </div>

            <button type="submit" className="btn-primary" disabled={submitting}>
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

      {/* Products List */}
      <section className="card">
        <div className="toolbar">
          <div>
            <h3 className="card-title">Products ({products.length})</h3>
            <p className="card-subtitle">
              Filter by category and Veg / Non-Veg food type, edit details, or pause availability
            </p>
          </div>

          <div className="toolbar-filters" style={{ justifyContent: "flex-end" }}>
            <input
              className="input"
              style={{ maxWidth: 220 }}
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="select"
              style={{ maxWidth: 180 }}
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
              style={{ maxWidth: 150 }}
              value={dietFilter}
              onChange={(e) =>
                setDietFilter(e.target.value as "all" | FoodType)
              }
            >
              <option value="all">All Food Types</option>
              <option value="veg">Veg Only</option>
              <option value="non-veg">Non-Veg Only</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Food Type</th>
                <th>Price</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="thumb-img"
                      />
                      <div>
                        <div style={{ fontWeight: 700 }}>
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
                          style={{
                            fontSize: 12,
                            color: "var(--text-muted)",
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
                    <button
                      type="button"
                      onClick={() => handleToggleAvailability(product)}
                      className={
                        product.isAvailable ? "badge-solid-red" : "badge-white"
                      }
                      style={{ cursor: "pointer" }}
                    >
                      {product.isAvailable ? "Available" : "Paused"}
                    </button>
                  </td>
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
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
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
    </AdminShell>
  );
}
