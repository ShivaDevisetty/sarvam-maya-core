"use client";

import { useEffect } from "react";
import { applyPalette, STORAGE_THEME } from "./applyPalette";
import { toThemePref } from "./palettes";

// Applies the signed-in account's saved theme and accent (server wins over the localStorage cache) and, while the theme
// is "system", follows the OS light/dark switch. The latest choice is read from localStorage, which Settings updates.
export function PaletteSync({ theme, accent }: { theme: string; accent: string | null }) {
  useEffect(() => {
    applyPalette(toThemePref(theme), accent);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      let saved = theme;
      try { saved = localStorage.getItem(STORAGE_THEME) ?? theme; } catch { /* keep the server value */ }
      if (saved === "system") applyPalette("system");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme, accent]);
  return null;
}
