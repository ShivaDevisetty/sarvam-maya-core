"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { applyPalette, resolveMode } from "./applyPalette";
import { ACCENT_PRESETS, PALETTES, THEME_PREFS, findPalette, isHexColor, onAccentFor, toThemePref, type Mode, type Palette, type ThemePref } from "./palettes";

const THEME_LABELS: Record<ThemePref, string> = { light: "Light", dark: "Dark", system: "System" };

// A tiny picture of the app in this palette: sidebar strip (colour 1) and main area (colour 2).
function Preview({ palette, mode }: { palette: Palette; mode: Mode }) {
  const { main, sidebar } = palette[mode];
  const surface = `color-mix(in oklab, ${main.bg}, white ${mode === "dark" ? 7 : 60}%)`;
  return (
    <span aria-hidden className="flex h-20 overflow-hidden rounded-xl border border-line">
      <span className="flex w-[30%] flex-col gap-1.5 p-2" style={{ background: `linear-gradient(180deg, ${sidebar.bg}, color-mix(in oklab, ${sidebar.bg} 82%, black))` }}>
        <span className="h-1 w-3/4 rounded-full" style={{ background: sidebar.text, opacity: 0.85 }} />
        <span className="flex h-2.5 items-center rounded-full px-1" style={{ background: sidebar.activeBg }}><span className="h-0.5 w-3/4 rounded-full" style={{ background: sidebar.activeText }} /></span>
        <span className="h-1 w-2/3 rounded-full" style={{ background: sidebar.text, opacity: 0.6 }} />
        <span className="h-1 w-1/2 rounded-full" style={{ background: sidebar.text, opacity: 0.6 }} />
      </span>
      <span className="flex flex-1 flex-col gap-1.5 p-2" style={{ background: main.bg }}>
        <span className="h-1.5 w-1/2 rounded-full" style={{ background: main.text, opacity: 0.8 }} />
        <span className="flex flex-1 flex-col justify-between rounded-md p-1.5" style={{ background: surface }}>
          <span className="h-1 w-3/4 rounded-full" style={{ background: main.text, opacity: 0.35 }} />
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-7 rounded" style={{ background: main.accent }} />
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: main.accent2 }} />
          </span>
        </span>
      </span>
    </span>
  );
}

// Theme (Light / Dark / System), the colour palette and an optional accent colour. All apply instantly, then save
// to this account after 300 ms; if the save fails the previous choice is put back.
export function AppearanceControls({ initialPalette, initialTheme, initialAccent }: { initialPalette: string; initialTheme: string; initialAccent: string | null }) {
  const [palette, setPalette] = useState(findPalette(initialPalette).id);
  const [theme, setTheme] = useState<ThemePref>(toThemePref(initialTheme));
  const [mode, setMode] = useState<Mode>("light");
  const [accent, setAccent] = useState<string | null>(isHexColor(initialAccent) ? initialAccent : null); // null = palette accent
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const saved = useRef({ palette, theme, accentColor: accent });
  const timer = useRef<number>();
  const cards = useRef<(HTMLButtonElement | null)[]>([]);

  // Previews follow the theme that is actually showing (System resolves to the OS setting).
  useEffect(() => {
    setMode(resolveMode(theme));
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setMode(resolveMode("system"));
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(t);
  }, [toast]);

  function choose(next: { palette?: string; theme?: ThemePref; accentColor?: string | null }) {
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
        setToast({ text: next.palette ? "Palette saved" : next.theme ? "Theme saved" : "Accent colour saved", ok: true });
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

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (index + step + PALETTES.length) % PALETTES.length;
    choose({ palette: PALETTES[next].id });
    cards.current[next]?.focus();
  }

  return (
    <div className="flex flex-col gap-5">
      <label className="flex max-w-xs flex-col gap-1 text-sm">
        <span className="text-gray-500">Theme</span>
        <select value={theme} onChange={(event) => choose({ theme: toThemePref(event.target.value) })} className="rounded-card border border-line bg-surface-muted px-3 py-2.5 outline-none focus:border-accent">
          {THEME_PREFS.map((value) => <option key={value} value={value}>{THEME_LABELS[value]}</option>)}
        </select>
      </label>

      <div>
        <p id="palette-label" className="text-sm font-semibold">Color palette</p>
        <p className="text-xs text-gray-500">Changes the sidebar and the main area together.</p>
        <div role="radiogroup" aria-labelledby="palette-label" className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {PALETTES.map((p, index) => {
            const selected = p.id === palette;
            return (
              <button
                key={p.id}
                ref={(el) => { cards.current[index] = el; }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => choose({ palette: p.id })}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={`relative flex flex-col gap-2 rounded-2xl border p-2 text-left transition ${selected ? "border-accent ring-2 ring-accent" : "border-line hover:border-accent/50"}`}
              >
                <Preview palette={p} mode={mode} />
                <span className="flex items-start justify-between gap-2 px-0.5">
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold">{p.name}</span>
                    <span className="block font-mono text-[10px] text-gray-500">{p.swatch[0]} {p.swatch[1]}</span>
                  </span>
                  {selected && <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-on-accent"><Check size={12} strokeWidth={3} /></span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <AccentPicker accent={accent} paletteAccent={findPalette(palette)[mode].main.accent} onChoose={(value) => choose({ accentColor: value })} />

      {toast && (
        <div role="status" className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-sm font-medium shadow-lg ${toast.ok ? "bg-accent text-on-accent" : "bg-danger text-white"}`}>
          {toast.text}
        </div>
      )}
    </div>
  );
}

// Accent colour: the palette's own accent (default) or an override, for buttons, active items and highlights in the
// main area. Button text switches between white and near-black to stay readable on whatever is picked.
function AccentPicker({ accent, paletteAccent, onChoose }: { accent: string | null; paletteAccent: string; onChoose: (value: string | null) => void }) {
  const swatch = (hex: string | null, label: string) => {
    const color = hex ?? paletteAccent;
    const selected = (accent ?? null) === hex;
    return (
      <button key={label} type="button" role="radio" aria-checked={selected} aria-label={label} title={label} onClick={() => onChoose(hex)}
        className={`grid h-9 w-9 place-items-center rounded-full border border-line transition ${selected ? "ring-2 ring-offset-2 ring-offset-[var(--surface)] ring-[var(--text)]" : "hover:scale-105"}`}
        style={{ background: color, color: onAccentFor(color) }}>
        {selected ? <Check size={15} strokeWidth={3} /> : hex === null ? <span className="text-[9px] font-bold">P</span> : null}
      </button>
    );
  };
  return (
    <div className="border-t border-line pt-5">
      <p id="accent-label" className="text-sm font-semibold">Accent colour</p>
      <p className="text-xs text-gray-500">Buttons, active items and highlights in the main area. Uses the palette's accent unless you pick one.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <div role="radiogroup" aria-labelledby="accent-label" className="flex flex-wrap items-center gap-2.5">
          {swatch(null, "Palette accent")}
          {ACCENT_PRESETS.map((hex) => swatch(hex, hex))}
        </div>
        <label className="flex items-center gap-2 rounded-full border border-line bg-surface-muted py-1 pl-1 pr-3 text-xs">
          <input type="color" aria-label="Custom accent colour" value={(accent ?? paletteAccent).toLowerCase()} onChange={(event) => onChoose(event.target.value.toUpperCase())} className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0" />
          Custom
        </label>
        {accent && <button type="button" onClick={() => onChoose(null)} className="text-xs font-medium text-accent">Use palette accent</button>}
      </div>
      <p className="mt-2 font-mono text-[11px] text-gray-500">{accent ? `Custom ${accent}` : `Palette accent ${paletteAccent}`}</p>
    </div>
  );
}
