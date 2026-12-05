"use client";

import { useEffect, useRef, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { applyPalette } from "./applyPalette";
import { THEME_PREFS, ACCENTS, isHexColor, onAccentFor, toThemePref, accentFor, type ThemePref } from "./palettes";

const THEME_LABELS: Record<ThemePref, string> = { light: "Light", dark: "Dark", system: "System" };

// Appearance (ADR 0024): one of Sarvix's five accents and light, dark or system. Each applies instantly, then saves to
// this account after 300 ms; if the save fails the previous choice is put back.
// `own`: saved through /api/account, the account's own route (a member's, ADR 0028).
export function AppearanceControls({ initialTheme, initialAccent, own = false }: { initialTheme: string; initialAccent: string | null; own?: boolean }) {
  const [theme, setTheme] = useState<ThemePref>(toThemePref(initialTheme));
  const [accent, setAccent] = useState<string | null>(isHexColor(initialAccent) ? initialAccent : null); // null = orange
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const saved = useRef({ theme, accentColor: accent });
  const timer = useRef<number>();

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(t);
  }, [toast]);

  function choose(next: { theme?: ThemePref; accentColor?: string | null }, label: string) {
    const value = { theme: next.theme ?? theme, accentColor: next.accentColor !== undefined ? next.accentColor : accent };
    setTheme(value.theme);
    setAccent(value.accentColor);
    applyPalette(value.theme, value.accentColor);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      const response = await fetch(own ? "/api/account" : "/api/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }).catch(() => null);
      if (response?.ok) {
        saved.current = value;
        setToast({ text: `${label} saved`, ok: true });
      } else {
        const back = saved.current;
        setTheme(back.theme);
        setAccent(back.accentColor);
        applyPalette(back.theme, back.accentColor);
        setToast({ text: "Could not save. Your previous colours are back.", ok: false });
      }
    }, 300);
  }

  // An accent saved before Sarvix shows as its orange.
  const current = accentFor(accent).accent;

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 px-4 py-4">
        <span className="flex items-center gap-4">
          <AppIcon name="appearance" size={24} className="text-fg" />
          <span>
            <span id="accent-label" className="block text-base font-semibold">Accent colour</span>
            <span className="block text-sm text-muted">For highlights, toggles and selections</span>
          </span>
        </span>
        <div role="radiogroup" aria-labelledby="accent-label" className="flex flex-wrap items-center gap-2.5 ps-10">
          {ACCENTS.map((a) => {
            const selected = current === a.accent;
            return (
              <button key={a.accent} type="button" role="radio" aria-checked={selected} aria-label={a.name} title={a.name}
                onClick={() => choose({ accentColor: a.accent }, "Accent colour")}
                className={`grid h-10 w-10 place-items-center rounded-full transition ${selected ? "ring-[3px] ring-fg ring-offset-2 ring-offset-[var(--surface)]" : "hover:scale-105"}`}
                style={{ background: a.accent, color: onAccentFor(a.accent) }}>
                {selected && <AppIcon name="check" size={18} />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-4 px-4 py-3.5">
        <AppIcon name="theme" size={24} className="shrink-0 text-fg" />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold">Theme</span>
          <span className="block text-sm text-muted">Light, dark, or follow this device</span>
        </span>
        <select value={theme} aria-label="Theme" onChange={(event) => choose({ theme: toThemePref(event.target.value) }, "Theme")} className="rounded-xl bg-container px-4 py-2.5 text-sm text-on-container outline-none">
          {THEME_PREFS.map((value) => <option key={value} value={value}>{THEME_LABELS[value]}</option>)}
        </select>
      </div>

      {toast && (
        <div role="status" className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-sm font-medium shadow-lg ${toast.ok ? "bg-fg text-[var(--bg)]" : "bg-danger text-white"}`}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
