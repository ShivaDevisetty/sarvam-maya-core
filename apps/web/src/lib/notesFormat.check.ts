// npm run check:notes — note blocks, checklist toggling, previews and list groups.
import assert from "node:assert/strict";
import { blocks, boldParts, groupOf, preview, toggleCheck, wordCount } from "./notesFormat";

const note = "# Trip\n[x] Shibuya Sky\n[ ] Nikko **book ahead**\n- Atomic Habits\nplain line";
assert.deepEqual(blocks(note).map((b) => [b.kind, b.checked ?? null, b.text]), [
  ["heading", null, "Trip"], ["check", true, "Shibuya Sky"], ["check", false, "Nikko **book ahead**"], ["bullet", null, "Atomic Habits"], ["text", null, "plain line"],
]);
assert.deepEqual(boldParts("Nikko **book ahead** now"), ["Nikko ", "book ahead", " now"]);
assert.equal(toggleCheck(note, 2).split("\n")[2], "[x] Nikko **book ahead**");
assert.equal(toggleCheck(note, 1).split("\n")[1], "[ ] Shibuya Sky");
assert.equal(toggleCheck(note, 4), note, "a plain line is left alone");
assert.equal(toggleCheck(note, 99), note, "missing line is left alone");
assert.equal(preview(note), "Trip · Shibuya Sky · Nikko book ahead · Atomic Habits · plain line");
assert.equal(wordCount(note), 10);
assert.equal(wordCount(""), 0);

const today = "2026-10-02";
const at = (d: string, pinned = false) => ({ pinned, updatedAt: `${d}T09:00:00.000Z` });
assert.equal(groupOf(at("2026-10-02"), today), "Today");
assert.equal(groupOf(at("2026-10-01"), today), "Previous 7 Days");
assert.equal(groupOf(at("2026-09-25"), today), "Previous 7 Days");
assert.equal(groupOf(at("2026-09-24"), today), "Previous 30 Days");
assert.equal(groupOf(at("2026-08-15"), today), "August 2026");
assert.equal(groupOf(at("2026-08-15", true), today), "Pinned");
console.log("check:notes passed");
