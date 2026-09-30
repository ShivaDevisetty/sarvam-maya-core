// CI guard for the colour palettes (Settings > Appearance): fails if a purple/indigo/violet colour literal
// (hex, rgb/rgba, or a Tailwind purple/violet/indigo/fuchsia class) appears in the app. UI colours come from the
// palette tokens in globals.css; categories use fixed non-purple hues. Run: npm run check:colors [-- -v]
const fs = require("fs"), path = require("path");
const root = process.argv[2] && !process.argv[2].startsWith("-") ? process.argv[2] : "src";
const verbose = process.argv.includes("-v");
// Mood-world art keeps its own colours (spec 7); palettes live in theme/. Paths are normalised to "/".
const skip = /components\/mood\/(worlds|threeKit|paint2d)|(^|\/)theme\//;
function walk(d, o = []) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p, o); else if (/\.(tsx?|css)$/.test(f) && !skip.test(path.relative(root, p).split(path.sep).join("/"))) o.push(p); } return o; }
function hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2; let h = 0, s = 0; if (M !== m) { const d = M - m; s = l > .5 ? d / (2 - M - m) : d / (M + m); h = M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
const purple = (r, g, b) => { const [h, s, l] = hsl(r, g, b); return h >= 230 && h <= 325 && s >= 0.18 && l < 0.97 && l > 0.04; };
let total = 0;
for (const f of walk(root)) {
  const lines = fs.readFileSync(f, "utf8").split("\n"); const hits = [];
  lines.forEach((t, i) => {
    for (const m of t.matchAll(/#([0-9a-fA-F]{6})\b/g)) { const v = parseInt(m[1], 16); if (purple(v >> 16, (v >> 8) & 255, v & 255)) hits.push([i + 1, m[0]]); }
    for (const m of t.matchAll(/rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/g)) if (purple(+m[1], +m[2], +m[3])) hits.push([i + 1, m[0]]);
    for (const m of t.matchAll(/\b(purple|violet|indigo|fuchsia)-\d{2,3}\b/g)) hits.push([i + 1, m[0]]);
  });
  if (hits.length) { total += hits.length; console.log(`${hits.length}\t${path.relative(root, f)}`); if (verbose) for (const [l, v] of hits) console.log(`\t\t${l}: ${v}`); }
}
console.log("total", total);
process.exitCode = total ? 1 : 0;
