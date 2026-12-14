"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";

import { AdminShell, type PanelRole } from "@/components/AdminShell";
import { ArrowLeftIcon, MealTimeIcon, PlusIcon } from "@/components/Icons";
import type {
  AdminFoodItem,
  AdminMealTime,
  FoodType,
} from "@/lib/admin-types";

interface MealTimeWithMeta extends AdminMealTime {
  productCount?: number;
  isOpenNow?: boolean;
}

function formatTime12h(value: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return value;
  const hour24 = Number.parseInt(match[1], 10);
  const minute = match[2];
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minute} ${period}`;
}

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

function MealTimeDishesContent({ role }: { role: PanelRole }) {
  const searchParams = useSearchParams();
  const mealTimeId = searchParams.get("id") ?? "";

  const isSuperAdmin = role === "super-admin";
  const mealManagementHref = isSuperAdmin
    ? "/meal-management"
    : "/admin/meal-management";
  const mealTimeBaseHref = `${mealManagementHref}/dishes`;
  const productsHref = isSuperAdmin ? "/products" : "/admin/products";

  const [mealTimes, setMealTimes] = useState<MealTimeWithMeta[]>([]);
  const [foods, setFoods] = useState<AdminFoodItem[]>([]);
  const [search, setSearch] = useState("");
  const [dietFilter, setDietFilter] = useState<"all" | FoodType>("all");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [mealRes, foodsRes] = await Promise.all([
        fetch("/api/admin/meal-times"),
        fetch(
          mealTimeId
            ? `/api/admin/foods?meal_time_id=${encodeURIComponent(mealTimeId)}`
            : "/api/admin/foods",
        ),
      ]);
      const mealJson = (await mealRes.json()) as {
        mealTimes?: MealTimeWithMeta[];
      };
      const foodsJson = (await foodsRes.json()) as { foods?: AdminFoodItem[] };
      setMealTimes(mealJson.mealTimes ?? []);
      setFoods(foodsJson.foods ?? []);
    } finally {
      setLoading(false);
    }
  }, [mealTimeId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleToggleAvailability(food: AdminFoodItem) {
    if (!isSuperAdmin) return;
    await fetch("/api/admin/foods", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: food.id, isAvailable: !food.isAvailable }),
    });
    await loadData();
  }

  const currentMealTime =
    mealTimes.find((mt) => mt.id === mealTimeId) ?? null;

  const filteredFoods = foods.filter((food) => {
    if (dietFilter !== "all" && food.food_type !== dietFilter) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      food.name.toLowerCase().includes(q) ||
      food.category.toLowerCase().includes(q)
    );
  });

  const windowLabel = currentMealTime
    ? `${formatTime12h(currentMealTime.startTime)} – ${formatTime12h(currentMealTime.endTime)}`
    : "";

  const statusLabel = !currentMealTime
    ? "Meal Time"
    : !currentMealTime.isActive
      ? "Disabled"
      : currentMealTime.isOpenNow
        ? "Live Now"
        : "Off Hours (Hidden)";

  return (
    <AdminShell
      role={role}
      title={
        currentMealTime ? `${currentMealTime.name} Dishes` : "Meal Time Dishes"
      }
      subtitle={
        currentMealTime
          ? `Serving window: ${windowLabel} • ${statusLabel}`
          : "View dishes scheduled for this meal time"
      }
      action={
        <div style={{ display: "flex", gap: 10 }}>
          <Link href={mealManagementHref} className="btn-outline">
            <ArrowLeftIcon />
            <span>Back to Meal Management</span>
          </Link>
          <Link
            href={
              currentMealTime
                ? `${productsHref}?add=1&meal_time_id=${encodeURIComponent(currentMealTime.id)}`
                : `${productsHref}?add=1`
            }
            className="btn-primary"
          >
            <PlusIcon />
            <span>Add Product</span>
          </Link>
        </div>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <section className="card">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div className="kpi-icon" style={{ width: 46, height: 46 }}>
                <MealTimeIcon />
              </div>
              <div>
                <h3 className="card-title">
                  {currentMealTime
                    ? `${currentMealTime.name} (${foods.length} dish${foods.length === 1 ? "" : "es"})`
                    : loading
                      ? "Loading meal time..."
                      : "Meal time not found"}
                </h3>
                {currentMealTime && (
                  <p className="card-subtitle">
                    Active hours: <strong>{windowLabel}</strong> — dishes outside these hours are hidden from customers
                  </p>
                )}
              </div>
            </div>

            {currentMealTime && (
              <span
                className={
                  currentMealTime.isActive && currentMealTime.isOpenNow
                    ? "badge-solid-red"
                    : "badge-white"
                }
              >
                {statusLabel}
              </span>
            )}
          </div>

          {mealTimes.length > 0 && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginTop: 16,
                paddingTop: 14,
                borderTop: "1px solid var(--border-light)",
              }}
            >
              {mealTimes.map((mt) => {
                const active = mt.id === mealTimeId;
                return (
                  <Link
                    key={mt.id}
                    href={`${mealTimeBaseHref}?id=${encodeURIComponent(mt.id)}`}
                    className={active ? "btn-primary" : "btn-outline"}
                    style={{ padding: "7px 12px", fontSize: 13 }}
                  >
                    <span>
                      {mt.name} ({mt.productCount ?? 0})
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="card">
          <div className="toolbar">
            <div>
              <h3 className="card-title">
                Dishes in {currentMealTime?.name ?? "Meal Time"} (
                {filteredFoods.length})
              </h3>
              <p className="card-subtitle">
                Every product assigned to this meal time window
              </p>
            </div>

            <div
              className="toolbar-filters"
              style={{ justifyContent: "flex-end" }}
            >
              <input
                className="input"
                style={{ maxWidth: 220 }}
                placeholder="Search dishes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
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
                  <th>Dish</th>
                  <th>Category</th>
                  <th>Food Type</th>
                  <th style={{ textAlign: "center" }}>Meal Times</th>
                  <th>Price</th>
                  <th>Availability</th>
                </tr>
              </thead>
              <tbody>
                {filteredFoods.map((food) => (
                  <tr key={food.id}>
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
                          src={food.imageUrl}
                          alt={food.name}
                          className="thumb-img"
                        />
                        <div>
                          <div className="table-cell-title">{food.name}</div>
                          <div className="table-cell-sub">{food.prepTime}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="badge-red">{food.category}</span>
                    </td>
                    <td>
                      <FoodTypeBadge foodType={food.food_type} />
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
                        {(food.mealTimes ?? []).map((mtName) => (
                          <span key={mtName} className="badge-white">
                            {mtName}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td style={{ fontWeight: 700 }}>₹{food.price}</td>
                    <td>
                      {isSuperAdmin ? (
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(food)}
                          className={
                            food.isAvailable ? "badge-solid-red" : "badge-white"
                          }
                          style={{ cursor: "pointer" }}
                        >
                          {food.isAvailable ? "Available" : "Paused"}
                        </button>
                      ) : (
                        <span
                          className={
                            food.isAvailable ? "badge-solid-red" : "badge-white"
                          }
                        >
                          {food.isAvailable ? "Available" : "Paused"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}

                {!loading && filteredFoods.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      style={{
                        textAlign: "center",
                        color: "var(--text-muted)",
                        padding: 28,
                      }}
                    >
                      No dishes found in{" "}
                      {currentMealTime?.name ?? "this meal time"} yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

export function MealTimeDishesView({
  role = "super-admin",
}: {
  role?: PanelRole;
}) {
  return (
    <Suspense fallback={null}>
      <MealTimeDishesContent role={role} />
    </Suspense>
  );
}
