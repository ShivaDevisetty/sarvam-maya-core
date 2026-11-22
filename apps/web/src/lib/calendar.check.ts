// Checks the holiday feed parser and the overlap layout. Run: npm run check:calendar
import assert from "node:assert/strict";
import { layoutDay, parseIcsHolidays } from "./calendar";
import { shownTasks, taskMinutes, taskRange, taskSpan, tasksByDay, tasksOn, type CalendarTask } from "./calendarTasks";
import { itemDays, itemsByDay, plusMonths, repeats, touches, type LayerItem } from "./calendarLayers";
import { attentionOf, dayItems, heatOf } from "./calendarDay";
import { buildIcs, dayIn, feedLayers, feedTimeZone, fold, icsText, isFeedToken, nextDay } from "./calendarFeedCore";
import { atMinutes, dragSpan, editableSpan, savedTimes, snap } from "./calendarGesture";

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

// Layers from other modules: repeating dates, trip spans.
assert.equal(plusMonths("2026-01-31", 1), "2026-02-28", "the 31st on a short month");
assert.equal(plusMonths("2026-01-31", 2), "2026-03-31", "and back to the 31st");
assert.equal(plusMonths("2026-11-15", 2), "2027-01-15", "over the year end");
assert.deepEqual(repeats("2026-09-15", "monthly", "2026-10-26", "2026-12-07"), ["2026-11-15"], "a monthly bill in a month view");
assert.deepEqual(repeats("2026-12-01", "monthly", "2026-10-26", "2026-12-07"), ["2026-12-01"], "never before its anchor");
assert.deepEqual(repeats("2025-03-10", "yearly", "2026-03-01", "2026-04-01"), ["2026-03-10"]);
assert.deepEqual(repeats("2026-11-02", "weekly", "2026-11-09", "2026-11-23"), ["2026-11-09", "2026-11-16"]);
assert.deepEqual(repeats("2026-08-20", "quarterly", "2026-11-01", "2026-12-01"), ["2026-11-20"]);
assert.deepEqual(repeats("2026-10-05", "fortnightly?", "2026-11-01", "2026-12-01"), ["2026-11-05"], "an unknown cycle is monthly");
assert.ok(touches("2026-10-28", "2026-11-03", "2026-11-01", "2026-12-01"), "a trip that started before the range");
assert.ok(!touches("2026-12-01", "2026-12-03", "2026-11-01", "2026-12-01"), "to is excluded");
const trip: LayerItem = { id: "t", source: "trips", title: "Goa", day: "2026-10-30", endDay: "2026-11-02", href: "/trips?open=t" };
assert.deepEqual(itemDays(trip, "2026-11-01", "2026-12-01"), ["2026-11-01", "2026-11-02"], "only the days in range");
const bill: LayerItem = { id: "b", source: "bills", title: "Rent", day: "2026-11-01", href: "/dashboard?open=b" };
assert.deepEqual(itemsByDay([trip, bill], "2026-11-01", "2026-12-01").get("2026-11-01")?.map((i) => i.id), ["b", "t"], "bills before trips on a day");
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

// Dragging and resizing on the week and day grids (calendarGesture.ts).
{
  assert.deepEqual([snap(607), snap(608), snap(7)], [600, 615, 0], "snaps to 15 minutes");
  const from = { start: 600, end: 660 };
  assert.deepEqual(dragSpan("move", from, 700, 10), { span: { start: 690, end: 750 }, ok: true }, "a move keeps the length");
  assert.deepEqual(dragSpan("move", from, 5, 30), { span: { start: 0, end: 60 }, ok: true }, "no earlier than midnight");
  assert.equal(dragSpan("move", from, 1420, 0).ok, false, "a move past midnight isn't allowed");
  assert.deepEqual(dragSpan("start", from, 700, 0).span, { start: 645, end: 660 }, "the start stops 15 minutes before the end");
  assert.deepEqual(dragSpan("start", from, 530, 0).span, { start: 525, end: 660 }, "the start edge moves only the start");
  assert.deepEqual(dragSpan("end", from, 560, 0).span, { start: 600, end: 615 }, "the end stops 15 minutes after the start");
  assert.deepEqual(dragSpan("end", from, 1500, 0).span, { start: 600, end: 1440 }, "the end stops at midnight");

  const ev = (startsAt: Date, endsAt: Date | null, extra: { allDay?: boolean; repeatRule?: string } = {}) =>
    ({ startsAt: startsAt.toISOString(), endsAt: endsAt?.toISOString() ?? null, allDay: false, repeatRule: "none", ...extra });
  const d = (h: number, m = 0, day = 23) => new Date(2026, 10, day, h, m);
  assert.deepEqual(editableSpan(ev(d(10), d(11, 30))), { start: 600, end: 690 });
  assert.deepEqual(editableSpan(ev(d(22), d(0, 0, 24))), { start: 1320, end: 1440 }, "ending at midnight is the same day");
  assert.equal(editableSpan(ev(d(22), d(1, 0, 24))), null, "an event into the next day isn't dragged");
  assert.equal(editableSpan(ev(d(10), d(11), { repeatRule: "weekly" })), null, "a repeating event isn't dragged");
  assert.equal(editableSpan(ev(d(0), d(0, 0, 24), { allDay: true })), null, "an all-day event isn't dragged");
  assert.deepEqual(editableSpan(ev(d(9), null)), { start: 540, end: 600 }, "no end shows as an hour");
  assert.equal(editableSpan(ev(d(23, 30), null)), null, "no end, too late to show an hour");
  assert.equal(savedTimes(d(0, 0, 24), { start: 600, end: 660 }, "move", false).endsAt, null, "a moved event without an end keeps none");
  assert.equal(savedTimes(d(0, 0, 24), { start: 600, end: 660 }, "end", false).endsAt, d(11, 0, 24).toISOString(), "a resized one gets one");
  assert.equal(atMinutes(d(15, 45), 1440).getTime(), d(0, 0, 24).getTime(), "1440 minutes is the next midnight");

  // The clocks go back in New York on 1 Nov 2026: a 10:00 event moved from Saturday to Sunday stays at 10:00, 25 hours later.
  const zone = process.env.TZ;
  process.env.TZ = "America/New_York";
  const saturday = new Date(2026, 9, 31, 10), sunday = atMinutes(new Date(2026, 10, 1), 600);
  assert.equal(sunday.getHours(), 10, "the clock time is kept across the change");
  assert.equal((sunday.getTime() - saturday.getTime()) / 3600000, 25, "the day is 25 hours long");
  assert.deepEqual(editableSpan(ev(new Date(2026, 10, 1, 22), new Date(2026, 10, 2, 0))), { start: 1320, end: 1440 }, "midnight after a 25-hour day");
  if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
}
console.log("calendar gestures: all checks pass");
