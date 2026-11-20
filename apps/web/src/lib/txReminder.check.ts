import assert from "node:assert";
import { dateOf, idExpiryText, idExpiryWindow, isReminderHour, isReminderMode, reminderDay, reminderDue, reminderHour, taskReminderWindow } from "./txReminder";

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

// My IDs' expiry window: from today (India time) to a week ahead, inclusive.
{
  const lateEvening = new Date("2026-11-20T20:00:00Z"); // 01:30 on the 21st in India
  const { from, to } = idExpiryWindow(lateEvening);
  assert.equal(from.toISOString(), "2026-11-21T00:00:00.000Z", "India's day, not UTC's");
  assert.equal(to.toISOString(), "2026-11-29T00:00:00.000Z", "a week ahead, inclusive");
  const noon = new Date("2026-11-20T06:30:00Z"); // 12:00 in India
  assert.equal(idExpiryText("Passport", dateOf("2026-11-20"), noon).title, "Passport expires today");
  assert.equal(idExpiryText("Passport", dateOf("2026-11-21"), noon).title, "Passport expires tomorrow");
  assert.equal(idExpiryText("PAN Card", dateOf("2026-11-27"), noon).title, "PAN Card expires in 7 days");
  assert.ok(!idExpiryText("Passport", dateOf("2026-11-27"), noon).body.match(/\d/), "no number on a lock screen");
}
// To-Do's reminder window: the last two hours.
{
  const now = new Date("2026-11-20T13:30:00Z");
  const { from, to } = taskReminderWindow(now);
  assert.equal(to, now);
  assert.equal(from.toISOString(), "2026-11-20T11:30:00.000Z");
}

console.log("txReminder: all checks passed");
