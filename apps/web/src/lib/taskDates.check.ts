// npm run check:taskdates — To-Do planned-date groups and labels.
import assert from "node:assert/strict";
import { addDays, dayLabel, nextWeek, whenGroup } from "./taskDates";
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
console.log("check:taskdates passed");
