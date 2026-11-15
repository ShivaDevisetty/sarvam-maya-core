// Checks the holiday feed parser and the overlap layout. Run: npm run check:calendar
import assert from "node:assert/strict";
import { layoutDay, parseIcsHolidays } from "./calendar";
import { shownTasks, taskMinutes, taskRange, taskSpan, tasksByDay, tasksOn, type CalendarTask } from "./calendarTasks";

const ics = [
  "BEGIN:VCALENDAR",
  "BEGIN:VEVENT", "DTSTART;VALUE=DATE:20260126", "DESCRIPTION:Public holiday", "SUMMARY:Republic Day", "END:VEVENT",
  "BEGIN:VEVENT", "DTSTART;VALUE=DATE:20260114", "DESCRIPTION:Observance\\nTo hide observances\\, go to Google Calendar Setting", " s > Holidays in India", "SUMMARY:Pongal\\, Makar", " Sankranti", "END:VEVENT",
  "BEGIN:VEVENT", "SUMMARY:No date", "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");
assert.deepEqual(parseIcsHolidays(ics, "IN"), [
  { date: "2026-01-26", name: "Republic Day", country: "IN", kind: "public" },
  { date: "2026-01-14", name: "Pongal, MakarSankranti", country: "IN", kind: "observance" },
]);

// 9-10 and 9:30-11 overlap (2 columns); 10:30-11 reuses column 0; 12-13 stands alone.
const cols = layoutDay([{ item: "a", start: 540, end: 600 }, { item: "b", start: 570, end: 660 }, { item: "c", start: 630, end: 660 }, { item: "d", start: 720, end: 780 }])
  .map((p) => `${p.item}:${p.col}/${p.cols}`);
assert.deepEqual(cols, ["a:0/2", "b:1/2", "c:0/2", "d:0/1"]);
console.log("calendar checks passed");

// The To-Do layer: tasks on a day (timed first, by time), the layer's switches, and the range the API accepts.
const T = (id: string, day: string | null, at: Date | null = null, completed = false): CalendarTask => ({ id, title: id, notes: null, list: "Tasks", dueDate: day && `${day}T00:00:00.000Z`, reminderAt: at && at.toISOString(), completed, important: false });
const tasks = [T("untimed", "2026-11-14"), T("evening", "2026-11-14", new Date(2026, 10, 14, 18, 30)), T("morning", "2026-11-14", new Date(2026, 10, 14, 9, 0)), T("other", "2026-11-15"), T("done", "2026-11-14", null, true), T("nodate", null)];
assert.deepEqual(tasksOn(tasks, "2026-11-14").map((t) => t.id), ["morning", "evening", "untimed", "done"]);
assert.equal(taskMinutes(tasks[1]), 18 * 60 + 30);
assert.equal(taskMinutes(tasks[0]), null);
assert.deepEqual(shownTasks(tasks, { on: false, done: true }), [], "layer off: nothing");
assert.ok(!shownTasks(tasks, { on: true, done: false }).some((t) => t.completed), "finished tasks hidden by default");
assert.equal(shownTasks(tasks, { on: true, done: true }).length, tasks.length);
assert.ok(taskRange("2026-10-26", "2026-12-07"), "a month view's 42 days");
assert.equal(taskRange("2026-11-01", "2027-01-15"), null, "over 62 days");
assert.equal(taskRange("2026-11-02", "2026-11-01"), null, "backwards");
assert.equal(taskRange("2026-11-01", null), null);
assert.equal(taskRange("2026-11-01T00:00", "2026-11-02"), null, "dates only");
assert.deepEqual(tasksByDay(tasks).get("2026-11-14")?.map((t) => t.id), ["morning", "evening", "untimed", "done"]);
assert.deepEqual([...tasksByDay(tasks).keys()].sort(), ["2026-11-14", "2026-11-15"], "undated tasks are on no day");
assert.deepEqual(taskSpan(T("late", "2026-11-14", new Date(2026, 10, 14, 23, 45))), [23 * 60 + 30, 24 * 60], "kept inside the day");
assert.deepEqual(taskSpan(tasks[1]), [18 * 60 + 30, 19 * 60]);
assert.equal(taskSpan(tasks[0]), null);
console.log("calendar tasks: all checks pass");
