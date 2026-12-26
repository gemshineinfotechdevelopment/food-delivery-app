"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AdminShell, type PanelRole } from "@/components/AdminShell";
import { ArrowLeftIcon, MealTimeIcon, PlusIcon } from "@/components/Icons";
import type { AdminMealTime, MealManualOverride } from "@/lib/admin-types";

interface MealTimeWithMeta extends AdminMealTime {
  productCount?: number;
  isOpenNow?: boolean;
  statusMessage?: string;
}

const MODE_LABELS: Record<MealManualOverride, string> = {
  auto: "Auto Schedule",
  enabled: "Manual Enable",
  disabled: "Manual Disable",
};

function resolveMealMode(mealTime: MealTimeWithMeta): MealManualOverride {
  if (!mealTime.isActive || mealTime.manualOverride === "disabled") {
    return "disabled";
  }
  if (mealTime.manualOverride === "enabled") {
    return "enabled";
  }
  return "auto";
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

export function MealManagementView({
  role = "super-admin",
}: {
  role?: PanelRole;
}) {
  const router = useRouter();
  const dishesBaseHref =
    role === "admin"
      ? "/admin/meal-management/dishes"
      : "/meal-management/dishes";

  const [mealTimes, setMealTimes] = useState<MealTimeWithMeta[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("11:30");
  const [manualOverride, setManualOverride] =
    useState<MealManualOverride>("auto");

  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadMealTimes = useCallback(async () => {
    const res = await fetch("/api/admin/meal-times");
    const json = (await res.json()) as { mealTimes?: MealTimeWithMeta[] };
    setMealTimes(json.mealTimes ?? []);
  }, []);

  useEffect(() => {
    void loadMealTimes();
  }, [loadMealTimes]);

  function resetForm() {
    setShowForm(false);
    setEditingId(null);
    setName("");
    setStartTime("08:00");
    setEndTime("11:30");
    setManualOverride("auto");
    setFormError(null);
  }

  function openAddForm() {
    resetForm();
    setNotice(null);
    setShowForm(true);
  }

  function startEdit(mealTime: MealTimeWithMeta) {
    resetForm();
    setEditingId(mealTime.id);
    setName(mealTime.name);
    setStartTime(mealTime.startTime || "08:00");
    setEndTime(mealTime.endTime || "11:30");
    setManualOverride(resolveMealMode(mealTime));
    setNotice(null);
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setFormError("Please enter a meal time name.");
      return;
    }

    if (!startTime || !endTime || startTime === endTime) {
      setFormError("Please choose valid and distinct start and end times.");
      return;
    }

    const duplicate = mealTimes.some(
      (mt) =>
        mt.id !== editingId && mt.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      setFormError(`Meal time "${trimmed}" already exists.`);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/meal-times", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name: trimmed,
          startTime,
          endTime,
          isActive: manualOverride !== "disabled",
          manualOverride,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(json.error ?? "Failed to save meal time.");
      } else {
        setNotice(
          editingId
            ? `Updated "${trimmed}" (${formatTime12h(startTime)} – ${formatTime12h(endTime)}).`
            : `Added "${trimmed}" (${formatTime12h(startTime)} – ${formatTime12h(endTime)}).`,
        );
        resetForm();
        await loadMealTimes();
      }
    } catch {
      setFormError("Network error while saving meal time.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSetMode(
    mealTime: MealTimeWithMeta,
    nextMode: MealManualOverride,
  ) {
    const currentMode = resolveMealMode(mealTime);
    if (currentMode === nextMode || updatingId === mealTime.id) return;

    setUpdatingId(mealTime.id);
    setNotice(null);
    try {
      const nextActive = nextMode !== "disabled";
      const res = await fetch("/api/admin/meal-times", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: mealTime.id,
          isActive: nextActive,
          manualOverride: nextMode,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice(json.error ?? `Failed to update "${mealTime.name}".`);
        return;
      }

      if (nextMode === "enabled") {
        setNotice(
          `"${mealTime.name}" manually enabled — open for orders regardless of time.`,
        );
      } else if (nextMode === "disabled") {
        setNotice(
          `"${mealTime.name}" manually disabled — closed for customer orders.`,
        );
      } else {
        setNotice(
          `"${mealTime.name}" set to automatic schedule (${formatTime12h(mealTime.startTime)} – ${formatTime12h(mealTime.endTime)}).`,
        );
      }
      await loadMealTimes();
    } catch {
      setNotice(`Network error while updating "${mealTime.name}".`);
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleToggleActive(mealTime: MealTimeWithMeta) {
    const currentMode = resolveMealMode(mealTime);
    const nextMode: MealManualOverride =
      currentMode === "disabled" ? "auto" : "disabled";
    await handleSetMode(mealTime, nextMode);
  }

  async function handleDelete(mealTime: MealTimeWithMeta) {
    const res = await fetch(
      `/api/admin/meal-times?id=${encodeURIComponent(mealTime.id)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      if (editingId === mealTime.id) resetForm();
      setNotice(`Deleted meal time "${mealTime.name}".`);
      await loadMealTimes();
    }
  }

  const liveCount = mealTimes.filter((m) => m.isActive && m.isOpenNow).length;
  const activeCount = mealTimes.filter((m) => m.isActive).length;

  return (
    <AdminShell
      role={role}
      title="Meal Management"
      subtitle={
        showForm
          ? editingId
            ? "Update meal time name, serving hours, and availability"
            : "Add a meal time and its serving hours"
          : "Configure serving hours for each meal slot — click any card to inspect its dishes"
      }
      action={
        showForm ? (
          <button type="button" className="btn-outline" onClick={resetForm}>
            <ArrowLeftIcon />
            <span>Back to Meal Management</span>
          </button>
        ) : (
          <button type="button" className="btn-primary" onClick={openAddForm}>
            <PlusIcon />
            <span>Add Meal Time</span>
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
                {editingId ? "Edit Meal Time" : "Add Meal Time"}
              </h3>
              <p className="card-subtitle">
                Dishes assigned to this meal time are visible only within its hours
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

          <form onSubmit={handleSubmit} className="form-grid">
            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="meal-time-name">
                Meal Time Name *
              </label>
              <input
                id="meal-time-name"
                className="input"
                placeholder="e.g. Breakfast, Lunch, Dinner, Evening Snacks"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="meal-time-start">
                Start Time *
              </label>
              <input
                id="meal-time-start"
                type="time"
                className="input"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="meal-time-end">
                End Time *
              </label>
              <input
                id="meal-time-end"
                type="time"
                className="input"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
              />
            </div>

            <div
              className="form-field-full"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12,
                padding: "12px 14px",
                borderRadius: 10,
                border: "1px solid var(--border-light)",
                background: "var(--bg-subtle)",
              }}
            >
              <div>
                <div className="form-toggle-title">Availability Mode</div>
                <div className="form-toggle-subtitle">
                  {manualOverride === "enabled"
                    ? "Force open now (ignores serving hours)"
                    : manualOverride === "disabled"
                      ? "Manually disabled (closed for customers)"
                      : `Automatic schedule (${formatTime12h(startTime)} – ${formatTime12h(endTime)})`}
                </div>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(["auto", "enabled", "disabled"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={
                      manualOverride === mode ? "btn-primary" : "btn-outline"
                    }
                    style={{ padding: "7px 12px", fontSize: 12.5 }}
                    onClick={() => setManualOverride(mode)}
                  >
                    {MODE_LABELS[mode]}
                  </button>
                ))}
              </div>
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
              <button type="button" className="btn-outline" onClick={resetForm}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                <PlusIcon />
                <span>
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save Meal Time"
                      : "Create Meal Time"}
                </span>
              </button>
            </div>
          </form>
        </section>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div>
              <h3 className="card-title">
                Serving Schedules ({mealTimes.length})
              </h3>
              <p className="card-subtitle">
                {activeCount} enabled • {liveCount} live right now
              </p>
            </div>
          </div>

          <div className="meal-cards-grid">
            {mealTimes.map((mealTime) => {
              const dishCount = mealTime.productCount ?? 0;
              const mode = resolveMealMode(mealTime);
              const isLive = mode === "enabled" || (mode === "auto" && Boolean(mealTime.isOpenNow));
              const isBusy = updatingId === mealTime.id;
              const statusLabel =
                mode === "disabled"
                  ? "Manual OFF"
                  : mode === "enabled"
                    ? "Manual ON"
                    : isLive
                      ? "Live Now"
                      : "Off Hours";

              return (
                <article
                  key={mealTime.id}
                  onClick={() =>
                    router.push(
                      `${dishesBaseHref}?id=${encodeURIComponent(mealTime.id)}`,
                    )
                  }
                  className={`meal-card ${isLive ? "meal-card-live" : ""} ${
                    !mealTime.isActive ? "meal-card-disabled" : ""
                  }`}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: 14,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        minWidth: 0,
                      }}
                    >
                      <div
                        className="kpi-icon"
                        style={{
                          width: 44,
                          height: 44,
                          background: isLive
                            ? "var(--red-primary)"
                            : "var(--bg-red-soft)",
                          color: isLive ? "#ffffff" : "var(--red-primary)",
                        }}
                      >
                        <MealTimeIcon />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <h4
                          style={{
                            margin: 0,
                            fontSize: 17.5,
                            lineHeight: 1.3,
                            fontWeight: 700,
                            color: "var(--text-dark)",
                          }}
                        >
                          {mealTime.name}
                        </h4>
                        <div
                          style={{
                            fontSize: 13.5,
                            lineHeight: 1.4,
                            color: "var(--text-muted)",
                            fontWeight: 500,
                            marginTop: 2,
                          }}
                        >
                          {formatTime12h(mealTime.startTime)} –{" "}
                          {formatTime12h(mealTime.endTime)}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        flexShrink: 0,
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span
                        className={isLive ? "badge-solid-red" : "badge-white"}
                      >
                        {statusLabel}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={mode !== "disabled"}
                        aria-label={`Toggle ${mealTime.name}`}
                        disabled={isBusy}
                        onClick={() => void handleToggleActive(mealTime)}
                        className={`toggle-switch ${mode !== "disabled" ? "toggle-switch-on" : ""}`}
                      >
                        <span className="toggle-knob" />
                      </button>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 8,
                      padding: "10px 12px",
                      borderRadius: 10,
                      border: "1px solid var(--border-light)",
                      background: "var(--bg-subtle)",
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: "var(--text-muted)",
                      }}
                    >
                      Manual Control:
                    </span>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        flexWrap: "wrap",
                      }}
                    >
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSetMode(mealTime, "auto")}
                        className={
                          mode === "auto" ? "btn-primary" : "btn-outline"
                        }
                        style={{ padding: "5px 10px", fontSize: 12 }}
                      >
                        Auto
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSetMode(mealTime, "enabled")}
                        className={
                          mode === "enabled" ? "btn-primary" : "btn-outline"
                        }
                        style={{ padding: "5px 10px", fontSize: 12 }}
                      >
                        Enable
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSetMode(mealTime, "disabled")}
                        className={
                          mode === "disabled" ? "btn-primary" : "btn-outline"
                        }
                        style={{ padding: "5px 10px", fontSize: 12 }}
                      >
                        Disable
                      </button>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingTop: 14,
                      borderTop: "1px solid var(--border-light)",
                      gap: 12,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      <span className="badge-red">
                        {dishCount} dish{dishCount === 1 ? "" : "es"}
                      </span>
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: "var(--red-primary)",
                        }}
                      >
                        View dishes →
                      </span>
                    </div>

                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: "7px 12px", fontSize: 13 }}
                        onClick={() => startEdit(mealTime)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-danger-ghost"
                        style={{ padding: "7px 12px", fontSize: 13 }}
                        onClick={() => handleDelete(mealTime)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
