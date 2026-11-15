// npm run check:taskdates — To-Do planned-date groups and labels.
import assert from "node:assert/strict";
import { addDays, dayLabel, nextUp, nextWeek, timeOnDay, weekDays, whenGroup } from "./taskDates";
import { cleanListName, DEFAULT_LIST, orderLists } from "./taskLists";

const today = "2026-10-03"; // a Saturday
assert.equal(addDays(today, 1), "2026-10-04");
assert.equal(addDays("2026-12-31", 1), "2027-01-01", "year rollover");
assert.equal(addDays("2027-03-27", 1), "2027-03-28", "no DST drift (UTC days)");
assert.equal(nextWeek(today), "2026-10-05", "Saturday -> Monday");
assert.equal(nextWeek("2026-10-05"), "2026-10-12", "Monday -> the Monday after");
assert.equal(nextWeek("2026-10-04"), "2026-10-05", "Sunday -> tomorrow (Monday)");

assert.equal(whenGroup("2026-10-02", today), "overdue");
assert.equal(whenGroup(today, today), "today");
assert.equal(whenGroup("2026-10-04", today), "week", "tomorrow is this week");
assert.equal(whenGroup("2026-10-10", today), "week", "7 days");
assert.equal(whenGroup("2026-10-11", today), "month", "8 days");
assert.equal(whenGroup("2026-11-03", today), "month", "31 days");
assert.equal(whenGroup("2026-11-04", today), "later", "32 days");
assert.equal(whenGroup(null, today), "none");
assert.equal(whenGroup("2026-09-01", today, true), "done", "done wins over overdue");

assert.equal(dayLabel(today, today), "Today");
assert.equal(dayLabel("2026-10-04", today), "Tomorrow");
assert.equal(dayLabel("2026-10-02", today), "Yesterday");
assert.equal(dayLabel("2026-10-07", today), "Wednesday");
assert.equal(dayLabel("2026-10-20", today), "Tue 20 Oct");
assert.equal(dayLabel("2027-01-05", today), "Tue 5 Jan 2027", "another year shows the year");
// Lists (categories): names are cleaned, and "Tasks" always comes first, then saved lists, then names only tasks carry.
assert.equal(cleanListName("  Car   service  "), "Car service");
assert.equal(cleanListName("   "), null);
assert.equal(cleanListName(42), null);
assert.equal(Array.from(cleanListName("🚗".repeat(50))!).length, 40);
assert.deepEqual(orderLists([{ name: "Work", position: 1 }, { name: "Groceries", position: 0 }, { name: "Tasks", position: 5 }], ["Old", "Work", "Bills"]), [DEFAULT_LIST, "Groceries", "Work", "Bills", "Old"]);
assert.deepEqual(orderLists([], []), ["Tasks"]);
// The week strip: the week holding today, from the account's first day.
assert.deepEqual(weekDays(today, 1), ["2026-09-28", "2026-09-29", "2026-09-30", "2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04"], "Monday weeks");
assert.equal(weekDays(today, 0)[0], "2026-09-27", "Sunday weeks");
assert.equal(weekDays(today, 6)[0], "2026-10-03", "Saturday weeks start today on a Saturday");
// A time moves with its task to another day, at the same clock time; no day, no time.
const at = new Date(2026, 9, 3, 18, 30).toISOString();
const moved = new Date(timeOnDay(at, "2026-10-04")!);
assert.deepEqual([moved.getFullYear(), moved.getMonth(), moved.getDate(), moved.getHours(), moved.getMinutes()], [2026, 9, 4, 18, 30]);
assert.equal(timeOnDay(at, null), null);
assert.equal(timeOnDay(null, "2026-10-04"), null);
assert.equal(timeOnDay("not a date", "2026-10-04"), null);
// Next up: the soonest timed task still to come today, else the first due today, else overdue, else the soonest planned.
const T = (id: string, dueDate: string | null, reminderAt: string | null = null, completed = false) => ({ id, dueDate: dueDate && `${dueDate}T00:00:00.000Z`, reminderAt, completed });
const noon = new Date(2026, 9, 3, 12, 0).getTime();
const tasks = [T("a", today), T("b", today, new Date(2026, 9, 3, 18, 30).toISOString()), T("c", today, new Date(2026, 9, 3, 15, 0).toISOString()), T("d", today, new Date(2026, 9, 3, 9, 0).toISOString())];
assert.equal(nextUp(tasks, today, noon)?.id, "c", "15:00 comes before 18:30; 09:00 has passed");
assert.equal(nextUp([T("a", today), T("d", today, new Date(2026, 9, 3, 9, 0).toISOString())], today, noon)?.id, "a", "nothing still to come: the first due today");
assert.equal(nextUp([T("x", "2026-10-01"), T("y", "2026-10-09")], today, noon)?.id, "x", "overdue before planned");
assert.equal(nextUp([T("late1", "2026-10-02"), T("late10", "2026-09-23")], today, noon)?.id, "late10", "the oldest overdue, whatever the order");
assert.equal(nextUp([T("pm", "2026-10-04", new Date(2026, 9, 4, 17, 0).toISOString()), T("am", "2026-10-04", new Date(2026, 9, 4, 9, 0).toISOString())], today, noon)?.id, "am", "same day: the earlier time");
assert.equal(nextUp([T("y", "2026-10-09"), T("z", "2026-10-05")], today, noon)?.id, "z", "the soonest planned");
assert.equal(nextUp([T("n", null), T("done", today, null, true)], today, noon), null, "undated and done tasks are never next up");
console.log("check:taskdates passed");
