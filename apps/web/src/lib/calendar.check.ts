// Checks the holiday feed parser and the overlap layout. Run: npm run check:calendar
import assert from "node:assert/strict";
import { layoutDay, parseIcsHolidays } from "./calendar";
import { shownTasks, taskMinutes, taskRange, taskSpan, tasksByDay, tasksOn, type CalendarTask } from "./calendarTasks";
import { itemDays, itemsByDay, monthsOf, plusMonths, repeats, touches, yearly, type LayerItem } from "./calendarLayers";
import { attentionOf, dayItems, heatOf } from "./calendarDay";
import { buildIcs, dayIn, feedLayers, feedTimeZone, fold, icsText, isFeedToken, nextDay } from "./calendarFeedCore";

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

// Layers from other modules: repeating dates, yearly dates, trip spans.
assert.equal(plusMonths("2026-01-31", 1), "2026-02-28", "the 31st on a short month");
assert.equal(plusMonths("2026-01-31", 2), "2026-03-31", "and back to the 31st");
assert.equal(plusMonths("2026-11-15", 2), "2027-01-15", "over the year end");
assert.deepEqual(repeats("2026-09-15", "monthly", "2026-10-26", "2026-12-07"), ["2026-11-15"], "a monthly bill in a month view");
assert.deepEqual(repeats("2026-12-01", "monthly", "2026-10-26", "2026-12-07"), ["2026-12-01"], "never before its anchor");
assert.deepEqual(repeats("2025-03-10", "yearly", "2026-03-01", "2026-04-01"), ["2026-03-10"]);
assert.deepEqual(repeats("2026-11-02", "weekly", "2026-11-09", "2026-11-23"), ["2026-11-09", "2026-11-16"]);
assert.deepEqual(repeats("2026-08-20", "quarterly", "2026-11-01", "2026-12-01"), ["2026-11-20"]);
assert.deepEqual(repeats("2026-10-05", "fortnightly?", "2026-11-01", "2026-12-01"), ["2026-11-05"], "an unknown cycle is monthly");
assert.deepEqual(yearly("1990-07-04", "2026-06-29", "2026-08-10"), ["2026-07-04"], "the stored year doesn't matter");
assert.deepEqual(yearly("2000-02-29", "2027-02-01", "2027-03-01"), ["2027-02-28"], "29 February in a short year");
assert.deepEqual(yearly("2000-02-29", "2028-02-01", "2028-03-01"), ["2028-02-29"]);
assert.deepEqual(yearly("1985-12-30", "2026-12-28", "2027-01-08"), ["2026-12-30"], "a range over the year end");
assert.ok(touches("2026-10-28", "2026-11-03", "2026-11-01", "2026-12-01"), "a trip that started before the range");
assert.ok(!touches("2026-12-01", "2026-12-03", "2026-11-01", "2026-12-01"), "to is excluded");
const trip: LayerItem = { id: "t", source: "trips", title: "Goa", day: "2026-10-30", endDay: "2026-11-02", href: "/trips?open=t" };
assert.deepEqual(itemDays(trip, "2026-11-01", "2026-12-01"), ["2026-11-01", "2026-11-02"], "only the days in range");
const bill: LayerItem = { id: "b", source: "bills", title: "Rent", day: "2026-11-01", href: "/dashboard?open=b" };
assert.deepEqual(itemsByDay([trip, bill], "2026-11-01", "2026-12-01").get("2026-11-01")?.map((i) => i.id), ["b", "t"], "bills before trips on a day");
assert.deepEqual(monthsOf("2026-10-26", "2026-12-07"), [10, 11, 12], "a month view touches three months");
assert.deepEqual(monthsOf("2026-12-28", "2027-01-04"), [12, 1], "over the year end");
assert.deepEqual(monthsOf("2026-11-14", "2026-11-15"), [11], "one day");
console.log("calendar layers: all checks pass");

// ---- The day's items, shading and what needs attention (ADR 0022) ----
{
  const bill = (day: string, note?: string): LayerItem => ({ id: `b-${day}`, source: "bills", title: "Electricity", day, note, href: "/x" });
  assert.equal(attentionOf({ layer: bill("2026-11-16") }, "2026-11-16", "2026-11-16"), "due", "an unpaid bill today is due");
  assert.equal(attentionOf({ layer: bill("2026-11-16", "Paid") }, "2026-11-16", "2026-11-16"), null, "a paid bill isn't");
  assert.equal(attentionOf({ layer: bill("2026-11-14") }, "2026-11-14", "2026-11-16"), "overdue", "a one-off bill whose day passed unpaid is overdue");
  assert.equal(attentionOf({ layer: bill("2026-11-14", "Monthly") }, "2026-11-14", "2026-11-16"), null, "a monthly bill's earlier month is never called overdue");
  const task = (completed: boolean): CalendarTask => ({ id: "t", title: "Send receipt", notes: null, list: "Work", dueDate: "2026-11-16T00:00:00.000Z", reminderAt: null, completed, important: false });
  assert.equal(attentionOf({ task: task(false) }, "2026-11-16", "2026-11-16"), "due");
  assert.equal(attentionOf({ task: task(false) }, "2026-11-16", "2026-11-17"), "overdue");
  assert.equal(attentionOf({ task: task(true) }, "2026-11-16", "2026-11-16"), null, "a finished task needs nothing");
  assert.equal(attentionOf({ task: task(false) }, "2026-11-16", "2026-11-15"), null, "a task due later needs nothing yet");
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 40].map(heatOf), [0, 1, 2, 2, 3, 3, 4, 4], "shading steps: none, 1, 2-3, 4-5, 6+");
  const items = dayItems("2026-11-16", {
    events: [{ id: "e", title: "Physio", startsAt: new Date(2026, 10, 16, 8).toISOString(), endsAt: null, location: null, notes: null, color: "mint", icon: "x", allDay: false, repeatRule: "none", participants: [], reminderEnabled: false, category: null }],
    holidays: [{ date: "2026-11-16", name: "Some day", country: "IN", kind: "public" }],
    extras: new Map([["2026-11-16", [bill("2026-11-16")]]]),
    tasks: new Map([["2026-11-16", [task(false)]]]),
  }, () => "red", "2026-11-16");
  assert.deepEqual(items.map((i) => i.kind), ["holiday", "event", "layer", "task"], "holidays, events, layers, then tasks");
  assert.equal(items[1].minutes, 480, "an event at 08:00");
  assert.deepEqual(items.map((i) => i.attention), [null, null, "due", "due"]);
}
console.log("calendar day items: all checks pass");

// ---- The private feed (ADR 0022) ----
{
  assert.equal(isFeedToken("a".repeat(32)), true);
  assert.equal(isFeedToken("a".repeat(31)), false, "too short");
  assert.equal(isFeedToken("a".repeat(31) + "/"), false, "not base64url");
  assert.deepEqual(feedLayers(["tasks", "events", "tasks"]), ["events", "tasks"], "known names, in order, each once");
  assert.equal(feedLayers(["holidays"]), null, "unknown names are refused");
  assert.equal(feedLayers("events"), null);
  assert.equal(feedTimeZone("Asia/Kolkata"), "Asia/Kolkata");
  assert.equal(feedTimeZone("Not/AZone"), null);
  assert.equal(feedTimeZone("x".repeat(80)), null);
  assert.equal(nextDay("2026-12-31"), "2027-01-01");
  assert.equal(nextDay("2028-02-28"), "2028-02-29", "a leap year");
  assert.equal(dayIn(new Date("2026-11-15T20:00:00Z"), "Asia/Kolkata"), "2026-11-16", "after midnight in India");
  assert.equal(dayIn(new Date("2026-11-15T20:00:00Z"), "America/Chicago"), "2026-11-15");
  assert.equal(icsText("Rent; deposit, back\\slash\nnext"), "Rent\\; deposit\\, back\\\\slash\\nnext");
  assert.equal(icsText("Lunch\rDTSTART:20300101T000000Z"), "Lunch\\nDTSTART:20300101T000000Z", "a lone carriage return can't start a new property");
  assert.equal(icsText("a\r\nb"), "a\\nb");
  const long = "SUMMARY:" + "é".repeat(60); // 2 bytes each
  const folded = fold(long);
  assert.ok(folded.split("\r\n ").every((part, i) => new TextEncoder().encode(part).length <= (i ? 74 : 75)), "no line over 75 bytes");
  assert.equal(folded.replace(/\r\n /g, ""), long, "unfolding gives the line back");
  const ics = buildIcs([
    { uid: "event-1@sarvix", summary: "Physio, knee", start: { at: new Date("2026-11-16T02:30:00Z") }, end: { at: new Date("2026-11-16T03:15:00Z") }, rrule: "FREQ=WEEKLY", location: "Clinic" },
    { uid: "trip-1@sarvix", summary: "Hyderabad", start: { date: "2026-11-19" }, end: { date: "2026-11-24" } },
  ], new Date("2026-11-16T00:00:00Z"));
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"), "a whole calendar, CRLF lines");
  assert.ok(ics.includes("DTSTART:20261116T023000Z\r\nDTEND:20261116T031500Z"), "timed events in UTC");
  assert.ok(ics.includes("SUMMARY:Physio\\, knee") && ics.includes("RRULE:FREQ=WEEKLY") && ics.includes("LOCATION:Clinic"));
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20261119\r\nDTEND;VALUE=DATE:20261124"), "all-day: the end is the day after the last day");
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 2);
}
console.log("calendar feed: all checks pass");
