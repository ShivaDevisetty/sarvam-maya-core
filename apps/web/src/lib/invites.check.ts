import assert from "assert";
import { capacityLevel, hasInviteSlot, inviteFromText, MAX_USERS, validateInviteTokenState } from "./invitesCore";

console.log("Checking invite token validation logic...");

// Capacity: a pending invite holds a place, and the pill changes at 13 and 15.
assert.strictEqual(MAX_USERS, 15);
assert.strictEqual(hasInviteSlot(14, 0), true, "the last place is free");
assert.strictEqual(hasInviteSlot(14, 1), false, "a pending invite holds the last place");
assert.strictEqual(hasInviteSlot(15, 0), false, "no invites when full");
assert.strictEqual(capacityLevel(1), "ok");
assert.strictEqual(capacityLevel(12), "ok");
assert.strictEqual(capacityLevel(13), "warning");
assert.strictEqual(capacityLevel(14), "warning");
assert.strictEqual(capacityLevel(15), "full");

// 1. Valid future token
const future = new Date(Date.now() + 3600 * 1000);
const valid = validateInviteTokenState({
  token: "test-token-123",
  expiresAt: future,
  usedAt: null,
  role: "MEMBER",
});
assert.strictEqual(valid.valid, true);

// 2. Already used token
const used = validateInviteTokenState({
  token: "test-token-456",
  expiresAt: future,
  usedAt: new Date(),
  role: "MEMBER",
});
assert.strictEqual(used.valid, false);
assert.strictEqual(used.error, "This 1-time invite token has already been claimed.");

// 3. Expired token
const past = new Date(Date.now() - 3600 * 1000);
const expired = validateInviteTokenState({
  token: "test-token-789",
  expiresAt: past,
  usedAt: null,
  role: "ADMIN",
});
assert.strictEqual(expired.valid, false);
assert.strictEqual(expired.error, "This invite token has expired. Please ask an administrator for a fresh invite link.");

// A pasted invite on /register: the whole link, or just its code; anything else is refused.
assert.strictEqual(inviteFromText("https://sarvix.example/register?invite=a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9"), "a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9");
assert.strictEqual(inviteFromText("  a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9  "), "a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9a3f9");
assert.strictEqual(inviteFromText("https://sarvix.example/register"), null);
assert.strictEqual(inviteFromText("hello there"), null);
assert.strictEqual(inviteFromText(""), null);
assert.strictEqual(inviteFromText("<script>alert(1)</script>"), null);

console.log("All invite token validation checks passed!");

