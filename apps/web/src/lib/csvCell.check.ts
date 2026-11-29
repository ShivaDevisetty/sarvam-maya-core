// npm run check:csv: CSV cells for every export (lib/csvCell.ts), including formula neutralising.
import assert from "node:assert/strict";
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

console.log("csv: all checks pass");
