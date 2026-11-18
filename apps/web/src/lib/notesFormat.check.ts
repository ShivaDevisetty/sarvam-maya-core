// npm run check:notes — note blocks, checklist toggling, previews and card tints.
import assert from "node:assert/strict";
import { blocks, boldParts, NOTE_TINTS, noteTint, preview, toggleCheck, wordCount } from "./notesFormat";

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

// Card tints: one per first tag, always the same, none without a tag.
assert.equal(noteTint([]), null);
assert.equal(noteTint(["travel", "home"]), noteTint(["travel"]));
assert.ok(NOTE_TINTS.includes(noteTint(["money"])!));
assert.ok(new Set(["travel", "home", "reading", "money", "work", "family", "health"].map((t) => noteTint([t]))).size > 1, "tags spread across tints");
console.log("check:notes passed");
