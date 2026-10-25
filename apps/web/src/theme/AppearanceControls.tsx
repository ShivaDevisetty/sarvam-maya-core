"use client";

import { useEffect, useRef, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { MacToggle } from "@/components/settings/MacControls";
import { applyPalette } from "./applyPalette";
import { ACCENT_PRESETS, DEFAULT_ACCENT, PALETTE_ACCENTS, THEME_PREFS, isHexColor, onAccentFor, toPalette, toThemePref, type PaletteId, type ThemePref } from "./palettes";

const THEME_LABELS: Record<ThemePref, string> = { light: "Light", dark: "Dark", system: "System" };

// Cashew's Appearance settings: accent colour, Material You, full black dark background and theme. Each applies
// instantly, then saves to this account after 300 ms; if the save fails the previous choice is put back.
export function AppearanceControls({ initialPalette, initialTheme, initialAccent }: { initialPalette: string; initialTheme: string; initialAccent: string | null }) {
  const [palette, setPalette] = useState<PaletteId>(toPalette(initialPalette));
  const [theme, setTheme] = useState<ThemePref>(toThemePref(initialTheme));
  const [accent, setAccent] = useState<string | null>(isHexColor(initialAccent) ? initialAccent : null); // null = Cashew's default
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const saved = useRef({ palette, theme, accentColor: accent });
  const timer = useRef<number>();

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(t);
  }, [toast]);

  function choose(next: { palette?: PaletteId; theme?: ThemePref; accentColor?: string | null }, label: string) {
    const value = { palette: next.palette ?? palette, theme: next.theme ?? theme, accentColor: next.accentColor !== undefined ? next.accentColor : accent };
    setPalette(value.palette);
    setTheme(value.theme);
    setAccent(value.accentColor);
    applyPalette(value.palette, value.theme, value.accentColor);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      const response = await fetch("/api/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }).catch(() => null);
      if (response?.ok) {
        saved.current = value;
        setToast({ text: `${label} saved`, ok: true });
      } else {
        const back = saved.current;
        setPalette(back.palette);
        setTheme(back.theme);
        setAccent(back.accentColor);
        applyPalette(back.palette, back.theme, back.accentColor);
        setToast({ text: "Could not save. Your previous colours are back.", ok: false });
      }
    }, 300);
  }

  const materialYou = palette !== "standard";
  const current = accent ?? DEFAULT_ACCENT;
  // `pair` draws an old two-tone palette as a split circle.
  const swatch = (hex: string, label: string, pair?: [string, string]) => {
    const selected = current.toUpperCase() === hex.toUpperCase();
    return (
      <button key={hex} type="button" role="radio" aria-checked={selected} aria-label={label} title={label}
        onClick={() => choose({ accentColor: hex === DEFAULT_ACCENT ? null : hex }, pair ? label : "Accent colour")}
        className={`grid h-10 w-10 place-items-center rounded-full transition ${selected ? "ring-[3px] ring-fg ring-offset-2 ring-offset-[var(--surface)]" : "hover:scale-105"}`}
        style={{
          background: pair ? `linear-gradient(135deg, ${pair[0]} 50%, ${pair[1]} 50%)` : hex,
          color: onAccentFor(pair ? pair[0] : hex),
          // A hairline so a near-white or near-black half still shows on the card.
          ...(pair && !selected ? { boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--text) 15%, transparent)" } : {}),
        }}>
        {selected && <AppIcon name="check" size={18} />}
      </button>
    );
  };

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 px-4 py-4">
        <span className="flex items-center gap-4">
          <AppIcon name="appearance" size={24} className="text-fg" />
          <span>
            <span id="accent-label" className="block text-base font-semibold">Accent colour</span>
            <span className="block text-sm text-muted">Select a colour theme for the interface</span>
          </span>
        </span>
        <div className="flex flex-wrap items-center gap-2.5 pl-10">
          <div role="radiogroup" aria-labelledby="accent-label" className="flex flex-wrap items-center gap-2.5">
            {swatch(DEFAULT_ACCENT, "Default")}
            {ACCENT_PRESETS.map((hex) => swatch(hex, hex))}
          </div>
          <label className="flex items-center gap-2 rounded-full bg-surface-muted py-1 pl-1 pr-3 text-sm">
            <input type="color" aria-label="Custom accent colour" value={current.toLowerCase()} onChange={(event) => choose({ accentColor: event.target.value.toUpperCase() }, "Accent colour")} className="h-8 w-8 cursor-pointer rounded-full border-0 bg-transparent p-0" />
            Custom
          </label>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-4 py-4">
        <span className="flex items-center gap-4">
          <AppIcon name="appearance" size={24} className="text-fg" />
          <span>
            <span id="palette-label" className="block text-base font-semibold">Palette colours</span>
            <span className="block text-sm text-muted">The earlier two-colour palettes: the sidebar in its colours, the app from its accent</span>
          </span>
        </span>
        <div role="radiogroup" aria-labelledby="palette-label" className="flex flex-wrap items-center gap-2.5 pl-10">
          {PALETTE_ACCENTS.map((p) => swatch(p.accent, p.name, p.swatch))}
        </div>
      </div>

      <Row icon="appearance" title="Material You" description="Use a colourful interface made from the accent colour">
        <MacToggle checked={materialYou} aria-label="Material You" onChange={(on) => choose({ palette: on ? "material-you" : "standard" }, "Material You")} />
      </Row>
      <Row icon="theme" title="Full black dark mode" description={materialYou ? "Keep the dark background black with Material You on" : "Turn on Material You to use this"}>
        <MacToggle checked={palette === "material-you-black"} disabled={!materialYou} aria-label="Full black dark mode" onChange={(on) => choose({ palette: on ? "material-you-black" : "material-you" }, "Dark background")} />
      </Row>
      <Row icon="theme" title="Theme" description="Light, dark, or follow this device">
        <select value={theme} aria-label="Theme" onChange={(event) => choose({ theme: toThemePref(event.target.value) }, "Theme")} className="rounded-xl bg-container px-4 py-2.5 text-sm text-on-container outline-none">
          {THEME_PREFS.map((value) => <option key={value} value={value}>{THEME_LABELS[value]}</option>)}
        </select>
      </Row>

      {toast && (
        <div role="status" className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-sm font-medium shadow-lg ${toast.ok ? "bg-fg text-[var(--bg)]" : "bg-danger text-white"}`}>
          {toast.text}
        </div>
      )}
    </div>
  );
}

// One Cashew settings row: icon, title and description, with the control at the end.
function Row({ icon, title, description, children }: { icon: "appearance" | "theme"; title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 px-4 py-3.5">
      <AppIcon name={icon} size={24} className="shrink-0 text-fg" />
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold">{title}</span>
        <span className="block text-sm text-muted">{description}</span>
      </span>
      {children}
    </div>
  );
}
