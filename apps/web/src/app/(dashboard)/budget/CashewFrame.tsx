"use client";

import { useEffect, useState } from "react";
import { CASHEW_SETTINGS_KEY, withAppLook, type AppLook } from "@/lib/cashewSettings";

// Writes the app's look into Cashew's saved settings, then loads Cashew; Cashew reads its settings only when it starts.
// On phones the frame stops above the app's navigation bar, which the layout leaves room for.
export function CashewFrame({ look, openSettings }: { look: AppLook; openSettings: boolean }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CASHEW_SETTINGS_KEY, withAppLook(localStorage.getItem(CASHEW_SETTINGS_KEY), look));
    } catch { /* storage blocked: Cashew opens with its own settings */ }
    setSrc(openSettings ? "/cashew/index.html?page=settings" : "/cashew/index.html");
  }, [look.palette, look.theme, look.accent, look.language, look.timeFormat, JSON.stringify(look.display), openSettings]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!src) return null;
  return <iframe key={src} src={src} title="Budget (Cashew)" className="block h-[calc(100dvh-80px-env(safe-area-inset-bottom))] w-full border-0 md:h-screen" />;
}
