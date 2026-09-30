// Applies a palette to <html>: the nine base CSS variables (everything else is derived in globals.css with
// color-mix), plus data-palette, data-mode and data-theme (older dark-mode CSS keys off data-theme).
// An optional accent colour (Settings > Appearance > Accent colour) replaces the palette's main-area accent.
import { DEFAULT_PALETTE, PALETTES, findPalette, isHexColor, onAccentFor, type Mode, type ThemePref } from "./palettes";

export const STORAGE_PALETTE = "ui.palette";
export const STORAGE_THEME = "ui.themePref";
export const STORAGE_ACCENT = "ui.accent"; // "#rrggbb|#onaccent", or absent for the palette's own accent

export const resolveMode = (pref: ThemePref): Mode =>
  pref === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : pref;

function storedAccent() {
  try { const hex = localStorage.getItem(STORAGE_ACCENT)?.split("|")[0]; return isHexColor(hex) ? hex : null; } catch { return null; }
}

// accent: a "#rrggbb" override, null for the palette's own accent, or undefined to keep whatever is saved.
export function applyPalette(paletteId: string, pref: ThemePref, accent?: string | null) {
  const p = findPalette(paletteId);
  const mode = resolveMode(pref);
  const { main, sidebar } = p[mode];
  const custom = accent === undefined ? storedAccent() : isHexColor(accent) ? accent : null;
  const root = document.documentElement;
  root.dataset.palette = p.id;
  root.dataset.mode = mode;
  root.dataset.theme = mode;
  const vars: [string, string][] = [
    ["--bg", main.bg], ["--text", main.text], ["--accent", custom ?? main.accent], ["--on-accent", custom ? onAccentFor(custom) : main.onAccent], ["--accent-2", main.accent2],
    ["--sb-bg", sidebar.bg], ["--sb-text", sidebar.text], ["--sb-active-bg", sidebar.activeBg], ["--sb-active-text", sidebar.activeText],
  ];
  for (const [key, value] of vars) root.style.setProperty(key, value);
  // A palette's own card edge tint (light mode); otherwise the default hairline from globals.css.
  if (mode === "light" && p.edge) root.style.setProperty("--neu-edge", p.edge); else root.style.removeProperty("--neu-edge");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", sidebar.bg);
  try {
    localStorage.setItem(STORAGE_PALETTE, p.id);
    localStorage.setItem(STORAGE_THEME, pref);
    if (custom) localStorage.setItem(STORAGE_ACCENT, `${custom}|${onAccentFor(custom)}`); else localStorage.removeItem(STORAGE_ACCENT);
  } catch { /* private mode: fine */ }
}

// Inline <script> body that paints the palette before React mounts (no default-colour flash on refresh).
// With server values (signed in) those win; otherwise the last choice cached in localStorage is used.
export function paletteBootScript(server?: { palette: string; theme: string; accent: string | null }) {
  const table = Object.fromEntries(PALETTES.map((p) => [p.id, { light: p.light, dark: p.dark, edge: p.edge }]));
  const S = server ? { ...server, accent: isHexColor(server.accent) ? `${server.accent}|${onAccentFor(server.accent)}` : null } : null;
  return `(function(){try{
var T=${JSON.stringify(table)},D=${JSON.stringify(DEFAULT_PALETTE)},S=${JSON.stringify(S)},ls={};
try{ls={p:localStorage.getItem(${JSON.stringify(STORAGE_PALETTE)}),t:localStorage.getItem(${JSON.stringify(STORAGE_THEME)}),a:localStorage.getItem(${JSON.stringify(STORAGE_ACCENT)})}}catch(e){}
var id=(S&&S.palette)||ls.p||D;if(!T[id])id=D;var pref=(S&&S.theme)||ls.t||"system";var ac=S?S.accent:ls.a;ac=ac&&/^#[0-9a-fA-F]{6}\\|#[0-9a-fA-F]{6}$/.test(ac)?ac.split("|"):null;
var mode=pref==="dark"||(pref==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light";
var z=T[id][mode],r=document.documentElement,st=r.style;
r.dataset.palette=id;r.dataset.mode=mode;r.dataset.theme=mode;
st.setProperty("--bg",z.main.bg);st.setProperty("--text",z.main.text);st.setProperty("--accent",ac?ac[0]:z.main.accent);st.setProperty("--on-accent",ac?ac[1]:z.main.onAccent);st.setProperty("--accent-2",z.main.accent2);
st.setProperty("--sb-bg",z.sidebar.bg);st.setProperty("--sb-text",z.sidebar.text);st.setProperty("--sb-active-bg",z.sidebar.activeBg);st.setProperty("--sb-active-text",z.sidebar.activeText);
if(mode==="light"&&T[id].edge)st.setProperty("--neu-edge",T[id].edge);else st.removeProperty("--neu-edge");
var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",z.sidebar.bg);
if(S){try{localStorage.setItem(${JSON.stringify(STORAGE_PALETTE)},id);localStorage.setItem(${JSON.stringify(STORAGE_THEME)},pref);if(S.accent)localStorage.setItem(${JSON.stringify(STORAGE_ACCENT)},S.accent);else localStorage.removeItem(${JSON.stringify(STORAGE_ACCENT)})}catch(e){}}
}catch(e){}})();`;
}
