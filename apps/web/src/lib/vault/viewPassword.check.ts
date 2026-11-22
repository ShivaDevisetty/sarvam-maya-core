// The view password form's rules (lib/vault/viewPassword.ts). Run with npm run check:vault
import assert from "node:assert/strict";
import { VIEW_PASSWORD_MIN, viewPasswordProblems } from "./viewPassword";

const empty = { current: "", next: "", confirm: "" };

// Setting the first one: no current password needed.
assert.equal(viewPasswordProblems(empty, false).ready, false, "nothing typed yet");
assert.equal(viewPasswordProblems({ ...empty, next: "short" }, false).next, `Use at least ${VIEW_PASSWORD_MIN} characters.`);
assert.equal(viewPasswordProblems({ ...empty, next: "long-enough", confirm: "long-enoug" }, false).confirm, "The new view passwords don't match.");
assert.equal(viewPasswordProblems({ ...empty, next: "long-enough", confirm: "long-enough" }, false).ready, true, "first one: new and confirm are enough");

// Changing it: the current one is required and the new one must differ.
assert.equal(viewPasswordProblems({ current: "", next: "long-enough", confirm: "long-enough" }, true).ready, false, "the current one is needed");
assert.equal(viewPasswordProblems({ current: "long-enough", next: "long-enough", confirm: "long-enough" }, true).next, "Choose a different view password.");
assert.equal(viewPasswordProblems({ current: "old-password", next: "new-password", confirm: "new-password" }, true).ready, true);

// Empty fields show no error yet; exactly the minimum length is allowed.
assert.deepEqual(viewPasswordProblems(empty, true), { next: null, confirm: null, ready: false });
assert.equal(viewPasswordProblems({ ...empty, next: "x".repeat(VIEW_PASSWORD_MIN) }, false).next, null);

console.log("view password: ok");
