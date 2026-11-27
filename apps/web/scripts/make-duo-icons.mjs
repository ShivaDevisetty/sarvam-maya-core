#!/usr/bin/env node
// The Two-colour icon pack (Settings › Appearance › Icons, the default since 2026-11-17): Lucide's line icons
// (ISC, already a dependency) with each icon's main outline in the text colour and its other strokes in the accent.
// The outline is the icon's longest stroke; the rest is the accent, drawn in on tap or hover (globals.css, .duo).
// Writes src/components/icons/duoIcons.ts for the web and ../mobile/lib/theme/duo_icons.dart for the Flutter app's
// navigation. Run after adding an icon:  node scripts/make-duo-icons.mjs   (in apps/web)
// CI runs it with --check (npm run check:duo): it fails when a committed file is out of date.
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const check = process.argv.includes("--check");

// Every Lucide name the app draws: the registry's imports and lucide.tsx's exports (Lucide names, rounded art today).
const registry = read("src/components/icons/iconRegistry.ts");
const imported = (registry.match(/import \{([\s\S]*?)\} from "lucide-react";/) ?? [, ""])[1].split(",").map((s) => s.trim()).filter((s) => s && !s.startsWith("type "));
const wrapped = [...read("src/components/icons/lucide.tsx").matchAll(/export const (\w+) = make\(/g)].map((m) => m[1]);
// The Flutter app's navigation (lib/shell/app_shell.dart): its own names for the same Lucide icons.
const FLUTTER = { home: "House", todo: "ListChecks", journey: "Compass", cashflow: "Wallet", wealth: "Landmark", appearance: "Palette", signout: "LogOut", files: "FolderOpen", ids: "ShieldCheck", more: "MoreHorizontal", notes: "FileText", vault: "Lock", calendar: "CalendarDays", fitness: "Dumbbell", travel: "Plane", profile: "CircleUser", security: "ShieldCheck", notification: "Bell", settings: "Settings", help: "HelpCircle", info: "Info", backup: "Upload" };
const wanted = [...new Set([...imported, ...wrapped, ...Object.values(FLUTTER)])].sort();

// Lucide's index: export alias -> icon file.
const index = read("node_modules/lucide-react/dist/esm/lucide-react.js");
const fileOf = {};
for (const m of index.matchAll(/export \{([^}]*)\} from '\.\/icons\/([\w-]+)\.js';/g)) for (const part of m[1].split(",")) { const a = part.trim().match(/as (\w+)$/); if (a) fileOf[a[1]] = m[2]; }

// One icon's elements: [[tag, attrs], ...] from its file (a plain literal; Lucide's own package, read once).
function nodes(file) {
  const src = read(`node_modules/lucide-react/dist/esm/icons/${file}.js`);
  const m = src.match(/createLucideIcon\("(\w+)", (\[[\s\S]*\])\);/);
  if (!m) throw new Error(`can't read ${file}`);
  return { canonical: m[1], els: Function(`"use strict"; return (${m[2]});`)() };
}
// How much line an element draws: the outline is the longest. Paths are walked command by command (absolute and
// relative), curves measured by their control polygon and arcs by their chord, close enough to rank an icon's strokes.
function pathLength(d) {
  let len = 0, x = 0, y = 0, sx = 0, sy = 0;
  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  for (const seg of d.match(/[a-zA-Z][^a-zA-Z]*/g) ?? []) {
    const cmd = seg[0], rel = cmd === cmd.toLowerCase(), n = (seg.slice(1).match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []).map(Number);
    const C = cmd.toUpperCase();
    const step = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7, Z: 0 }[C];
    if (C === "Z") { len += dist(x, y, sx, sy); x = sx; y = sy; continue; }
    for (let i = 0; i + step <= n.length; i += step) {
      const p = n.slice(i, i + step), ox = rel ? x : 0, oy = rel ? y : 0;
      let nx = x, ny = y, poly = 0;
      if (C === "H") nx = p[0] + (rel ? x : 0);
      else if (C === "V") ny = p[0] + (rel ? y : 0);
      else if (C === "A") { nx = p[5] + ox; ny = p[6] + oy; poly = dist(x, y, nx, ny) * 1.3; }
      else { nx = p[step - 2] + ox; ny = p[step - 1] + oy; let px = x, py = y; for (let k = 0; k < step; k += 2) { const qx = p[k] + ox, qy = p[k + 1] + oy; poly += dist(px, py, qx, qy); px = qx; py = qy; } }
      if (C === "M" && i === 0) { sx = nx; sy = ny; }
      else len += C === "A" || C === "C" || C === "S" || C === "Q" ? poly : dist(x, y, nx, ny);
      x = nx; y = ny;
    }
  }
  return len;
}
function weight([tag, a]) {
  if (tag === "path") return pathLength(a.d);
  if (tag === "circle") return 2 * Math.PI * Number(a.r);
  if (tag === "ellipse") return Math.PI * (Number(a.rx) + Number(a.ry));
  if (tag === "rect") return 2 * (Number(a.width) + Number(a.height));
  if (tag === "line") return Math.hypot(a.x2 - a.x1, a.y2 - a.y1);
  if (tag === "polyline" || tag === "polygon") { const v = (a.points.match(/-?\d*\.?\d+/g) ?? []).map(Number); let l = 0; for (let i = 2; i + 1 < v.length; i += 2) l += Math.hypot(v[i] - v[i - 2], v[i + 1] - v[i - 1]); return l; }
  return 0;
}
const attrs = (a) => Object.entries(a).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${String(v).replace(/"/g, "&quot;")}"`).join(" ");
// Icons whose strokes are all about the same length, where the rule below can't tell outline from detail: the
// accent strokes by index (ListChecks: the two ticks are the accent, the three lines the outline).
const ACCENT = { ListChecks: [0, 1] };
// [outline markup, accent markup]: every stroke within 85% of the longest is outline (so mirrored icons split alike),
// the shorter ones are the accent. An icon with a single stroke, or with no shorter one, has no accent.
function split(els, name) {
  const lengths = els.map(weight), longest = Math.max(...lengths);
  const accent = (i) => (ACCENT[name] ? ACCENT[name].includes(i) : lengths[i] < longest * 0.85);
  return [
    els.filter((_, i) => !accent(i)).map(([t, a]) => `<${t} ${attrs(a)}/>`).join(""),
    els.filter((_, i) => accent(i)).map(([t, a]) => `<${t} class="duo-a" pathLength="1" ${attrs(a)}/>`).join(""),
  ];
}

const DUO = {};
for (const name of wanted) {
  const file = fileOf[name];
  if (!file) throw new Error(`lucide-react has no icon called ${name}`);
  const { canonical, els } = nodes(file);
  DUO[name] = DUO[canonical] = split(els, canonical);
}
const keys = Object.keys(DUO).sort();
const ts = `// Generated by scripts/make-duo-icons.mjs from lucide-react ${JSON.parse(read("node_modules/lucide-react/package.json")).version} (ISC): don't edit by hand.
// The Two-colour icon pack: [outline, accent] SVG markup per Lucide name (its alias names too). Static, never user input.
export const DUO_ICONS: Record<string, readonly [string, string]> = {
${keys.map((k) => `  ${k}: [${JSON.stringify(DUO[k][0])}, ${JSON.stringify(DUO[k][1])}],`).join("\n")}
};
`;
const dart = `// Generated by scripts/make-duo-icons.mjs (apps/web) from lucide-react (ISC): don't edit by hand.
// The Two-colour icons of the app's navigation: [outline, accent] SVG markup, the same drawings as the web's pack.
const Map<String, (String, String)> duoIcons = {
${Object.entries(FLUTTER).map(([k, n]) => `  '${k}': (${dartStr(DUO[n][0])}, ${dartStr(DUO[n][1])}),`).join("\n")}
};
`;
function dartStr(s) { return `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\$/g, "\\$")}'`; }

const outputs = [["src/components/icons/duoIcons.ts", ts], ["../mobile/lib/theme/duo_icons.dart", dart]];
let stale = 0;
for (const [path, text] of outputs) {
  let now = null; try { now = read(path); } catch { /* new */ }
  if (check) { if (now?.replace(/\r\n/g, "\n") !== text) { console.error(`✗ ${path} is out of date: run node scripts/make-duo-icons.mjs`); stale++; } }
  else writeFileSync(new URL(path, root), text);
}
if (check && stale) process.exit(1);
console.log(check ? `duo icons: ${keys.length} up to date` : `duo icons: wrote ${keys.length} icons`);
