// npm run check:storage — the rules Data & Storage and sign-in rely on, without a database.
import assert from "node:assert/strict";
import { leavesAnAdmin, recoveryKeyReady, tooManyAttempts } from "../admins";
import { returnUrl, seal, STATE_MS, TICKET_MS, unseal } from "./oauthState";

// There must always be one admin left.
assert.equal(leavesAnAdmin(2, 1), true, "removing one of two admins leaves one");
assert.equal(leavesAnAdmin(1, 1), false, "the last admin can't be removed");
assert.equal(leavesAnAdmin(2, 2), false, "both admins can't be removed at once");

// Login rate limit: 5 failures per email or 20 per IP address.
assert.equal(tooManyAttempts(4, 19), false, "under both limits");
assert.equal(tooManyAttempts(5, 0), true, "the 6th try for one email is refused");
assert.equal(tooManyAttempts(0, 20), true, "one address trying many emails is refused");

// Admin recovery needs a key of 32+ characters; the health check reports anything shorter as missing.
assert.equal(recoveryKeyReady(undefined), false, "no key, no recovery");
assert.equal(recoveryKeyReady("x".repeat(31)), false, "31 characters is too short");
assert.equal(recoveryKeyReady("x".repeat(32)), true, "32 characters is enough");

// Drive connect tokens (oauthState.ts): signed, expiring, and never accepted as the other kind.
const secret = "test-secret", now = 1_000_000;
const ticket = seal({ kind: "ticket", uid: "u1", exp: now + TICKET_MS }, secret);
assert.equal(unseal(ticket, "ticket", secret, now)?.uid, "u1", "a fresh ticket opens");
assert.equal(unseal(ticket, "ticket", secret, now + TICKET_MS), null, "an expired ticket is refused");
assert.equal(unseal(ticket, "state", secret, now), null, "a ticket is never a state");
assert.equal(unseal(ticket, "ticket", "other-secret", now), null, "a token signed with another secret is refused");
assert.equal(unseal(ticket, "ticket", undefined, now), null, "no secret, no token");
const [body, sig] = ticket.split(".");
const forged = Buffer.from(JSON.stringify({ kind: "ticket", uid: "admin", exp: now + TICKET_MS })).toString("base64url");
assert.equal(unseal(`${forged}.${sig}`, "ticket", secret, now), null, "a changed account id breaks the signature");
assert.equal(unseal(body, "ticket", secret, now), null, "a token without its signature is refused");
const state = seal({ kind: "state", uid: "u2", nonce: "n", app: true, exp: now + STATE_MS }, secret);
assert.deepEqual(unseal(state, "state", secret, now), { kind: "state", uid: "u2", nonce: "n", app: true, exp: now + STATE_MS }, "a state round-trips");

// After Google: the phone app gets its deep link, the web goes to the page that manages that account's Drive.
assert.equal(returnUrl({ status: "connected" }, { app: true, admin: false }), "sarvixcore://oauth/callback?status=connected");
assert.equal(returnUrl({ status: "error", reason: "x y" }, { app: false, admin: true }), "/settings?section=data&reason=x+y&drive=error");
assert.equal(returnUrl({ status: "cancelled" }, { app: false, admin: false }), "/account?drive=cancelled");

console.log("storage checks passed");
