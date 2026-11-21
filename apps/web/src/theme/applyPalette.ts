// Applies the colour scheme to <html>: Sarvix's variables for the account's accent and light/dark (palettes.ts), plus
// data-palette (theme/sarvix.css keys off it), data-mode and data-theme (older dark-mode CSS keys off data-theme).
import { DEFAULT_PALETTE, isHexColor, schemeVars, type Mode, type ThemePref } from "./palettes";

export const STORAGE_THEME = "ui.themePref";
export const STORAGE_ACCENT = "ui.accent"; // "#rrggbb", or absent for the default accent
// Both modes' variables, for the no-flash script on pages without a session. ".v2" since Sarvix, so a cached Sarvix
// scheme from before isn't shown on the sign-in page.
const STORAGE_SCHEME = "ui.scheme.v2";

type Tables = Record<Mode, Record<string, string>>;

export const resolveMode = (pref: ThemePref): Mode =>
  pref === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : pref;

function storedAccent() {
  try { const hex = localStorage.getItem(STORAGE_ACCENT)?.split("|")[0]; return isHexColor(hex) ? hex : null; } catch { return null; }
}

const tablesFor = (accent: string | null): Tables => ({ light: schemeVars(accent, "light"), dark: schemeVars(accent, "dark") });

// accent: a "#rrggbb" colour, null for the default, or undefined to keep whatever is saved.
export function applyPalette(pref: ThemePref, accent?: string | null) {
  const mode = resolveMode(pref);
  const custom = accent === undefined ? storedAccent() : isHexColor(accent) ? accent : null;
  const tables = tablesFor(custom);
  const root = document.documentElement;
  root.dataset.palette = DEFAULT_PALETTE;
  root.dataset.mode = mode;
  root.dataset.theme = mode;
  for (const [key, value] of Object.entries(tables[mode])) root.style.setProperty(key, value);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", tables[mode]["--bg"]);
  try {
    localStorage.setItem(STORAGE_THEME, pref);
    if (custom) localStorage.setItem(STORAGE_ACCENT, custom); else localStorage.removeItem(STORAGE_ACCENT);
    localStorage.setItem(STORAGE_SCHEME, JSON.stringify(tables));
  } catch { /* private mode: fine */ }
}

// Light <-> dark, saved to this account like Settings > Appearance (the rail's button and the command palette). If the
// save fails the screen goes back, unless a newer switch has happened since.
let themeSwitches = 0;
export function toggleSavedTheme() {
  const previous: Mode = document.documentElement.dataset.mode === "dark" ? "dark" : "light";
  const next: Mode = previous === "dark" ? "light" : "dark";
  const mine = ++themeSwitches;
  applyPalette(next);
  fetch("/api/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme: next }) })
    .then((response) => { if (!response.ok) throw new Error("save failed"); })
    .catch(() => { if (mine === themeSwitches) applyPalette(previous); });
}

// Inline <script> body that paints the scheme before React mounts (no default-colour flash on refresh).
// With server values (signed in) those win; otherwise the last scheme cached in localStorage, else the default.
export function paletteBootScript(server?: { theme: string; accent: string | null }) {
  const S = server ? { t: server.theme, a: isHexColor(server.accent) ? server.accent : null } : null;
  const T = S ? tablesFor(S.a) : null;
  const key = JSON.stringify;
  return `(function(){try{
var S=${key(S)},T=${key(T)},D=${key(tablesFor(null))},t=S&&S.t,ls={};
try{ls={t:localStorage.getItem(${key(STORAGE_THEME)}),s:localStorage.getItem(${key(STORAGE_SCHEME)})}}catch(e){}
if(!T){try{T=JSON.parse(ls.s)}catch(e){}t=ls.t}
if(!T||!T.light||!T.dark)T=D;t=t||"system";
var m=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light";
var v=T[m],r=document.documentElement;r.dataset.palette=${key(DEFAULT_PALETTE)};r.dataset.mode=m;r.dataset.theme=m;
for(var k in v)r.style.setProperty(k,v[k]);
var e=document.querySelector('meta[name="theme-color"]');if(e)e.setAttribute("content",v["--bg"]);
if(S){try{localStorage.setItem(${key(STORAGE_THEME)},t);if(S.a)localStorage.setItem(${key(STORAGE_ACCENT)},S.a);else localStorage.removeItem(${key(STORAGE_ACCENT)});localStorage.setItem(${key(STORAGE_SCHEME)},JSON.stringify(T))}catch(e){}}
}catch(e){}})();`;
}
