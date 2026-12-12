"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AdminShell } from "@/components/AdminShell";
import { CloseIcon, MealTimeIcon } from "@/components/Icons";
import type {
  MealAvailabilityView,
  MealManualOverride,
} from "@/lib/admin-types";

interface MealsApiResponse {
  timezone: string;
  serverTimeIst: string;
  serverTime24h: string;
  meals: MealAvailabilityView[];
}

interface PendingOverrideAction {
  meal: MealAvailabilityView;
  nextOverride: MealManualOverride;
  nextEnabled: boolean;
  title: string;
  description: string;
}

const OVERRIDE_LABELS: Record<MealManualOverride, string> = {
  auto: "Automatic Schedule (IST)",
  enabled: "Manual Override: Force Enabled",
  disabled: "Manual Override: Force Disabled",
};

export default function MealTimingsPage() {
  const [meals, setMeals] = useState<MealAvailabilityView[]>([]);
  const [serverTimeIst, setServerTimeIst] = useState<string>("Loading IST...");
  const [loading, setLoading] = useState(true);

  // Schedule editor state per card
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [draftStartTime, setDraftStartTime] = useState("07:00");
  const [draftEndTime, setDraftEndTime] = useState("11:00");
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Confirmation modal state before changing manual override
  const [pendingOverride, setPendingOverride] =
    useState<PendingOverrideAction | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMeals = useCallback(async () => {
    try {
      const res = await fetch("/api/meals");
      const json = (await res.json()) as MealsApiResponse;
      setMeals(json.meals ?? []);
      setServerTimeIst(json.serverTimeIst ?? "Asia/Kolkata");
    } catch {
      setError("Failed to load meal timings from server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMeals();
    const timer = setInterval(() => {
      void loadMeals();
    }, 30000);
    return () => clearInterval(timer);
  }, [loadMeals]);

  function openScheduleEditor(meal: MealAvailabilityView) {
    setEditingMealId(meal.id);
    setDraftStartTime(meal.start_time);
    setDraftEndTime(meal.end_time);
    setError(null);
    setNotice(null);
  }

  function cancelScheduleEditor() {
    setEditingMealId(null);
    setError(null);
  }

  async function handleSaveSchedule(e: FormEvent, meal: MealAvailabilityView) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!draftStartTime || !draftEndTime || draftStartTime === draftEndTime) {
      setError("Start Time and End Time must be valid and distinct.");
      return;
    }

    setSavingSchedule(true);
    try {
      const res = await fetch(
        `/api/meals/${encodeURIComponent(meal.id)}/schedule`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            start_time: draftStartTime,
            end_time: draftEndTime,
          }),
        },
      );
      const json = (await res.json()) as {
        meal?: MealAvailabilityView;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Unable to update meal schedule.");
      } else {
        setNotice(
          `Saved ${meal.meal_name} schedule (${json.meal?.formatted_window ?? `${draftStartTime} – ${draftEndTime}`}).`,
        );
        setEditingMealId(null);
        await loadMeals();
      }
    } catch {
      setError("Network error while saving schedule.");
    } finally {
      setSavingSchedule(false);
    }
  }

  function requestOverrideChange(
    meal: MealAvailabilityView,
    nextOverride: MealManualOverride,
  ) {
    setError(null);
    setNotice(null);

    const nextEnabled = nextOverride !== "disabled";
    const actionLabel =
      nextOverride === "auto"
        ? "Switch to Automatic IST Schedule"
        : nextOverride === "enabled"
          ? "Force Enable Meal Now"
          : "Force Disable Meal Now";

    const description =
      nextOverride === "auto"
        ? `Customers will see "${meal.meal_name}" automatically between ${meal.formatted_window} IST.`
        : nextOverride === "enabled"
          ? `"${meal.meal_name}" will be marked Available for ordering immediately, even outside ${meal.formatted_window} IST.`
          : `"${meal.meal_name}" will be immediately closed and disabled for customer ordering until re-enabled.`;

    setPendingOverride({
      meal,
      nextOverride,
      nextEnabled,
      title: `${actionLabel} — ${meal.meal_name}`,
      description,
    });
  }

  async function confirmOverrideChange() {
    if (!pendingOverride) return;
    const { meal, nextOverride, nextEnabled } = pendingOverride;
    setUpdatingStatusId(meal.id);
    setError(null);

    try {
      const res = await fetch(
        `/api/meals/${encodeURIComponent(meal.id)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            manual_override: nextOverride,
            is_enabled: nextEnabled,
          }),
        },
      );
      const json = (await res.json()) as {
        meal?: MealAvailabilityView;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to update manual override.");
      } else {
        setNotice(
          `${meal.meal_name}: ${json.meal?.status_message ?? "Updated availability"}.`,
        );
        await loadMeals();
      }
    } catch {
      setError("Network error while updating manual override.");
    } finally {
      setUpdatingStatusId(null);
      setPendingOverride(null);
    }
  }

  const availableCount = meals.filter((m) => m.is_available_now).length;

  return (
    <AdminShell
      title="Meal Time Management"
      subtitle="Automatic schedule-based availability in Asia/Kolkata (IST) with manual admin overrides"
      action={
        <button
          type="button"
          className="btn-outline"
          onClick={() => void loadMeals()}
        >
          <MealTimeIcon />
          <span>Refresh IST Status</span>
        </button>
      }
    >
      {/* Server IST Clock & Overview Bar */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <p className="kpi-label">Server Time (IST)</p>
            <p className="kpi-value" style={{ fontSize: 22 }}>
              {serverTimeIst}
            </p>
            <p className="kpi-meta">Asia/Kolkata automatic engine</p>
          </div>
          <div className="kpi-icon">
            <MealTimeIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Available Now</p>
            <p className="kpi-value">
              {loading ? "—" : `${availableCount} / ${meals.length}`}
            </p>
            <p className="kpi-meta">Live orderable meals</p>
          </div>
          <div className="kpi-icon">
            <MealTimeIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Auto Scheduled</p>
            <p className="kpi-value">
              {loading
                ? "—"
                : meals.filter((m) => m.manual_override === "auto").length}
            </p>
            <p className="kpi-meta">Runs without cron or open tab</p>
          </div>
          <div className="kpi-icon">
            <MealTimeIcon />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <p className="kpi-label">Manual Overrides</p>
            <p className="kpi-value">
              {loading
                ? "—"
                : meals.filter((m) => m.manual_override !== "auto").length}
            </p>
            <p className="kpi-meta">Forced On / Forced Off slots</p>
          </div>
          <div className="kpi-icon">
            <MealTimeIcon />
          </div>
        </div>
      </div>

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

      {/* Meal Schedule Cards Grid */}
      <div className="cards-grid-4">
        {meals.map((meal) => {
          const isEditing = editingMealId === meal.id;
          const isUpdatingStatus = updatingStatusId === meal.id;

          return (
            <article
              key={meal.id}
              className="card"
              style={{
                height: "100%",
                padding: 16,
                display: "flex",
                flexDirection: "column",
                gap: 14,
                borderTop: meal.is_available_now
                  ? "3px solid #16a34a"
                  : "3px solid #dc2626",
              }}
            >
              {/* Header: Meal Name + Green/Red Status */}
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div className="kpi-icon" style={{ width: 40, height: 40 }}>
                    <MealTimeIcon />
                  </div>
                  <div>
                    <h3 className="card-title">{meal.meal_name}</h3>
                    <p className="card-subtitle">
                      {meal.productCount ?? 0} assigned product
                      {(meal.productCount ?? 0) === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>

                <span
                  className={
                    meal.is_available_now ? "badge-veg" : "badge-nonveg"
                  }
                >
                  <span
                    className={`diet-dot ${
                      meal.is_available_now
                        ? "diet-dot-veg"
                        : "diet-dot-nonveg"
                    }`}
                  />
                  {meal.is_available_now ? "Available" : "Unavailable"}
                </span>
              </div>

              {/* Status Reason & Mode */}
              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border-light)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 500 }}>
                  {meal.status_message}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Mode: {OVERRIDE_LABELS[meal.manual_override]}
                  {meal.crossesMidnight ? " • Crosses Midnight" : ""}
                </div>
              </div>

              {/* Time Schedule or Time Picker Form */}
              {isEditing ? (
                <form
                  onSubmit={(e) => handleSaveSchedule(e, meal)}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                    padding: 12,
                    borderRadius: 12,
                    border: "1px solid var(--red-border)",
                    background: "#ffffff",
                  }}
                >
                  <div className="form-grid">
                    <div className="form-field">
                      <label
                        className="form-label"
                        htmlFor={`start-${meal.id}`}
                      >
                        Start Time
                      </label>
                      <input
                        id={`start-${meal.id}`}
                        type="time"
                        className="input"
                        value={draftStartTime}
                        onChange={(e) => setDraftStartTime(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label" htmlFor={`end-${meal.id}`}>
                        End Time
                      </label>
                      <input
                        id={`end-${meal.id}`}
                        type="time"
                        className="input"
                        value={draftEndTime}
                        onChange={(e) => setDraftEndTime(e.target.value)}
                        required
                      />
                    </div>
                  </div>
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
                      onClick={cancelScheduleEditor}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn-primary"
                      disabled={savingSchedule}
                    >
                      {savingSchedule ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                </form>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      padding: "8px 10px",
                      borderRadius: 10,
                      border: "1px solid var(--border-light)",
                    }}
                  >
                    <div
                      style={{ fontSize: 12, color: "var(--text-muted)" }}
                    >
                      Next Opening Time
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                      {meal.next_open_time}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: "8px 10px",
                      borderRadius: 10,
                      border: "1px solid var(--border-light)",
                    }}
                  >
                    <div
                      style={{ fontSize: 12, color: "var(--text-muted)" }}
                    >
                      Next Closing Time
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                      {meal.next_close_time}
                    </div>
                  </div>
                </div>
              )}

              {/* Actions: Edit Schedule + Manual Override Selector */}
              <div
                style={{
                  marginTop: "auto",
                  paddingTop: 12,
                  borderTop: "1px solid var(--border-light)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  {!isEditing && (
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => openScheduleEditor(meal)}
                    >
                      Edit Schedule
                    </button>
                  )}

                  <Link
                    href={`/categories/meal-time?id=${encodeURIComponent(meal.id)}`}
                    className="btn-danger-ghost"
                  >
                    View Dishes
                  </Link>
                </div>

                <div>
                  <div
                    className="form-label"
                    style={{ marginBottom: 6, fontSize: 12.5 }}
                  >
                    Manual Enable / Disable Override
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                      gap: 6,
                    }}
                  >
                    <button
                      type="button"
                      disabled={
                        isUpdatingStatus || meal.manual_override === "auto"
                      }
                      onClick={() => requestOverrideChange(meal, "auto")}
                      className={
                        meal.manual_override === "auto"
                          ? "btn-primary"
                          : "btn-outline"
                      }
                      style={{ padding: "7px 6px", fontSize: 12.5 }}
                    >
                      Auto
                    </button>
                    <button
                      type="button"
                      disabled={
                        isUpdatingStatus || meal.manual_override === "enabled"
                      }
                      onClick={() => requestOverrideChange(meal, "enabled")}
                      className={
                        meal.manual_override === "enabled"
                          ? "btn-primary"
                          : "btn-outline"
                      }
                      style={{ padding: "7px 6px", fontSize: 12.5 }}
                    >
                      Enable
                    </button>
                    <button
                      type="button"
                      disabled={
                        isUpdatingStatus || meal.manual_override === "disabled"
                      }
                      onClick={() => requestOverrideChange(meal, "disabled")}
                      className={
                        meal.manual_override === "disabled"
                          ? "btn-primary"
                          : "btn-outline"
                      }
                      style={{ padding: "7px 6px", fontSize: 12.5 }}
                    >
                      Disable
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Confirmation Dialog before changing Manual Override */}
      {pendingOverride && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="override-confirm-title"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(17, 24, 39, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 60,
          }}
        >
          <div
            className="card"
            style={{
              maxWidth: 440,
              width: "100%",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h3 id="override-confirm-title" className="card-title">
                {pendingOverride.title}
              </h3>
              <button
                type="button"
                className="btn-danger-ghost"
                onClick={() => setPendingOverride(null)}
                aria-label="Close confirmation dialog"
              >
                <CloseIcon />
              </button>
            </div>
            <p className="card-subtitle" style={{ margin: 0 }}>
              {pendingOverride.description}
            </p>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
                marginTop: 4,
              }}
            >
              <button
                type="button"
                className="btn-outline"
                onClick={() => setPendingOverride(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={updatingStatusId === pendingOverride.meal.id}
                onClick={() => void confirmOverrideChange()}
              >
                {updatingStatusId === pendingOverride.meal.id
                  ? "Updating..."
                  : "Confirm Override"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
