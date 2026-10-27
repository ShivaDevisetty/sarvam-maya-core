import assert from "assert";
import { validateInviteTokenState } from "./invitesCore";

console.log("Checking invite token validation logic...");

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

console.log("All invite token validation checks passed!");

