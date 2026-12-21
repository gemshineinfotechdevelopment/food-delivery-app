"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { PanelRole } from "@/components/AdminShell";
import { BellIcon, CloseIcon } from "@/components/Icons";
import type { OrderStatus } from "@/lib/admin-types";
import type { OrderNotificationItem } from "@/lib/order-notifications";

const SOUND_STORAGE_KEY = "spicecraft_notif_sound_enabled";

const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: "placed", label: "Order Placed" },
  { value: "confirmed", label: "Confirmed" },
  { value: "preparing", label: "Preparing" },
  { value: "outForDelivery", label: "Out for Delivery" },
  { value: "delivered", label: "Delivered" },
];

const STATUS_BADGE_MAP: Record<string, string> = {
  placed: "Order Placed",
  confirmed: "Confirmed",
  preparing: "Preparing",
  outForDelivery: "Out for Delivery",
  delivered: "Delivered",
};

function getSeenStorageKey(role: PanelRole): string {
  return `spicecraft_seen_order_ids_${role}`;
}

function loadSeenIds(role: PanelRole): Set<string> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getSeenStorageKey(role));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return new Set(parsed.filter((v): v is string => typeof v === "string"));
  } catch {
    return null;
  }
}

function saveSeenIds(role: PanelRole, ids: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    const trimmed = Array.from(ids).slice(-100);
    window.localStorage.setItem(getSeenStorageKey(role), JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors.
  }
}

function formatNotificationTime(item: OrderNotificationItem): string {
  const explicit = item.orderDate?.trim();
  if (explicit && !/^just\s*now$/i.test(explicit)) {
    return explicit;
  }
  const timestamp = Date.parse(item.createdAt);
  if (!Number.isFinite(timestamp)) return "Now";
  return new Date(timestamp).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function playKitchenChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.3);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Browser autoplay policies can block sound before user interaction.
  }
}

const NOTIF_MOUNT_THROTTLE_MS = 8_000;
const NOTIF_POLL_WITH_SSE_MS = 20_000;
const NOTIF_POLL_FALLBACK_MS = 6_000;

interface SharedNotifCacheEntry {
  notifications: OrderNotificationItem[];
  seenIds: Set<string>;
  knownOrderIds: Set<string>;
  initialized: boolean;
  lastFetchedAt: number;
}

const sharedNotifCache = new Map<PanelRole, SharedNotifCacheEntry>();

function getNotifCache(role: PanelRole): SharedNotifCacheEntry {
  let entry = sharedNotifCache.get(role);
  if (!entry) {
    entry = {
      notifications: [],
      seenIds: loadSeenIds(role) ?? new Set<string>(),
      knownOrderIds: new Set<string>(),
      initialized: false,
      lastFetchedAt: 0,
    };
    sharedNotifCache.set(role, entry);
  }
  return entry;
}

export function OrderNotificationCenter({ role }: { role: PanelRole }) {
  const initialCache = useMemo(() => getNotifCache(role), [role]);
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<OrderNotificationItem[]>(
    () => initialCache.notifications,
  );
  const [seenIds, setSeenIds] = useState<Set<string>>(
    () => new Set(initialCache.seenIds),
  );
  const [toasts, setToasts] = useState<OrderNotificationItem[]>([]);
  const [selectedOrder, setSelectedOrder] =
    useState<OrderNotificationItem | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const knownOrderIdsRef = useRef<Set<string>>(initialCache.knownOrderIds);
  const initializedRef = useRef(initialCache.initialized);
  const soundEnabledRef = useRef(true);
  const sseConnectedRef = useRef(false);

  const isSuperAdmin = role === "super-admin";

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedSound = window.localStorage.getItem(SOUND_STORAGE_KEY);
      if (savedSound === "false") {
        setSoundEnabled(false);
      }
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const triggerAlertsForNewOrder = useCallback(
    (item: OrderNotificationItem) => {
      if (soundEnabledRef.current) {
        playKitchenChime();
      }

      setToasts((prev) => {
        if (prev.some((t) => t.id === item.id)) return prev;
        return [item, ...prev].slice(0, 4);
      });

      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        window.Notification.permission === "granted"
      ) {
        try {
          const amountPart =
            isSuperAdmin && item.totalAmount > 0
              ? ` • ₹${item.totalAmount.toFixed(2)}`
              : "";
          const desktopNotif = new window.Notification(
            `New Order #${item.orderId}`,
            {
              body: `${item.customerName} (${item.customerPhone})${amountPart}\n${item.itemsSummary}`,
            },
          );
          desktopNotif.onclick = () => {
            window.focus();
            setSelectedOrder(item);
            setDetailError(null);
            setOpen(false);
            desktopNotif.close();
          };
        } catch {
          // Ignore browser desktop notification failures.
        }
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("spicecraft:new-order", { detail: item }),
        );
      }
    },
    [isSuperAdmin],
  );

  const fetchNotifications = useCallback(async () => {
    const cache = getNotifCache(role);
    try {
      const res = await fetch("/api/admin/notifications?limit=15", {
        cache: "no-store",
      });
      if (!res.ok) return;
      cache.lastFetchedAt = Date.now();
      const json = (await res.json()) as {
        notifications?: OrderNotificationItem[];
      };
      const rawList = json.notifications ?? [];
      const list = rawList.filter((item) => item.status !== "delivered");
      const activeIds = new Set(list.map((item) => item.id));

      if (!initializedRef.current) {
        initializedRef.current = true;
        cache.initialized = true;
        list.forEach((item) => knownOrderIdsRef.current.add(item.id));

        const storedSeen = loadSeenIds(role);
        if (storedSeen) {
          cache.seenIds = new Set(storedSeen);
          setSeenIds(storedSeen);
          const recentUnseen = list.filter((item) => {
            if (storedSeen.has(item.id)) return false;
            const createdMs = Date.parse(item.createdAt);
            return (
              Number.isFinite(createdMs) &&
              Date.now() - createdMs <= 15 * 60 * 1000
            );
          });
          if (recentUnseen.length > 0) {
            setToasts(recentUnseen.slice(0, 3));
          }
        } else {
          const initialSeen = new Set<string>(
            list
              .filter((item) => item.status === "delivered")
              .map((item) => item.id),
          );
          cache.seenIds = new Set(initialSeen);
          setSeenIds(initialSeen);
          saveSeenIds(role, initialSeen);
        }
        cache.notifications = list;
        setNotifications(list);
        setToasts((prev) => prev.filter((t) => activeIds.has(t.id)));
        return;
      }

      const newlyArrived = list.filter(
        (item) => !knownOrderIdsRef.current.has(item.id),
      );
      list.forEach((item) => knownOrderIdsRef.current.add(item.id));

      cache.notifications = list;
      setNotifications(list);
      setToasts((prev) => prev.filter((t) => activeIds.has(t.id)));

      if (newlyArrived.length > 0) {
        newlyArrived.forEach((item) => {
          triggerAlertsForNewOrder(item);
        });
      }
    } catch {
      // Ignore transient network polling errors.
    }
  }, [role, triggerAlertsForNewOrder]);

  useEffect(() => {
    const cache = getNotifCache(role);
    knownOrderIdsRef.current = cache.knownOrderIds;
    initializedRef.current = cache.initialized;

    if (
      !cache.initialized ||
      Date.now() - cache.lastFetchedAt > NOTIF_MOUNT_THROTTLE_MS
    ) {
      void fetchNotifications();
    }

    let pollTimer: number | undefined;
    const schedulePoll = () => {
      if (pollTimer !== undefined) {
        window.clearInterval(pollTimer);
      }
      const intervalMs = sseConnectedRef.current
        ? NOTIF_POLL_WITH_SSE_MS
        : NOTIF_POLL_FALLBACK_MS;
      pollTimer = window.setInterval(() => {
        if (document.hidden) return;
        void fetchNotifications();
      }, intervalMs);
    };
    schedulePoll();

    let eventSource: EventSource | null = null;
    if (typeof window !== "undefined" && "EventSource" in window) {
      eventSource = new EventSource("/api/admin/notifications/stream");
      eventSource.addEventListener("connected", () => {
        sseConnectedRef.current = true;
        schedulePoll();
      });
      eventSource.onerror = () => {
        sseConnectedRef.current = false;
        schedulePoll();
      };
      eventSource.addEventListener("new-order", (event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            notification?: OrderNotificationItem;
          };
          const incoming = payload.notification;
          if (!incoming) return;
          const isNew = !knownOrderIdsRef.current.has(incoming.id);
          knownOrderIdsRef.current.add(incoming.id);

          setNotifications((prev) => {
            const withoutDup = prev.filter((item) => item.id !== incoming.id);
            const next = [incoming, ...withoutDup].slice(0, 15);
            cache.notifications = next;
            return next;
          });

          if (isNew) {
            triggerAlertsForNewOrder(incoming);
          }
        } catch {
          // Ignore malformed SSE data.
        }
      });
    }

    const handleStatusUpdated = (event: Event) => {
      const custom = event as CustomEvent<{ id?: string; status?: string }>;
      const orderId = custom.detail?.id;
      const nextStatus = custom.detail?.status;
      if (!orderId || !nextStatus) return;

      if (nextStatus === "delivered") {
        setNotifications((prev) => {
          const next = prev.filter((item) => item.id !== orderId);
          cache.notifications = next;
          return next;
        });
        setToasts((prev) => prev.filter((toast) => toast.id !== orderId));
        setSeenIds((prev) => {
          if (prev.has(orderId)) return prev;
          const next = new Set(prev);
          next.add(orderId);
          cache.seenIds = new Set(next);
          saveSeenIds(role, next);
          return next;
        });
      } else {
        setNotifications((prev) => {
          const next = prev.map((item) =>
            item.id === orderId
              ? { ...item, status: nextStatus as OrderNotificationItem["status"] }
              : item,
          );
          cache.notifications = next;
          return next;
        });
      }
    };
    window.addEventListener("spicecraft:order-status-updated", handleStatusUpdated);

    return () => {
      sseConnectedRef.current = false;
      if (pollTimer !== undefined) {
        window.clearInterval(pollTimer);
      }
      window.removeEventListener(
        "spicecraft:order-status-updated",
        handleStatusUpdated,
      );
      eventSource?.close();
    };
  }, [fetchNotifications, role, triggerAlertsForNewOrder]);

  useEffect(() => {
    if (!open && !selectedOrder) return;
    function handleEsc(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (selectedOrder) {
          setSelectedOrder(null);
        } else {
          setOpen(false);
        }
      }
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [open, selectedOrder]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !seenIds.has(item.id)).length,
    [notifications, seenIds],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("spicecraft:unread-count", { detail: unreadCount }),
    );
  }, [unreadCount]);

  function markSingleAsRead(id: string) {
    if (seenIds.has(id)) return;
    const updated = new Set(seenIds);
    updated.add(id);
    getNotifCache(role).seenIds = new Set(updated);
    setSeenIds(updated);
    saveSeenIds(role, updated);
  }

  function markAllAsRead() {
    if (unreadCount === 0) return;
    const updated = new Set(seenIds);
    for (const item of notifications) {
      updated.add(item.id);
    }
    getNotifCache(role).seenIds = new Set(updated);
    setSeenIds(updated);
    saveSeenIds(role, updated);
    setToasts([]);
  }

  function handleOpenOrder(item: OrderNotificationItem) {
    markSingleAsRead(item.id);
    setToasts((prev) => prev.filter((t) => t.id !== item.id));
    setOpen(false);
    setDetailError(null);
    setSelectedOrder(item);
  }

  async function handleDetailStatusChange(
    orderId: string,
    nextStatus: OrderStatus,
  ) {
    setUpdatingStatus(true);
    setDetailError(null);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: orderId, status: nextStatus }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setDetailError(json.error ?? "Unable to update order status.");
        return;
      }
      setSelectedOrder((prev) =>
        prev && prev.orderId === orderId
          ? { ...prev, status: nextStatus }
          : prev,
      );
      window.dispatchEvent(
        new CustomEvent("spicecraft:order-status-updated", {
          detail: { id: orderId, status: nextStatus },
        }),
      );
      window.dispatchEvent(new CustomEvent("spicecraft:new-order"));
    } catch {
      setDetailError("Network error while updating order status.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <>
      <div className="notif-wrapper">
        <button
          type="button"
          className={`notif-bell-btn${unreadCount > 0 ? " notif-bell-active" : ""}`}
          onClick={() => setOpen((prev) => !prev)}
          aria-label={`Order notifications (${unreadCount} unread)`}
          title="Order Notifications"
        >
          <BellIcon />
          {unreadCount > 0 && (
            <span className="notif-badge">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Right-Side Slide-Over Notification Panel */}
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div
              className="notif-drawer-backdrop"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <aside
              className="notif-side-drawer"
              role="dialog"
              aria-label="Order Notifications"
            >
            <div className="notif-dropdown-header">
              <div>
                <h4 className="notif-dropdown-title">Order Notifications</h4>
              </div>
              <div className="notif-header-controls">
                {notifications.length > 0 && (
                  <button
                    type="button"
                    className="notif-mark-read-btn"
                    onClick={markAllAsRead}
                    disabled={unreadCount === 0}
                  >
                    Read All
                  </button>
                )}
                <button
                  type="button"
                  className="notif-icon-btn"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications panel"
                >
                  <CloseIcon />
                </button>
              </div>
            </div>

            <div className="notif-drawer-list">
              {notifications.length === 0 ? (
                <div className="notif-empty">
                  No recent customer orders yet.
                </div>
              ) : (
                notifications.map((item) => {
                  const isUnread = !seenIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`notif-item${isUnread ? " notif-item-unread" : ""}`}
                      onClick={() => handleOpenOrder(item)}
                    >
                      <div className="notif-item-top">
                        <span className="notif-order-id">
                          {isUnread && <span className="notif-unread-dot" />}
                          #{item.orderId}
                        </span>
                        <span className="notif-time">
                          {formatNotificationTime(item)}
                        </span>
                      </div>
                      <div className="notif-customer">
                        {item.customerName} • {item.customerPhone}
                      </div>
                      <div className="notif-summary">{item.itemsSummary}</div>
                      <div className="notif-item-footer">
                        <span className="notif-status-chip">
                          {STATUS_BADGE_MAP[item.status] ?? item.status}
                        </span>
                        {isSuperAdmin && item.totalAmount > 0 && (
                          <span className="notif-amount">
                            ₹{item.totalAmount.toFixed(2)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
            </aside>
          </>,
          document.body,
        )}

      {/* Right-Side Live Incoming Order Toast Notifications */}
      {toasts.length > 0 &&
        !open &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="notif-toast-stack" aria-live="polite">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="notif-toast-card"
              style={{ cursor: "pointer" }}
              onClick={() => handleOpenOrder(toast)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleOpenOrder(toast);
                }
              }}
            >
              <div className="notif-toast-head">
                <div className="notif-toast-badge">
                  <span className="notif-pulse-dot" />
                  New Order #{toast.orderId}
                </div>
                <button
                  type="button"
                  className="notif-toast-close"
                  onClick={(e) => {
                    e.stopPropagation();
                    markSingleAsRead(toast.id);
                    setToasts((prev) => prev.filter((t) => t.id !== toast.id));
                  }}
                  aria-label="Dismiss notification"
                >
                  <CloseIcon />
                </button>
              </div>
              <div className="notif-toast-body">
                <strong>{toast.customerName}</strong> ({toast.customerPhone})
                <div className="notif-toast-items">{toast.itemsSummary}</div>
              </div>
              <div className="notif-toast-actions">
                {isSuperAdmin && toast.totalAmount > 0 && (
                  <span className="notif-toast-total">
                    ₹{toast.totalAmount.toFixed(2)}
                  </span>
                )}
                <button
                  type="button"
                  className="btn-primary notif-toast-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenOrder(toast);
                  }}
                >
                  View Detail
                </button>
              </div>
            </div>
          ))}
        </div>,
          document.body,
        )}

      {/* In-Place User Order Detail Modal (without leaving current page) */}
      {selectedOrder &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="modal-backdrop"
            onClick={() => setSelectedOrder(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`Order details for order ${selectedOrder.orderId}`}
          >
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 520 }}
          >
            <div className="modal-header">
              <div>
                <h3 className="card-title">
                  Order #{selectedOrder.orderId}
                </h3>
                <p className="card-subtitle">
                  {formatNotificationTime(selectedOrder)}
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order detail"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="modal-body">
              {detailError && (
                <div className="alert-banner" style={{ marginBottom: 12 }}>
                  <span>{detailError}</span>
                </div>
              )}

              <div className="order-detail-grid">
                <div className="order-detail-row">
                  <span className="order-detail-label">Customer Name</span>
                  <span className="order-detail-value">
                    {selectedOrder.customerName || "—"}
                  </span>
                </div>
                <div className="order-detail-row">
                  <span className="order-detail-label">Phone Number</span>
                  <span className="order-detail-value">
                    {selectedOrder.customerPhone || "—"}
                  </span>
                </div>
                <div className="order-detail-row">
                  <span className="order-detail-label">Email</span>
                  <span className="order-detail-value">
                    {selectedOrder.customerEmail?.trim() || "Not provided"}
                  </span>
                </div>
                <div className="order-detail-row">
                  <span className="order-detail-label">Delivery Address</span>
                  <span className="order-detail-value">
                    {selectedOrder.deliveryAddress?.trim() || "Not provided"}
                  </span>
                </div>
                <div className="order-detail-row">
                  <span className="order-detail-label">Payment Method</span>
                  <span className="order-detail-value">
                    {selectedOrder.paymentMethod || "—"}
                  </span>
                </div>
                <div className="order-detail-row">
                  <span className="order-detail-label">Ordered Items</span>
                  <span className="order-detail-value">
                    {selectedOrder.itemsSummary}
                  </span>
                </div>
                <div className="order-detail-row">
                  <span className="order-detail-label">Order Status</span>
                  <span className="order-detail-value">
                    <span className="badge-solid-red">
                      {STATUS_BADGE_MAP[selectedOrder.status] ??
                        selectedOrder.status}
                    </span>
                  </span>
                </div>
                <div
                  className="order-detail-row"
                  style={{ alignItems: "center" }}
                >
                  <span className="order-detail-label">Update Status</span>
                  <span className="order-detail-value">
                    <select
                      className="select"
                      aria-label={`Update status for order ${selectedOrder.orderId}`}
                      style={{
                        width: "auto",
                        minWidth: 140,
                        height: 32,
                        padding: "4px 8px",
                        fontSize: 12.5,
                        borderRadius: 8,
                      }}
                      value={selectedOrder.status}
                      disabled={updatingStatus}
                      onChange={(e) =>
                        handleDetailStatusChange(
                          selectedOrder.orderId,
                          e.target.value as OrderStatus,
                        )
                      }
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </span>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  marginTop: 18,
                }}
              >
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setSelectedOrder(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
          </div>,
          document.body,
        )}
    </>
  );
}
