import assert from "node:assert";
import { dateOf, isReminderHour, isReminderMode, reminderDay, reminderDue, reminderHour } from "./txReminder";

// 14:45 UTC on 19 Nov is 20:15 India time; 19:00 UTC is 00:30 the next day there.
const evening = new Date("2026-11-19T14:45:00Z");
assert.strictEqual(reminderDay(evening), "2026-11-19");
assert.strictEqual(reminderHour(evening), 20);
assert.strictEqual(reminderDay(new Date("2026-11-19T19:00:00Z")), "2026-11-20");
assert.strictEqual(reminderHour(new Date("2026-11-19T11:30:00Z")), 17, "the schedule's first run is 17:00 India time");
assert.strictEqual(reminderHour(new Date("2026-11-19T17:30:00Z")), 23, "and its last 23:00");

const base = { mode: "unopened", hour: 20, lastOpenedOn: null, sentOn: null };
assert.strictEqual(reminderDue(base, evening), true, "due at the chosen hour");
assert.strictEqual(reminderDue({ ...base, hour: 21 }, evening), false, "not before the chosen hour");
assert.strictEqual(reminderDue({ ...base, hour: 17 }, evening), true, "a late run still sends it that evening");
assert.strictEqual(reminderDue({ ...base, sentOn: dateOf("2026-11-19") }, evening), false, "once a day");
assert.strictEqual(reminderDue({ ...base, sentOn: dateOf("2026-11-18") }, evening), true, "yesterday's doesn't count");
assert.strictEqual(reminderDue({ ...base, lastOpenedOn: dateOf("2026-11-19") }, evening), false, "unopened: skipped once opened today");
assert.strictEqual(reminderDue({ ...base, lastOpenedOn: dateOf("2026-11-18") }, evening), true, "unopened: opened yesterday only");
assert.strictEqual(reminderDue({ ...base, mode: "daily", lastOpenedOn: dateOf("2026-11-19") }, evening), true, "daily: sent even if opened");

assert.ok(isReminderMode("daily") && isReminderMode("unopened") && !isReminderMode("weekly"));
assert.ok(isReminderHour(17) && isReminderHour(23) && !isReminderHour(16) && !isReminderHour("20") && !isReminderHour(8));

console.log("txReminder: all checks passed");
