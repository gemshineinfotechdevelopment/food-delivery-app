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

function formatRelativeTime(isoString: string): string {
  const timestamp = Date.parse(isoString);
  if (!Number.isFinite(timestamp)) return "Just now";
  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return "Just now";
  const diffMins = Math.floor(diffSeconds / 60);
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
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

export function AdminOrderMessageBanner({ role }: { role: PanelRole }) {
  const router = useRouter();
  const [unreadOrders, setUnreadOrders] = useState<OrderNotificationItem[]>([]);
  const isSuperAdmin = role === "super-admin";
  const ordersHref = isSuperAdmin ? "/orders" : "/admin/orders";

  const syncFromStorageAndApi = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications?limit=10", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        notifications?: OrderNotificationItem[];
      };
      const list = json.notifications ?? [];
      const seen = loadSeenIds(role) ?? new Set<string>();
      setUnreadOrders(list.filter((item) => !seen.has(item.id)));
    } catch {
      // Ignore transient banner sync errors.
    }
  }, [role]);

  useEffect(() => {
    void syncFromStorageAndApi();

    const onSync = () => {
      void syncFromStorageAndApi();
    };
    window.addEventListener("spicecraft:new-order", onSync);
    window.addEventListener("spicecraft:notifications-updated", onSync);
    return () => {
      window.removeEventListener("spicecraft:new-order", onSync);
      window.removeEventListener("spicecraft:notifications-updated", onSync);
    };
  }, [syncFromStorageAndApi]);

  if (unreadOrders.length === 0) return null;

  const latest = unreadOrders[0];
  const extraCount = unreadOrders.length - 1;

  function dismissAll() {
    const seen = loadSeenIds(role) ?? new Set<string>();
    unreadOrders.forEach((o) => seen.add(o.id));
    saveSeenIds(role, seen);
    setUnreadOrders([]);
    window.dispatchEvent(new CustomEvent("spicecraft:notifications-updated"));
  }

  function openOrders() {
    dismissAll();
    router.push(ordersHref);
  }

  return (
    <div className="order-msg-banner" role="status" aria-live="polite">
      <div className="order-msg-banner-left">
        <span className="notif-pulse-dot" />
        <span className="order-msg-banner-label">New Order Message:</span>
        <span className="order-msg-banner-text">
          <strong>#{latest.orderId}</strong> from{" "}
          <strong>{latest.customerName}</strong> ({latest.customerPhone}) —{" "}
          {latest.itemsSummary}
          {isSuperAdmin && latest.totalAmount > 0
            ? ` (₹${latest.totalAmount.toFixed(2)})`
            : ""}
          {extraCount > 0 ? ` • +${extraCount} more` : ""}
        </span>
      </div>
      <div className="order-msg-banner-actions">
        <button
          type="button"
          className="btn-primary order-msg-view-btn"
          onClick={openOrders}
        >
          View Order
        </button>
        <button
          type="button"
          className="btn-outline order-msg-dismiss-btn"
          onClick={dismissAll}
        >
          Mark Read
        </button>
      </div>
    </div>
  );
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

  const containerRef = useRef<HTMLDivElement | null>(null);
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
        return [item, ...prev].slice(0, 3);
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
      const list = json.notifications ?? [];

      if (!initializedRef.current) {
        initializedRef.current = true;
        list.forEach((item) => knownOrderIdsRef.current.add(item.id));

        const storedSeen = loadSeenIds(role);
        if (storedSeen) {
          setSeenIds(storedSeen);
          const recentUnseen = list.filter((item) => {
            if (storedSeen.has(item.id)) return false;
            const createdMs = Date.parse(item.createdAt);
            return Number.isFinite(createdMs) && Date.now() - createdMs <= 10 * 60 * 1000;
          });
          if (recentUnseen.length > 0) {
            setToasts(recentUnseen.slice(0, 2));
          }
        } else {
          // First time opening: keep active/undelivered orders highlighted as unread messages
          const initialSeen = new Set<string>(
            list
              .filter((item) => item.status === "delivered")
              .map((item) => item.id),
          );
          setSeenIds(initialSeen);
          saveSeenIds(role, initialSeen);
        }
        setNotifications(list);
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("spicecraft:notifications-updated"),
          );
        }
        return;
      }

      const newlyArrived = list.filter(
        (item) => !knownOrderIdsRef.current.has(item.id),
      );
      list.forEach((item) => knownOrderIdsRef.current.add(item.id));

      setNotifications(list);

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
    }, 5000);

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

    return () => {
      window.clearInterval(pollTimer);
      eventSource?.close();
    };
  }, [fetchNotifications, triggerAlertsForNewOrder]);

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  useEffect(() => {
    const syncSeen = () => {
      const latestSeen = loadSeenIds(role);
      if (latestSeen) {
        setSeenIds(latestSeen);
      }
    };
    window.addEventListener("spicecraft:notifications-updated", syncSeen);
    return () => {
      window.removeEventListener("spicecraft:notifications-updated", syncSeen);
    };
  }, [role]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !seenIds.has(item.id)).length,
    [notifications, seenIds],
  );

  function markAllAsRead() {
    const updated = new Set(seenIds);
    notifications.forEach((item) => updated.add(item.id));
    setSeenIds(updated);
    saveSeenIds(role, updated);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("spicecraft:notifications-updated"));
    }
  }

  function markSingleAsRead(id: string) {
    if (seenIds.has(id)) return;
    const updated = new Set(seenIds);
    updated.add(id);
    setSeenIds(updated);
    saveSeenIds(role, updated);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("spicecraft:notifications-updated"));
    }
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
      <div className="notif-wrapper" ref={containerRef}>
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

        {open && (
          <div className="notif-dropdown" role="dialog" aria-label="Order Notifications">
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

            <div className="notif-list">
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
                          {formatRelativeTime(item.createdAt)}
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
                className="notif-view-all-btn"
                onClick={() => {
                  setOpen(false);
                  router.push(ordersHref);
                }}
              >
                Open Orders Page
              </button>
            </div>
          </div>
        )}
      </div>

      {toasts.length > 0 && (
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
