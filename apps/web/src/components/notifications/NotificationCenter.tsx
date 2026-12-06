"use client";

import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/icons/AppIcon";
import type { IconName } from "@/components/icons/iconRegistry";
import type { InAppAlert } from "@/app/api/notifications/route";
import { showLocalNotification } from "@/lib/pushClient";

const DISMISSED_KEY = "smc_dismissed_notifications";
const NOTIFIED_KEY = "smc_notified_alerts";
const POLL_MS = 15 * 60_000; // alerts change daily at most; slow enough for Neon to sleep behind an open tab
const DESKTOP_NOTIFS_KEY = "smc_desktop_notifications_enabled";

export function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState<InAppAlert[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [desktopEnabled, setDesktopEnabled] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const panelRef = useRef<HTMLDivElement>(null);

  // Initialize dismissed state and desktop notifications preference from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const storedDismissed = localStorage.getItem(DISMISSED_KEY);
      if (storedDismissed) setDismissed(JSON.parse(storedDismissed));

      const storedDesktop = localStorage.getItem(DESKTOP_NOTIFS_KEY) === "true";
      setDesktopEnabled(storedDesktop);

      if ("Notification" in window) {
        setPermission(Notification.permission);
      }
    } catch {
      // Storage unavailable
    }
  }, []);

  // Fetch active alerts from server
  const fetchAlerts = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = await res.json();
      const freshAlerts: InAppAlert[] = data.alerts || [];
      setAlerts(freshAlerts);

      // Trigger native browser notification for unread alerts if enabled
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted" &&
        localStorage.getItem(DESKTOP_NOTIFS_KEY) === "true"
      ) {
        const storedDismissed = JSON.parse(localStorage.getItem(DISMISSED_KEY) || "[]") as string[];
        const notified = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || "[]") as string[];
        const unread = freshAlerts.filter((a) => !storedDismissed.includes(a.id) && !notified.includes(a.id));
        localStorage.setItem(NOTIFIED_KEY, JSON.stringify(freshAlerts.map((a) => a.id)));

        // Fire native notifications for top alerts. The system can show them on a lock screen, so only the title goes
        // there (a bill or category name, never an amount); the message with amounts stays in the app's list.
        unread.slice(0, 2).forEach((a) => {
          void showLocalNotification(a.title, { body: "Open Sarvix to see the details.", icon: "/icons/apple-touch-icon.png" });
        });
      }
    } catch {
      // Offline
    }
  }, []);

  // Fetch on mount and periodically
  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") fetchAlerts();
    }, POLL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") fetchAlerts();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchAlerts]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  // Unread filter
  const activeAlerts = useMemo(() => {
    return alerts.filter((a) => !dismissed.includes(a.id));
  }, [alerts, dismissed]);

  const filteredAlerts = useMemo(() => {
    if (filter === "all") return activeAlerts;
    return activeAlerts.filter((a) => a.module === filter);
  }, [activeAlerts, filter]);

  const unreadCount = activeAlerts.length;

  const dismissAlert = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const updated = [...dismissed, id];
    setDismissed(updated);
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(updated));
    } catch {
      // Storage unavailable
    }
  };

  const markAllRead = () => {
    const allIds = Array.from(new Set([...dismissed, ...alerts.map((a) => a.id)]));
    setDismissed(allIds);
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(allIds));
    } catch {
      // Storage unavailable
    }
  };

  const toggleDesktopAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      alert("Browser push notifications are not supported in this browser.");
      return;
    }

    if (Notification.permission === "granted") {
      const next = !desktopEnabled;
      setDesktopEnabled(next);
      localStorage.setItem(DESKTOP_NOTIFS_KEY, String(next));
      if (next) {
        void showLocalNotification("Desktop Alerts Active", {
          body: "You will receive in-app alerts for billing, budget, and health prompts.",
          icon: "/icons/apple-touch-icon.png",
        });
      }
    } else if (Notification.permission !== "denied") {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === "granted") {
        setDesktopEnabled(true);
        localStorage.setItem(DESKTOP_NOTIFS_KEY, "true");
        void showLocalNotification("Desktop Alerts Enabled", {
          body: "Sarvix will notify you of upcoming subscription renewals and budget caps.",
          icon: "/icons/apple-touch-icon.png",
        });
      }
    } else {
      alert("Notification permissions are blocked in your browser settings. Please unblock them to enable desktop alerts.");
    }
  };

  const getModuleIcon = (alert: InAppAlert): IconName => {
    if (alert.level === "danger") return "warning";
    switch (alert.module) {
      case "subscriptions":
        return "receipt";
      case "budget":
        return "budget";
      case "health":
        return "weight";
      case "system":
        return "security";
      default:
        return "notification";
    }
  };

  return (
    <div className="relative inline-block" ref={panelRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="relative grid h-10 w-10 place-items-center rounded-full text-fg transition hover:bg-surface-muted focus:outline-none"
        aria-label={unreadCount > 0 ? `In-App Notifications, ${unreadCount > 9 ? "9+" : unreadCount} unread` : "In-App Notifications"} // the visible badge is in the name (WCAG 2.5.3)
        title="In-App Notifications"
      >
        <AppIcon name="notification" size={20} />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 end-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-expense px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-surface animate-in fade-in">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Flyout panel */}
      {open && (
        <div className="absolute end-0 top-12 z-50 w-[360px] sm:w-[420px] rounded-3xl border border-line bg-surface p-5 shadow-2xl transition-all animate-in fade-in zoom-in-95">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-fg">Notifications</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-container px-2.5 py-0.5 text-xs font-bold text-on-container">
                  {unreadCount} unread
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-xs font-semibold text-accent hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Module Filter Pills */}
          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            {["all", "subscriptions", "budget", "health", "system"].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setFilter(m)}
                className={`rounded-full px-3 py-1 font-semibold capitalize whitespace-nowrap transition-colors ${
                  filter === m
                    ? "bg-accent text-on-accent"
                    : "bg-surface-muted/60 text-muted hover:text-fg hover:bg-surface-muted"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {/* Alert List */}
          <div className="mt-3 max-h-[360px] space-y-2.5 overflow-y-auto pe-1">
            {filteredAlerts.length === 0 ? (
              <div className="py-10 text-center">
                <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-surface-muted text-muted">
                  <AppIcon name="notification" size={18} />
                </span>
                <p className="mt-2 text-xs font-medium text-muted">No active notifications</p>
                <p className="text-[11px] text-muted/70">All clear across subscriptions, budget, and health!</p>
              </div>
            ) : (
              filteredAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="group relative flex items-start gap-3 rounded-2xl border border-line bg-surface-muted/30 p-3.5 transition hover:border-accent hover:bg-surface-muted/60"
                >
                  <span
                    className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${
                      alert.level === "danger"
                        ? "bg-danger/10 text-danger"
                        : alert.level === "warning"
                        ? "bg-tint-peach text-fg"
                        : "bg-container text-on-container"
                    }`}
                  >
                    <AppIcon name={getModuleIcon(alert)} size={16} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-fg truncate">{alert.title}</h4>
                      <button
                        type="button"
                        onClick={(e) => dismissAlert(alert.id, e)}
                        className="text-muted hover:text-fg text-xs p-0.5"
                        title="Dismiss"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-muted leading-relaxed">{alert.message}</p>
                    <Link
                      href={alert.link}
                      onClick={() => setOpen(false)}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
                    >
                      <span>Open {alert.module}</span>
                      <span>→</span>
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Push Toggle Footer */}
          <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
            <div className="flex items-center gap-2 text-muted">
              <AppIcon name="security" size={14} />
              <span>Desktop Push Alerts:</span>
              <span className="font-semibold text-fg">
                {desktopEnabled && permission === "granted" ? "Active" : "Off"}
              </span>
            </div>
            <button
              type="button"
              onClick={toggleDesktopAlerts}
              className={`rounded-full px-3 py-1 font-semibold transition ${
                desktopEnabled && permission === "granted"
                  ? "border border-line bg-surface-muted text-muted hover:text-fg"
                  : "bg-container text-on-container hover:opacity-90"
              }`}
            >
              {desktopEnabled && permission === "granted" ? "Disable" : "Enable"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

