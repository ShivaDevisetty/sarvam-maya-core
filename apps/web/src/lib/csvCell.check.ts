// npm run check:csv: CSV cells for every export (lib/csvCell.ts), including formula neutralising.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { csvCell } from "./csvCell";

// Formula-looking text is neutralised, whatever the formula.
assert.equal(csvCell("=HYPERLINK(\"http://x\",\"y\")"), "\"'=HYPERLINK(\"\"http://x\"\",\"\"y\"\")\"");
assert.equal(csvCell("=1+1"), "'=1+1");
assert.equal(csvCell("+44 20 7946 0000"), "'+44 20 7946 0000");
assert.equal(csvCell("-refund"), "'-refund");
assert.equal(csvCell("@SUM(A1)"), "'@SUM(A1)");
assert.equal(csvCell("\tcmd"), "'\tcmd");

// Numbers, dates and ordinary text are unchanged.
assert.equal(csvCell(-12.5), "-12.5");
assert.equal(csvCell(0), "0");
assert.equal(csvCell(new Date("2026-11-28T10:00:00Z")), "2026-11-28");
assert.equal(csvCell("Coffee"), "Coffee");
assert.equal(csvCell(null), "");
assert.equal(csvCell(undefined), "");

// Quoting: commas, quotes and line breaks.
assert.equal(csvCell("a,b"), "\"a,b\"");
assert.equal(csvCell("say \"hi\""), "\"say \"\"hi\"\"\"");
assert.equal(csvCell("two\nlines"), "\"two\nlines\"");

// A total written as an object stays a number (lib/storage/exportImport.ts): a minus sign there is not a formula.
assert.equal(csvCell({ toString: () => "-12.50" }), "-12.50");

// No CSV is written without csvCell: an exporter with a cell escaper of its own is how the zip export was missed.
const roots = [join(__dirname, "..")];
for (const root of roots) for (const entry of readdirSync(root, { recursive: true }) as string[]) {
  if (!/\.tsx?$/.test(entry) || /csvCell/.test(entry)) continue;
  const code = readFileSync(join(root, entry), "utf8");
  assert.ok(!/\.replace\(\/"\/g, ['"]""['"]\)/.test(code), `${entry} escapes CSV cells itself: use lib/csvCell.ts`);
}
console.log("csv: all checks pass");
