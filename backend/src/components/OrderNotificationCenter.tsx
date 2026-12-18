"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { PanelRole } from "@/components/AdminShell";
import {
  BellIcon,
  CloseIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from "@/components/Icons";
import type { OrderNotificationItem } from "@/lib/order-notifications";

const SOUND_STORAGE_KEY = "spicecraft_notif_sound_enabled";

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

export function OrderNotificationCenter({ role }: { role: PanelRole }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<OrderNotificationItem[]>([]);
  const [seenIds, setSeenIds] = useState<Set<string>>(() => new Set());
  const [toasts, setToasts] = useState<OrderNotificationItem[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [desktopPermission, setDesktopPermission] = useState<
    NotificationPermission | "unsupported"
  >("unsupported");

  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const soundEnabledRef = useRef(true);

  const isSuperAdmin = role === "super-admin";
  const ordersHref = isSuperAdmin ? "/orders" : "/admin/orders";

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
    if ("Notification" in window) {
      setDesktopPermission(window.Notification.permission);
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
            router.push(ordersHref);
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
    [isSuperAdmin, ordersHref, router],
  );

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications?limit=15", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        notifications?: OrderNotificationItem[];
      };
      const rawList = json.notifications ?? [];
      const list = rawList.filter((item) => item.status !== "delivered");
      const activeIds = new Set(list.map((item) => item.id));

      if (!initializedRef.current) {
        initializedRef.current = true;
        list.forEach((item) => knownOrderIdsRef.current.add(item.id));

        const storedSeen = loadSeenIds(role);
        if (storedSeen) {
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
          setSeenIds(initialSeen);
          saveSeenIds(role, initialSeen);
        }
        setNotifications(list);
      setToasts((prev) => prev.filter((t) => activeIds.has(t.id)));
        return;
      }

      const newlyArrived = list.filter(
        (item) => !knownOrderIdsRef.current.has(item.id),
      );
      list.forEach((item) => knownOrderIdsRef.current.add(item.id));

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
    void fetchNotifications();

    const pollTimer = window.setInterval(() => {
      void fetchNotifications();
    }, 4000);

    let eventSource: EventSource | null = null;
    if (typeof window !== "undefined" && "EventSource" in window) {
      eventSource = new EventSource("/api/admin/notifications/stream");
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
            return [incoming, ...withoutDup].slice(0, 15);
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
        setNotifications((prev) => prev.filter((item) => item.id !== orderId));
        setToasts((prev) => prev.filter((toast) => toast.id !== orderId));
        setSeenIds((prev) => {
          if (prev.has(orderId)) return prev;
          const next = new Set(prev);
          next.add(orderId);
          saveSeenIds(role, next);
          return next;
        });
      } else {
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === orderId
              ? { ...item, status: nextStatus as OrderNotificationItem["status"] }
              : item,
          ),
        );
      }
    };
    window.addEventListener("spicecraft:order-status-updated", handleStatusUpdated);

    return () => {
      window.clearInterval(pollTimer);
      window.removeEventListener(
        "spicecraft:order-status-updated",
        handleStatusUpdated,
      );
      eventSource?.close();
    };
  }, [fetchNotifications, triggerAlertsForNewOrder]);

  useEffect(() => {
    if (!open) return;
    function handleEsc(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [open]);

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

  function markAllAsRead() {
    const updated = new Set(seenIds);
    notifications.forEach((item) => updated.add(item.id));
    setSeenIds(updated);
    saveSeenIds(role, updated);
    setToasts([]);
  }

  function markSingleAsRead(id: string) {
    if (seenIds.has(id)) return;
    const updated = new Set(seenIds);
    updated.add(id);
    setSeenIds(updated);
    saveSeenIds(role, updated);
  }

  function handleOpenOrder(item: OrderNotificationItem) {
    markSingleAsRead(item.id);
    setToasts((prev) => prev.filter((t) => t.id !== item.id));
    setOpen(false);
    router.push(ordersHref);
  }

  function toggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(SOUND_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors.
      }
    }
    if (next) {
      playKitchenChime();
    }
  }

  async function requestDesktopPermission() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const result = await window.Notification.requestPermission();
      setDesktopPermission(result);
    } catch {
      // Ignore permission rejection.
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
      {open && (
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
                <p className="notif-dropdown-subtitle">
                  {unreadCount > 0
                    ? `${unreadCount} new incoming ${unreadCount === 1 ? "order" : "orders"}`
                    : "All recent orders reviewed"}
                </p>
              </div>
              <div className="notif-header-controls">
                <button
                  type="button"
                  className="notif-icon-btn"
                  onClick={toggleSound}
                  title={soundEnabled ? "Mute alert chime" : "Enable alert chime"}
                  aria-label={soundEnabled ? "Mute alert chime" : "Enable alert chime"}
                >
                  {soundEnabled ? <VolumeOnIcon /> : <VolumeOffIcon />}
                </button>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="notif-mark-read-btn"
                    onClick={markAllAsRead}
                  >
                    Mark all read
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

            {desktopPermission === "default" && (
              <div className="notif-desktop-prompt">
                <span>Get browser popup alerts for new orders</span>
                <button
                  type="button"
                  className="notif-mark-read-btn"
                  onClick={requestDesktopPermission}
                >
                  Enable
                </button>
              </div>
            )}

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

            <div className="notif-dropdown-footer">
              <button
                type="button"
                className="btn-primary"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={() => {
                  setOpen(false);
                  router.push(ordersHref);
                }}
              >
                Open Orders Page
              </button>
            </div>
          </aside>
        </>
      )}

      {/* Right-Side Live Incoming Order Toast Notifications */}
      {toasts.length > 0 && !open && (
        <div className="notif-toast-stack" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className="notif-toast-card">
              <div className="notif-toast-head">
                <div className="notif-toast-badge">
                  <span className="notif-pulse-dot" />
                  New Order #{toast.orderId}
                </div>
                <button
                  type="button"
                  className="notif-toast-close"
                  onClick={() => {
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
                  onClick={() => handleOpenOrder(toast)}
                >
                  View Order
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
