"use client";

import { useEffect, useState, type FormEvent } from "react";

import { AdminShell } from "@/components/AdminShell";
import { PlusIcon } from "@/components/Icons";
import type { AdminCategory, AdminFoodItem } from "@/lib/admin-types";

export default function ProductPage() {
  const [products, setProducts] = useState<AdminFoodItem[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [dietFilter, setDietFilter] = useState<"all" | "veg" | "nonveg">("all");

  // Add Product form state
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Biryani");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [prepTime, setPrepTime] = useState("20 mins");
  const [badge, setBadge] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");
  const [isVeg, setIsVeg] = useState(true);
  const [isPopular, setIsPopular] = useState(true);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isRecommended, setIsRecommended] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    const [foodsRes, catsRes] = await Promise.all([
      fetch("/api/admin/foods"),
      fetch("/api/admin/categories"),
    ]);
    const foodsJson = (await foodsRes.json()) as { foods: AdminFoodItem[] };
    const catsJson = (await catsRes.json()) as { categories: AdminCategory[] };

    const loadedCats = catsJson.categories ?? [];
    setProducts(foodsJson.foods ?? []);
    setCategories(loadedCats);
    if (
      loadedCats.length > 0 &&
      !loadedCats.some((c) => c.name === category)
    ) {
      setCategory(loadedCats[0].name);
    }
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAddProduct(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const parsedPrice = Number(price);
    if (!name.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError("Please enter a valid product name and price.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/foods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category,
          price: parsedPrice,
          originalPrice: originalPrice ? Number(originalPrice) : undefined,
          prepTime,
          badge,
          imageUrl,
          description,
          isVeg,
          isAvailable: true,
          isPopular,
          isBestSeller,
          isRecommended,
        }),
      });
      const json = (await res.json()) as {
        food?: AdminFoodItem;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Unable to add product.");
      } else {
        setNotice(`Added "${json.food?.name ?? name}" to ${category}!`);
        setName("");
        setPrice("");
        setOriginalPrice("");
        setBadge("");
        setImageUrl("");
        setDescription("");
        await loadAll();
      }
    } catch {
      setError("Network error while adding product.");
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
    await loadAll();
  }

  async function handleDeleteProduct(product: AdminFoodItem) {
    const res = await fetch(
      `/api/admin/foods?id=${encodeURIComponent(product.id)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      setNotice(`Removed "${product.name}" from products.`);
      await loadAll();
    }
  }

  const filteredProducts = products.filter((item) => {
    if (categoryFilter !== "All" && item.category !== categoryFilter) {
      return false;
    }
    if (dietFilter === "veg" && !item.isVeg) return false;
    if (dietFilter === "nonveg" && item.isVeg) return false;

    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  return (
    <AdminShell
      title="Product"
      subtitle="Add new products and manage every item currently on your menu"
      action={
        <a href="#add-product" className="btn-primary">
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

      {/* Add Product Form */}
      <section id="add-product" className="card" style={{ marginBottom: 22 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">Add New Product</h3>
            <p className="card-subtitle">
              Fill in the product details below to publish directly to the menu
            </p>
          </div>
          <span className="badge-red">{products.length} Total Products</span>
        </div>

        <form onSubmit={handleAddProduct}>
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="product-name">
                Product Name *
              </label>
              <input
                id="product-name"
                className="input"
                placeholder="e.g. Chicken 65 Biryani"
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
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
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
                  checked={isVeg}
                  onChange={(e) => setIsVeg(e.target.checked)}
                />
                Pure Veg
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
              <span>{submitting ? "Adding Product..." : "Add Product"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Products List */}
      <section className="card">
        <div className="toolbar">
          <div>
            <h3 className="card-title">
              Products ({filteredProducts.length})
            </h3>
            <p className="card-subtitle">
              Search, filter, pause availability, or remove products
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
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
            <select
              className="select"
              style={{ maxWidth: 140 }}
              value={dietFilter}
              onChange={(e) =>
                setDietFilter(e.target.value as "all" | "veg" | "nonveg")
              }
            >
              <option value="all">All Types</option>
              <option value="veg">Veg Only</option>
              <option value="nonveg">Non-Veg</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Type</th>
                <th>Price</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product) => (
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
                    <span className={product.isVeg ? "badge-white" : "badge-red"}>
                      {product.isVeg ? "Veg" : "Non-Veg"}
                    </span>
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
                    <button
                      type="button"
                      className="btn-danger-ghost"
                      onClick={() => handleDeleteProduct(product)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {filteredProducts.length === 0 && (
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
