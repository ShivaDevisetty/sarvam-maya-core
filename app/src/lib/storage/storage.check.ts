// npm run check:storage — the rules Data & Storage relies on, without a database.
import assert from "node:assert/strict";
import { leavesAnAdmin } from "../admins";
import { backupTargetFor, levelFor } from "../drives";
import { lastDue } from "./schedule";

// There must always be one admin left.
assert.equal(leavesAnAdmin(2, 1), true, "removing one of two admins leaves one");
assert.equal(leavesAnAdmin(1, 1), false, "the last admin can't be removed");
assert.equal(leavesAnAdmin(2, 2), false, "both admins can't be removed at once");

// Backups always go to the other drive.
assert.equal(backupTargetFor("a"), "b");
assert.equal(backupTargetFor("b"), "a");
assert.equal(backupTargetFor("boot", true), "b", "boot data to the 2 TB drive when it's there");
assert.equal(backupTargetFor("boot", false), "a", "...else to Drive A, never the boot disk itself");
assert.equal(backupTargetFor("a", false), "b", "Drive A data only ever goes to B (paused while B is unplugged)");

// Usage badges at 85 % and 95 %.
assert.equal(levelFor(84.9), "ok");
assert.equal(levelFor(85), "warning");
assert.equal(levelFor(95), "critical");

// Schedule: the latest due time, in the dashboard's time zone (America/Chicago is UTC-5 in October).
const TZ = "America/Chicago";
const daily = { backupSchedule: "daily", backupTime: "03:00", backupWeekday: 0 };
assert.equal(lastDue(daily, new Date("2026-10-02T09:00:00Z"), TZ)?.toISOString(), "2026-10-02T08:00:00.000Z", "today 03:00 has passed");
assert.equal(lastDue(daily, new Date("2026-10-02T07:59:00Z"), TZ)?.toISOString(), "2026-10-01T08:00:00.000Z", "before 03:00: yesterday's");
const weekly = { backupSchedule: "weekly", backupTime: "22:30", backupWeekday: 0 }; // Sundays
assert.equal(lastDue(weekly, new Date("2026-10-02T12:00:00Z"), TZ)?.toISOString(), "2026-09-28T03:30:00.000Z", "last Sunday 22:30 Chicago");
assert.equal(lastDue({ ...daily, backupSchedule: "off" }, new Date(), TZ), null, "off: never due");
// Winter time (UTC-6) is handled too.
assert.equal(lastDue(daily, new Date("2026-12-15T12:00:00Z"), TZ)?.toISOString(), "2026-12-15T09:00:00.000Z");

console.log("storage checks passed");
