"use client";

import { useEffect, useState } from "react";
import { isStaleChunkError, SW_ENABLED, swUrl } from "@/lib/pwa";

// Installs public/sw.js for this release (ADR 0015) and offers "New version available" when a newer release is ready,
// or when this tab can no longer load part of the app because a release replaced it. Production only, so development
// never serves a stale page.
export function ServiceWorkerRegister() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    // The kill switch: no worker, and none left behind from an earlier release (docs/deploy.md).
    if (!SW_ENABLED) {
      navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => void r.unregister())).catch(() => undefined);
      if ("caches" in window) caches.keys().then((names) => names.forEach((n) => void caches.delete(n))).catch(() => undefined);
      return;
    }
    // Reload when a new release takes over from the old one. Not when the first worker takes control on a first visit
    // (sw.js claims open pages): nothing changed then, and reloading would wipe a half-typed form, such as sign-in.
    let hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    const onController = () => {
      if (!hadController) { hadController = true; return; }
      if (!reloading) { reloading = true; window.location.reload(); }
    };
    navigator.serviceWorker.addEventListener("controllerchange", onController);

    let registration: ServiceWorkerRegistration | undefined;
    const watch = (reg: ServiceWorkerRegistration) => {
      // A worker that's installed while another controls the page is a new release waiting for the go-ahead.
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const next = reg.installing;
        next?.addEventListener("statechange", () => {
          if (next.state === "installed" && navigator.serviceWorker.controller) setWaiting(next);
        });
      });
    };
    navigator.serviceWorker.register(swUrl(), { scope: "/" }).then((reg) => { registration = reg; watch(reg); }).catch(() => undefined);

    // An installed app can stay open for days: look for a release whenever it comes back to the front.
    const onVisible = () => { if (document.visibilityState === "visible") registration?.update().catch(() => undefined); };
    document.addEventListener("visibilitychange", onVisible);

    const onError = (e: ErrorEvent | PromiseRejectionEvent) => {
      if (isStaleChunkError("reason" in e ? e.reason : e.error)) setStale(true);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onError);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onController);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onError);
    };
  }, []);

  if (!waiting && !stale) return null;
  const refresh = () => (waiting ? waiting.postMessage({ type: "SKIP_WAITING" }) : window.location.reload());
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 md:bottom-6">
      <button
        type="button"
        onClick={refresh}
        className="liquid-glass pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-full px-5 py-3 text-center text-sm font-semibold text-fg shadow-lg transition-transform active:scale-95 motion-reduce:transition-none"
      >
        <span>New version available</span>
        <span className="rounded-full bg-accent px-3 py-1 text-xs text-on-accent">Tap to refresh</span>
      </button>
    </div>
  );
}
