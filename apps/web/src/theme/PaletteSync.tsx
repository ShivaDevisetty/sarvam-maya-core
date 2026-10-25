"use client";

import { useEffect } from "react";
import { applyPalette, STORAGE_PALETTE, STORAGE_THEME } from "./applyPalette";
import { toThemePref } from "./palettes";

// Applies the signed-in account's saved palette (server wins over the localStorage cache) and, while the theme
// is "system", follows the OS light/dark switch. The latest choice is read from localStorage, which Settings updates.
export function PaletteSync({ palette, theme, accent }: { palette: string; theme: string; accent: string | null }) {
  useEffect(() => {
    applyPalette(palette, toThemePref(theme), accent);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      let saved = { palette, theme };
      try { saved = { palette: localStorage.getItem(STORAGE_PALETTE) ?? palette, theme: localStorage.getItem(STORAGE_THEME) ?? theme }; } catch { /* keep server values */ }
      if (saved.theme === "system") applyPalette(saved.palette, "system");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [palette, theme, accent]);
  return null;
}
