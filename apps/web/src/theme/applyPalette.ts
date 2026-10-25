// Applies the colour scheme to <html>: Cashew's colours for the accent, colour style and light/dark (palettes.ts), plus
// data-palette (the colour style), data-mode and data-theme (older dark-mode CSS keys off data-theme).
import { DEFAULT_PALETTE, isHexColor, schemeVars, toPalette, type Mode, type ThemePref } from "./palettes";

export const STORAGE_PALETTE = "ui.palette";
export const STORAGE_THEME = "ui.themePref";
export const STORAGE_ACCENT = "ui.accent"; // "#rrggbb", or absent for Cashew's default accent
const STORAGE_SCHEME = "ui.scheme"; // both modes' variables, for the no-flash script on pages without a session

type Tables = Record<Mode, Record<string, string>>;

export const resolveMode = (pref: ThemePref): Mode =>
  pref === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : pref;

function storedAccent() {
  try { const hex = localStorage.getItem(STORAGE_ACCENT)?.split("|")[0]; return isHexColor(hex) ? hex : null; } catch { return null; }
}

const tablesFor = (accent: string | null, palette: string): Tables => ({ light: schemeVars(accent, palette, "light"), dark: schemeVars(accent, palette, "dark") });

// accent: a "#rrggbb" colour, null for Cashew's default, or undefined to keep whatever is saved.
export function applyPalette(paletteId: string, pref: ThemePref, accent?: string | null) {
  const palette = toPalette(paletteId);
  const mode = resolveMode(pref);
  const custom = accent === undefined ? storedAccent() : isHexColor(accent) ? accent : null;
  const tables = tablesFor(custom, palette);
  const root = document.documentElement;
  root.dataset.palette = palette;
  root.dataset.mode = mode;
  root.dataset.theme = mode;
  for (const [key, value] of Object.entries(tables[mode])) root.style.setProperty(key, value);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", tables[mode]["--bg"]);
  try {
    localStorage.setItem(STORAGE_PALETTE, palette);
    localStorage.setItem(STORAGE_THEME, pref);
    if (custom) localStorage.setItem(STORAGE_ACCENT, custom); else localStorage.removeItem(STORAGE_ACCENT);
    localStorage.setItem(STORAGE_SCHEME, JSON.stringify(tables));
  } catch { /* private mode: fine */ }
}

// Inline <script> body that paints the scheme before React mounts (no default-colour flash on refresh).
// With server values (signed in) those win; otherwise the last scheme cached in localStorage, else Cashew's default.
export function paletteBootScript(server?: { palette: string; theme: string; accent: string | null }) {
  const S = server ? { p: toPalette(server.palette), t: server.theme, a: isHexColor(server.accent) ? server.accent : null } : null;
  const T = S ? tablesFor(S.a, S.p) : null;
  const key = JSON.stringify;
  return `(function(){try{
var S=${key(S)},T=${key(T)},D=${key(tablesFor(null, DEFAULT_PALETTE))},p=S&&S.p,t=S&&S.t,ls={};
try{ls={p:localStorage.getItem(${key(STORAGE_PALETTE)}),t:localStorage.getItem(${key(STORAGE_THEME)}),s:localStorage.getItem(${key(STORAGE_SCHEME)})}}catch(e){}
if(!T){try{T=JSON.parse(ls.s)}catch(e){}p=ls.p;t=ls.t}
if(!T||!T.light||!T.dark)T=D;t=t||"system";
var m=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light";
var v=T[m],r=document.documentElement;r.dataset.palette=p||${key(DEFAULT_PALETTE)};r.dataset.mode=m;r.dataset.theme=m;
for(var k in v)r.style.setProperty(k,v[k]);
var e=document.querySelector('meta[name="theme-color"]');if(e)e.setAttribute("content",v["--bg"]);
if(S){try{localStorage.setItem(${key(STORAGE_PALETTE)},p);localStorage.setItem(${key(STORAGE_THEME)},t);if(S.a)localStorage.setItem(${key(STORAGE_ACCENT)},S.a);else localStorage.removeItem(${key(STORAGE_ACCENT)});localStorage.setItem(${key(STORAGE_SCHEME)},JSON.stringify(T))}catch(e){}}
}catch(e){}})();`;
}
