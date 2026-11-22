// The Vault's monthly export reminder (lib/vault/exportReminder.ts). Run with npm run check:vault
import assert from "node:assert/strict";
import { EXPORT_REMINDER_ACTIONS, exportReminderDue, monthIn } from "./exportReminder";

const at = (iso: string) => new Date(iso);

// The month turns in India time (UTC+5:30): 30 Nov 19:00 UTC is already 1 Dec 00:30 there.
assert.equal(monthIn(at("2026-11-30T18:29:00Z")), "2026-11", "23:59 on 30 Nov in India");
assert.equal(monthIn(at("2026-11-30T18:31:00Z")), "2026-12", "00:01 on 1 Dec in India");
assert.equal(monthIn(at("2026-12-31T20:00:00Z")), "2027-01", "the year turns too");

// Nothing done yet: due.
assert.equal(exportReminderDue(null, at("2026-11-22T10:00:00Z")), true);
// Done this month (any day, any settling action): not due.
assert.equal(exportReminderDue(at("2026-11-01T00:00:00Z"), at("2026-11-29T10:00:00Z")), false);
// Done last month: due again from the 1st, India time.
assert.equal(exportReminderDue(at("2026-10-31T12:00:00Z"), at("2026-11-01T10:00:00Z")), true);
assert.equal(exportReminderDue(at("2026-11-30T12:00:00Z"), at("2026-11-30T18:45:00Z")), true, "a minute into December in India");
// Another zone can be asked for.
assert.equal(exportReminderDue(at("2026-11-30T12:00:00Z"), at("2026-11-30T18:45:00Z"), "America/Chicago"), false, "still November in Chicago");

// What settles the reminder: either export, or "Not this month".
assert.deepEqual([...EXPORT_REMINDER_ACTIONS], ["backup-export", "monthly-export", "export-reminder-snoozed"]);

console.log("vault export reminder: ok");
