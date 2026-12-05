"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { CloseButton } from "@/components/ui/CloseButton";
import { MacCard, useInSettingsPanel } from "@/components/settings/MacControls";
import { INSTALL_DISMISSED, IOS_HINT_DISMISSED, isIos, isStandalone, showIosHint } from "@/lib/pwa";

// Installing the app (ADR 0015). Android Chrome offers it through `beforeinstallprompt`, which fires once per page load,
// so it's caught here at module level and shared by the banner and the Account page's card. iPhone Safari has no such
// event: it gets a one-time "Share, then Add to Home Screen" hint.

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as InstallEvent; notify(); });
  window.addEventListener("appinstalled", () => { deferred = null; notify(); });
}
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

const read = (key: string) => { try { return localStorage.getItem(key) === "1"; } catch { return false; } };
const remember = (key: string) => { try { localStorage.setItem(key, "1"); } catch { /* private mode */ } };

export function useInstall() {
  const canInstall = useSyncExternalStore(subscribe, () => !!deferred, () => false);
  const [env, setEnv] = useState({ standalone: true, ios: false }); // until mounted: as if installed, so SSR shows nothing
  useEffect(() => setEnv({ standalone: isStandalone(window), ios: isIos(navigator.userAgent, navigator.maxTouchPoints) }), []);
  const install = async () => {
    if (!deferred) return false;
    const event = deferred;
    await event.prompt();
    const { outcome } = await event.userChoice;
    deferred = null;
    notify();
    return outcome === "accepted";
  };
  return { canInstall, install, ...env };
}

const IosSteps = () => (
  <ol className="ms-4 list-decimal space-y-1 text-sm text-muted">
    <li>Tap <strong className="text-fg">Share</strong> in Safari&apos;s toolbar.</li>
    <li>Choose <strong className="text-fg">Add to Home Screen</strong>, then <strong className="text-fg">Add</strong>.</li>
  </ol>
);

// The one-time offer, on signed-in pages: a banner on Android, a short sheet on iPhone. Dismissing it is remembered here.
export function InstallPrompt() {
  const { canInstall, install, standalone } = useInstall();
  const [banner, setBanner] = useState(false);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    setBanner(!read(INSTALL_DISMISSED));
    setIosHint(showIosHint(navigator.userAgent, navigator.maxTouchPoints, isStandalone(window), read(IOS_HINT_DISMISSED)));
  }, []);

  if (standalone) return null;
  const layer = "liquid-glass fixed inset-x-3 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[55] mx-auto max-w-md rounded-card p-4 shadow-lg md:bottom-6";

  if (canInstall && banner) {
    return (
      // flex-wrap: with large text the buttons move under the message instead of squeezing it to nothing.
      <div role="dialog" aria-label="Install Sarvix" className={`${layer} flex flex-wrap items-center gap-3`}>
        <AppIcon name="phone" size={22} className="shrink-0 text-accent" />
        <p className="min-w-[8rem] flex-1 text-sm text-fg">Install Sarvix for a full-screen app on this device.</p>
        <button type="button" className="ms-auto shrink-0 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent" onClick={() => void install().finally(() => { remember(INSTALL_DISMISSED); setBanner(false); })}>
          Install
        </button>
        <CloseButton label="Not now" onClose={() => { remember(INSTALL_DISMISSED); setBanner(false); }} />
      </div>
    );
  }
  if (iosHint) {
    return (
      <div role="dialog" aria-label="Add Sarvix to your Home Screen" className={`${layer} space-y-2`}>
        <div className="flex items-start gap-3">
          <AppIcon name="phone" size={22} className="mt-0.5 shrink-0 text-accent" />
          <p className="min-w-0 flex-1 text-sm font-semibold text-fg">Add Sarvix to your Home Screen: it opens full-screen and can show bill alerts.</p>
          <CloseButton label="Not now" onClose={() => { remember(IOS_HINT_DISMISSED); setIosHint(false); }} />
        </div>
        <IosSteps />
      </div>
    );
  }
  return null;
}

// Settings > Account: install from here any time, or how to on iPhone. Hidden once installed.
export function InstallAppCard() {
  const { canInstall, install, standalone, ios } = useInstall();
  const inPanel = useInSettingsPanel();
  if (standalone || (!canInstall && !ios)) return null;
  return (
    <MacCard title="Install the app" description="Sarvix opens full-screen from your home screen, like any other app.">
      <div className={`space-y-3 ${inPanel ? "px-5 py-3 sm:px-10" : "p-4"}`}>
        {canInstall ? (
          <button type="button" className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent" onClick={() => void install()}>
            Install Sarvix
          </button>
        ) : (
          <IosSteps />
        )}
      </div>
    </MacCard>
  );
}
