// Colours, radii and shadows come from the scheme tokens (DESIGN.md, CLAUDE.md UI rules), not raw values. About 1,500
// raw values predate this check (fixed severity colours, the Grafana panels, red delete buttons...), so it's a ratchet:
// scripts/token-baseline.json holds each file's count, and the check fails when a file gains raw values or a new file
// has any. src/theme/ is where raw colours belong and isn't counted.
//   npm run check:tokens                 check against the baseline
//   npm run check:tokens -- --write      record today's counts (after removing raw values, or for a reviewed exception)
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, "..", "src");
const BASELINE = path.join(HERE, "token-baseline.json");

// What counts as a raw value: a hex colour, rgb()/hsl(), a Tailwind palette colour (text-gray-500), an arbitrary
// Tailwind colour (bg-[#fff]), and an arbitrary radius or shadow (rounded-[12px], shadow-[0_1px_2px_...]).
const PATTERNS = [
  /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g,
  /\b(?:rgba?|hsla?)\(/g,
  /\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke|decoration|divide|accent|caret|placeholder)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g,
  /\brounded(?:-[a-z]{1,2})?-\[[^\]\s]+\]/g,
  /\bshadow-\[[^\]\s]+\]/g,
];
export const countRaw = (text) => PATTERNS.reduce((n, re) => n + (text.match(re)?.length ?? 0), 0);

// The counting rules, checked on every run.
assert.equal(countRaw("bg-surface text-fg rounded-card shadow-lg var(--accent)"), 0);
assert.equal(countRaw("text-gray-500 bg-[#fafafa] #abc rgba(0,0,0,.4) rounded-[12px] shadow-[0_2px_10px_var(--shadow-color)]"), 6);
assert.equal(countRaw("border-red-500/40 hover:bg-emerald-100 dark:text-sky-300"), 3);
assert.equal(countRaw("#12345678 and #123456 and #fff"), 3);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== "theme") walk(p, out); }
    else if (/\.(tsx?|css)$/.test(name) && !/\.check\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}
const counts = Object.fromEntries(walk(SRC).map((f) => [path.relative(SRC, f).split(path.sep).join("/"), countRaw(readFileSync(f, "utf8"))]).filter(([, n]) => n > 0).sort(([a], [b]) => a.localeCompare(b)));

if (process.argv.includes("--write")) {
  writeFileSync(BASELINE, JSON.stringify(counts, null, 1) + "\n");
  console.log(`tokens: baseline written, ${Object.values(counts).reduce((a, b) => a + b, 0)} raw values in ${Object.keys(counts).length} files`);
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(BASELINE, "utf8"));
const grew = Object.entries(counts).filter(([f, n]) => n > (baseline[f] ?? 0));
const shrank = Object.entries(baseline).filter(([f, n]) => (counts[f] ?? 0) < n);
if (grew.length) {
  console.error("✗ New raw colour, radius or shadow values (use the scheme tokens, DESIGN.md §1–2):");
  for (const [f, n] of grew) console.error(`  src/${f}: ${baseline[f] ?? 0} -> ${n}`);
  console.error("A deliberate exception: say why in the commit and run npm run check:tokens -- --write.");
  process.exit(1);
}
if (shrank.length) console.log(`tokens: ${shrank.length} file(s) have fewer raw values than the baseline; npm run check:tokens -- --write locks that in.`);
console.log(`tokens: no new raw values (${Object.values(counts).reduce((a, b) => a + b, 0)} in the baseline's files)`);
