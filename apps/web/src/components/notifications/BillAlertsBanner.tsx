"use client";

import { useEffect, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { dateLocale, hour12 } from "@/lib/displayState";
import {
  isPushSupported,
  getPushPermission,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/lib/pushClient";

export function BillAlertsBanner() {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  // The daily check (08:00 UTC, vercel.json) in this device's time zone and the account's clock format; set after
  // mount, so the server's HTML doesn't depend on a time zone.
  const [checkTime, setCheckTime] = useState("08:00 UTC");
  useEffect(() => {
    const at = new Date();
    at.setUTCHours(8, 0, 0, 0);
    setCheckTime(at.toLocaleTimeString(dateLocale(), { hour: "numeric", minute: "2-digit", hour12: hour12() }));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isDismissed = localStorage.getItem("maya_bill_alerts_dismissed") === "true";
    if (isDismissed) {
      setDismissed(true);
    }

    const isSupp = isPushSupported();
    setSupported(isSupp);
    if (!isSupp) return;

    const perm = getPushPermission();
    setPermission(perm);

    if (perm === "granted") {
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => {
          setIsSubscribed(Boolean(sub));
        })
        .catch(() => {
          setIsSubscribed(false);
        });
    }
  }, []);

  // Only once this browser is known to offer push: shown before that, it vanished after loading wherever push isn't
  // offered (an iPhone outside the installed app, some desktop browsers) and the page jumped up (CLS, T24).
  if (dismissed || supported !== true) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem("maya_bill_alerts_dismissed", "true");
  };

  const handleEnable = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await subscribeToPush(undefined, false);
      if (res.success) {
        setIsSubscribed(true);
        setPermission("granted");
        setFeedback("Alerts enabled! You'll be notified 3 days before recurring bills renew.");
      } else {
        setFeedback(res.error || "Unable to enable notifications.");
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Error enabling push alerts.");
    } finally {
      setLoading(false);
    }
  };

  const handleTestAlert = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await subscribeToPush(undefined, true);
      if (res.success) {
        setFeedback("Test notification dispatched! Check your device notifications.");
      } else {
        setFeedback(res.error || "Could not deliver test notification.");
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Error dispatching test alert.");
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async () => {
    setLoading(true);
    try {
      await unsubscribeFromPush();
      setIsSubscribed(false);
      setFeedback("Alerts disabled for this browser.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-card bg-surface p-4 text-fg shadow-card sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 sm:items-center">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
            <AppIcon name="alert" size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-fg">Bill & Subscription Alerts</h3>
              {isSubscribed && (
                <span className="inline-flex items-center gap-1 rounded-full bg-income/10 px-2 py-0.5 text-xs font-medium text-income">
                  <AppIcon name="check" size={12} />
                  Active
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted sm:text-sm">
              {permission === "denied"
                ? "Browser notifications are blocked. Enable them in site settings to receive reminders."
                : isSubscribed
                ? `Active: Sarvix checks daily at ${checkTime} and alerts you 3 days before any subscription renews.`
                : "Receive 100% free web push alerts 3 days before subscriptions and recurring bills renew."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          {isSubscribed ? (
            <>
              <button
                type="button"
                onClick={handleTestAlert}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3.5 py-1.5 text-xs font-medium text-fg shadow-sm transition-transform active:scale-95 disabled:opacity-50"
              >
                {loading ? "Sending..." : "Test Push"}
              </button>
              <button
                type="button"
                onClick={handleDisable}
                disabled={loading}
                className="rounded-full px-2.5 py-1 text-xs text-muted hover:text-fg"
                title="Disable notifications"
              >
                Disable
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleEnable}
              disabled={loading || permission === "denied"}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-on-accent shadow-sm transition-transform active:scale-95 disabled:opacity-50"
            >
              <AppIcon name="notification" size={14} />
              {loading ? "Activating..." : "Enable Bill Alerts"}
            </button>
          )}

          <button
            type="button"
            onClick={handleDismiss}
            className="ms-1 rounded-full p-1.5 text-muted hover:text-fg transition-colors"
            title="Dismiss banner"
            aria-label="Dismiss banner"
          >
            <AppIcon name="close" size={16} />
          </button>
        </div>
      </div>

      {feedback && (
        <div className="mt-3 rounded-xl bg-surface px-3 py-2 text-xs text-fg animate-in fade-in">
          {feedback}
        </div>
      )}
    </div>
  );
}
