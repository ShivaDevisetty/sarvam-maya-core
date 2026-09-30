// Applies a palette to <html>: the nine base CSS variables (everything else is derived in globals.css with
// color-mix), plus data-palette, data-mode and data-theme (older dark-mode CSS keys off data-theme).
import { DEFAULT_PALETTE, PALETTES, findPalette, type Mode, type ThemePref } from "./palettes";

export const STORAGE_PALETTE = "ui.palette";
export const STORAGE_THEME = "ui.themePref";

export const resolveMode = (pref: ThemePref): Mode =>
  pref === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : pref;

export function applyPalette(paletteId: string, pref: ThemePref) {
  const p = findPalette(paletteId);
  const mode = resolveMode(pref);
  const { main, sidebar } = p[mode];
  const root = document.documentElement;
  root.dataset.palette = p.id;
  root.dataset.mode = mode;
  root.dataset.theme = mode;
  const vars: [string, string][] = [
    ["--bg", main.bg], ["--text", main.text], ["--accent", main.accent], ["--on-accent", main.onAccent], ["--accent-2", main.accent2],
    ["--sb-bg", sidebar.bg], ["--sb-text", sidebar.text], ["--sb-active-bg", sidebar.activeBg], ["--sb-active-text", sidebar.activeText],
  ];
  for (const [key, value] of vars) root.style.setProperty(key, value);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", sidebar.bg);
  try { localStorage.setItem(STORAGE_PALETTE, p.id); localStorage.setItem(STORAGE_THEME, pref); } catch { /* private mode: fine */ }
}

// Inline <script> body that paints the palette before React mounts (no purple/default flash on refresh).
// With server values (signed in) those win; otherwise the last choice cached in localStorage is used.
export function paletteBootScript(server?: { palette: string; theme: string }) {
  const table = Object.fromEntries(PALETTES.map((p) => [p.id, { light: p.light, dark: p.dark }]));
  return `(function(){try{
var T=${JSON.stringify(table)},D=${JSON.stringify(DEFAULT_PALETTE)},S=${JSON.stringify(server ?? null)},ls={};
try{ls={p:localStorage.getItem(${JSON.stringify(STORAGE_PALETTE)}),t:localStorage.getItem(${JSON.stringify(STORAGE_THEME)})}}catch(e){}
var id=(S&&S.palette)||ls.p||D;if(!T[id])id=D;var pref=(S&&S.theme)||ls.t||"system";
var mode=pref==="dark"||(pref==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light";
var z=T[id][mode],r=document.documentElement,st=r.style;
r.dataset.palette=id;r.dataset.mode=mode;r.dataset.theme=mode;
st.setProperty("--bg",z.main.bg);st.setProperty("--text",z.main.text);st.setProperty("--accent",z.main.accent);st.setProperty("--on-accent",z.main.onAccent);st.setProperty("--accent-2",z.main.accent2);
st.setProperty("--sb-bg",z.sidebar.bg);st.setProperty("--sb-text",z.sidebar.text);st.setProperty("--sb-active-bg",z.sidebar.activeBg);st.setProperty("--sb-active-text",z.sidebar.activeText);
var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",z.sidebar.bg);
if(S){try{localStorage.setItem(${JSON.stringify(STORAGE_PALETTE)},id);localStorage.setItem(${JSON.stringify(STORAGE_THEME)},pref)}catch(e){}}
}catch(e){}})();`;
}
