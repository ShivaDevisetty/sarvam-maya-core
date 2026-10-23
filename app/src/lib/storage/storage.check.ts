// npm run check:storage — the rules Data & Storage and sign-in rely on, without a database.
import assert from "node:assert/strict";
import { leavesAnAdmin, tooManyAttempts } from "../admins";

// There must always be one admin left.
assert.equal(leavesAnAdmin(2, 1), true, "removing one of two admins leaves one");
assert.equal(leavesAnAdmin(1, 1), false, "the last admin can't be removed");
assert.equal(leavesAnAdmin(2, 2), false, "both admins can't be removed at once");

// Login rate limit: 5 failures per email or 20 per IP address.
assert.equal(tooManyAttempts(4, 19), false, "under both limits");
assert.equal(tooManyAttempts(5, 0), true, "the 6th try for one email is refused");
assert.equal(tooManyAttempts(0, 20), true, "one address trying many emails is refused");

console.log("storage checks passed");
