// Phone navigation rules (lib/mobileNav.ts). Run with npm run check:mobilenav
import assert from "node:assert/strict";
import { DRAWER_IDS, PRIMARY_IDS, primaryOf, swipeCloses, swipeOpens } from "./mobileNav";

// Exactly five capsule items (four pages and Menu) and eight drawer modules, none in both.
assert.equal(PRIMARY_IDS.length, 4);
assert.deepEqual([...DRAWER_IDS], ["tasks", "calendar", "fitness", "journey", "banking", "trips", "files", "identity"]);
assert.ok(PRIMARY_IDS.every((id) => !(DRAWER_IDS as readonly string[]).includes(id)));

// Primary pages keep the capsule, including their sub-pages; modules, Account and Settings are full screen.
assert.equal(primaryOf("/dashboard"), "/dashboard");
assert.equal(primaryOf("/notes/abc"), "/notes");
assert.equal(primaryOf("/budget"), "/budget");
assert.equal(primaryOf("/vault"), "/vault");
assert.equal(primaryOf("/budgets"), null, "a longer word isn't a sub-page");
for (const path of ["/tasks", "/calendar", "/fitness", "/profile/journey", "/banking", "/trips", "/files", "/identity", "/account", "/settings"]) {
  assert.equal(primaryOf(path), null, path);
}

// Swipes: from the left edge, mostly sideways.
assert.equal(swipeOpens(10, 80, 10), true);
assert.equal(swipeOpens(40, 80, 10), false, "not from the edge");
assert.equal(swipeOpens(10, 40, 0), false, "too short");
assert.equal(swipeOpens(10, 80, 70), false, "a vertical scroll");
assert.equal(swipeCloses(-80, 10), true);
assert.equal(swipeCloses(-80, 90), false);
assert.equal(swipeCloses(60, 0), false);

console.log("mobile navigation: ok");
