// npm run check:rtl (ADR 0029, U14): the web app lays out right to left when Text direction is set (lib/dir.ts), so its
// classes say start and end, not left and right: ms-/me-, ps-/pe-, start-/end-, text-start/end, border-s/e, rounded-s/e.
// Fails on a physical one in apps/web/src, except centring (left-1/2 or right-1/2 with a translate, symmetric anyway)
// and the few places listed below that work in screen pixels on purpose.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");
// Files that place things in screen coordinates (each with why).
const ALLOWED = new Map([
  ["lib/flight.ts", "the flying dot is placed in screen pixels"],
]);
const PHYSICAL = /(?<=[\s"'`{(:])(?:[a-z0-9[\]&>_*:\-/.@=]+:)*-?(?:ml|mr|pl|pr|border-l|border-r|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br|scroll-m[lr]|scroll-p[lr]|left|right)-(?!1\/2\b)[\w./[\]%()+,#-]+(?=[\s"'`}:)]|$)|(?<=[\s"'`{(:])(?:[a-z0-9[\]&>_*:\-/.@=]+:)*(?:text-left|text-right|border-l|border-r|rounded-l|rounded-r)(?=[\s"'`}:)]|$)/g;

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = path.join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : /\.(tsx|ts)$/.test(f) && !f.endsWith(".check.ts") ? [p] : [];
});

const problems = [];
for (const file of walk(SRC)) {
  const rel = path.relative(SRC, file).replace(/\\/g, "/");
  if (ALLOWED.has(rel)) continue;
  readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    if (line.trimStart().startsWith("//")) return;
    if (!/className|clsx\(|cn\(|=\s*["`].*\b(?:px|py|p|m|mx|my|flex|grid|rounded|text|bg|h|w)-/.test(line)) return;
    const code = line.replace(/\{\/\*.*?\*\/\}/g, "").replace(/\/\*.*?\*\//g, "").replace(/\s\/\/ .*$/, ""); // comments say "left to right" freely
    for (const m of code.matchAll(PHYSICAL)) problems.push(`${rel}:${i + 1}  ${m[0]}`);
  });
}
if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n✗ ${problems.length} left/right class(es): use ms-/me-, ps-/pe-, start-/end-, text-start/end, border-s/e or rounded-s/e (right-to-left layout, lib/dir.ts).`);
  process.exit(1);
}
console.log("rtl: every layout class says start or end (right-to-left ready)");
