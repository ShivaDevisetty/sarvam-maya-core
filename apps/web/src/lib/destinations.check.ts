// npm run check:destinations: one destination list for every navigation surface (ADR 0029, untangle fix F1).
// The Flutter client's tab and Menu labels match it, every member page is a destination, and nothing in the list widens
// what a member may open (MEMBER_ROUTES in lib/admins.ts stays the authority).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { CASHFLOW_AREAS, DESTINATIONS, MODULES, PRIMARY, destinationOf } from "./destinations";
import { roleCanOpen } from "./admins";

assert.equal(new Set(DESTINATIONS.map((d) => d.id)).size, DESTINATIONS.length, "two destinations share an id");
assert.equal(new Set(DESTINATIONS.map((d) => d.route)).size, DESTINATIONS.length, "two destinations share a route");
assert.equal(PRIMARY.length, 4, "four primary tabs plus Menu");
assert.equal(MODULES.length, 8, "eight modules in the Menu grid");
assert.equal(destinationOf("/profile/journey/x")?.id, "journey");
assert.equal(destinationOf("/settings/users")?.id, "settings");

// A member reaches only their own pages through any surface built from this list.
const memberSees = DESTINATIONS.filter((d) => roleCanOpen("MEMBER", d.route)).map((d) => d.id);
assert.deepEqual(memberSees.sort(), ["account", "budget", "dashboard", "fitness", "journey"].sort());

// Cashflow's five areas cover its eleven tabs once each.
const tabs = CASHFLOW_AREAS.flatMap((a) => a.tabs);
assert.equal(tabs.length, 11);
assert.equal(new Set(tabs).size, 11);

// The Flutter client's labels (apps/mobile/lib/shell/phone_navigation.dart).
const dart = readFileSync(path.resolve(__dirname, "../../../mobile/lib/shell/phone_navigation.dart"), "utf8");
const list = (name: string) => {
  const m = dart.match(new RegExp(`const ${name} = \\[([^\\]]*)\\];`));
  assert.ok(m, `phone_navigation.dart no longer declares ${name} the way this check reads it`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
};
assert.deepEqual(list("kPrimary"), PRIMARY.map((d) => d.label), "the phone app's tabs differ from the web's");
assert.deepEqual(list("kModules"), MODULES.map((d) => d.label), "the phone app's Menu grid differs from the web's");

console.log(`destinations: ${DESTINATIONS.length} places, ${PRIMARY.length} tabs and ${MODULES.length} modules, the same in the Flutter client; members see 5`);
