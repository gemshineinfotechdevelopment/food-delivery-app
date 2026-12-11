"use client";

import { useEffect, useState, type FormEvent } from "react";

import { AdminShell } from "@/components/AdminShell";
import { PlusIcon } from "@/components/Icons";
import type { AdminCategory } from "@/lib/admin-types";

export default function CategoriesPage() {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadCategories() {
    const res = await fetch("/api/admin/categories");
    const json = (await res.json()) as { categories: AdminCategory[] };
    setCategories(json.categories ?? []);
  }

  useEffect(() => {
    void loadCategories();
  }, []);

  function resetForm() {
    setEditingId(null);
    setShowForm(false);
    setName("");
    setSubtitle("");
    setImageUrl("");
    setIsActive(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!name.trim()) {
      setError("Please enter a category name.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name,
          subtitle,
          imageUrl,
          isActive,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to save category.");
      } else {
        setNotice(
          editingId
            ? `Updated category "${name.trim()}".`
            : `Added category "${name.trim()}".`,
        );
        resetForm();
        await loadCategories();
      }
    } catch {
      setError("Network error while saving category.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(category: AdminCategory) {
    setError(null);
    await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: category.id, isActive: !category.isActive }),
    });
    await loadCategories();
  }

  async function handleDelete(category: AdminCategory) {
    setError(null);
    const res = await fetch(
      `/api/admin/categories?id=${encodeURIComponent(category.id)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      if (editingId === category.id) resetForm();
      setNotice(`Removed category "${category.name}".`);
      await loadCategories();
    }
  }

  function startEdit(category: AdminCategory) {
    setEditingId(category.id);
    setShowForm(true);
    setName(category.name);
    setSubtitle(category.subtitle);
    setImageUrl(category.imageUrl);
    setIsActive(category.isActive);
    setNotice(null);
    setError(null);
  }

  const filtered = categories.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) || c.subtitle.toLowerCase().includes(q)
    );
  });

  return (
      <AdminShell
        title="Categories"
        subtitle="Manage, edit, and toggle menu categories shown on the app"
        action={
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setEditingId(null);
              setName("");
              setSubtitle("");
              setImageUrl("");
              setIsActive(true);
              setShowForm(true);
            }}
          >
            <PlusIcon />
            <span>Add Category</span>
          </button>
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

      {(showForm || editingId) && (
        <section className="card" style={{ marginBottom: 22 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">
                {editingId ? "Edit Category" : "Add New Category"}
              </h3>
              <p className="card-subtitle">
                {editingId
                  ? "Update category details and menu visibility"
                  : "Organize dishes under clean kitchen categories"}
              </p>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn-outline" onClick={resetForm}>
                Cancel
              </button>
              <button
                type="submit"
                form="category-form"
                className="btn-primary"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>

          <form id="category-form" onSubmit={handleSubmit} className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="cat-name">
                Category Name *
              </label>
              <input
                id="cat-name"
                className="input"
                placeholder="e.g. Biryani, South Indian"
                value={name}
                onChange={(e) => setName(e.target.value)}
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
                placeholder="e.g. Hyderabadi & Lucknowi dum"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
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
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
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
                aria-checked={isActive}
                onClick={() => setIsActive((v) => !v)}
                className={`toggle-switch ${isActive ? "toggle-switch-on" : ""}`}
              >
                <span className="toggle-knob" />
              </button>
            </div>

          </form>
        </section>
      )}

      <section className="card">
          <div className="toolbar">
            <div>
              <h3 className="card-title">All Categories ({filtered.length})</h3>
              <p className="card-subtitle">
                Toggle visibility, edit details, or delete categories
              </p>
            </div>
            <input
              className="input"
              style={{ maxWidth: 240 }}
              placeholder="Search categories..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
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
                {filtered.map((category) => (
                  <tr key={category.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={category.imageUrl}
                          alt={category.name}
                          className="thumb-img"
                        />
                        <div>
                          <div style={{ fontWeight: 700 }}>{category.name}</div>
                          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                            {category.subtitle}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(category)}
                        className={
                          category.isActive ? "badge-solid-red" : "badge-white"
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
                          onClick={() => startEdit(category)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-danger-ghost"
                          onClick={() => handleDelete(category)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={3}
                      style={{ textAlign: "center", color: "var(--text-muted)" }}
                    >
                      No matching categories found.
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
