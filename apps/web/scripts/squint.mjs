// The squint test (ADR 0029, P08): blurs screenshots so only the hierarchy is left, the way squinting at a screen does.
// node scripts/squint.mjs <folder of PNGs, e.g. the "screens" artifact of a Web stages run> [blur, default 10]
// Writes <folder>-squint/<same name>.png. The headline, the main button and the main number should still stand out;
// if everything blends together the screen fails (docs/pearl-aurora/validation.md). Reads and writes local files only.
import { mkdirSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const [, , dir, blur = "10"] = process.argv;
if (!dir) { console.error("usage: node scripts/squint.mjs <folder of PNGs> [blur]"); process.exit(1); }
let sharp;
try { sharp = (await import("sharp")).default; } catch { console.error("sharp isn't installed here (it comes with next): run npm ci first"); process.exit(1); }

const out = `${dir.replace(/[\\/]$/, "")}-squint`;
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(path.join(d, f)).isDirectory() ? walk(path.join(d, f)) : [path.join(d, f)]));
let n = 0;
for (const file of walk(dir).filter((f) => f.endsWith(".png"))) {
  const target = path.join(out, path.relative(dir, file));
  mkdirSync(path.dirname(target), { recursive: true });
  await sharp(file).blur(Number(blur)).toFile(target);
  n++;
}
console.log(`squint: ${n} picture(s) blurred into ${out}`);
