// Writes the Flutter app's copy of the brand list (apps/mobile/lib/data/brands.g.dart) from src/data/brands.json,
// so both apps suggest the same brands (ADR 0016). With --check it only compares, and fails when the copy is stale
// (check:brandlogos runs it that way).
//   node scripts/brands-dart.mjs            # rewrite the Dart copy
//   node scripts/brands-dart.mjs --check    # fail if it differs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const web = fileURLToPath(new URL("..", import.meta.url));
const source = `${web}src/data/brands.json`;
const target = `${web}../mobile/lib/data/brands.g.dart`;

const brands = JSON.parse(readFileSync(source, "utf8"));
const dart = (s) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\$/g, "\\$")}'`;
const text = [
  "// GENERATED from apps/web/src/data/brands.json by apps/web/scripts/brands-dart.mjs. Don't edit by hand:",
  "// change the JSON and run `node scripts/brands-dart.mjs` in apps/web.",
  "// Each entry: [display name, domain, icon-library slug ('' = the domain's first word), ...other names].",
  "const List<List<String>> kBrands = [",
  ...brands.map((entry) => `  [${entry.map(dart).join(", ")}],`),
  "];",
  "",
].join("\n");

if (process.argv.includes("--check")) {
  let current = "";
  try { current = readFileSync(target, "utf8").replace(/\r\n/g, "\n"); } catch { /* missing counts as stale */ }
  if (current !== text) {
    console.error("brands.g.dart is out of date with src/data/brands.json: run `node scripts/brands-dart.mjs` in apps/web.");
    process.exit(1);
  }
  console.log(`brands.g.dart matches brands.json (${brands.length} brands)`);
} else {
  writeFileSync(target, text);
  console.log(`wrote ${target} (${brands.length} brands)`);
}
