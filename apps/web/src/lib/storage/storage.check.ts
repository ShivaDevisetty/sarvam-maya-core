// npm run check:storage — the rules Data & Storage and sign-in rely on, without a database.
import assert from "node:assert/strict";
import { leavesAnAdmin, recoveryKeyReady, signInLocked, tooManyAttempts } from "../admins";
import { decryptField, decryptPayload, encryptField, encryptPayload, fieldKeyAcceptable, fieldKeyStatus } from "../fieldCrypto";
import { DEVICE_COOKIE, DEVICE_MS, deviceToken, trustedDevice } from "../trustedDevice";
import { driveAccessRevoked } from "./driveRevoked";
import { returnUrl, seal, STATE_MS, TICKET_MS, ticketClaim, unseal, type Ticket } from "./oauthState";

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
const ticket = seal({ kind: "ticket", uid: "u1", jti: "t1", exp: now + TICKET_MS }, secret);
assert.equal(unseal(ticket, "ticket", secret, now)?.uid, "u1", "a fresh ticket opens");
assert.equal(unseal(ticket, "ticket", secret, now + TICKET_MS), null, "an expired ticket is refused");
assert.equal(unseal(ticket, "state", secret, now), null, "a ticket is never a state");
assert.equal(unseal(ticket, "ticket", "other-secret", now), null, "a token signed with another secret is refused");
assert.equal(unseal(ticket, "ticket", undefined, now), null, "no secret, no token");
const [body, sig] = ticket.split(".");
const forged = Buffer.from(JSON.stringify({ kind: "ticket", uid: "admin", jti: "t1", exp: now + TICKET_MS })).toString("base64url");
assert.equal(unseal(`${forged}.${sig}`, "ticket", secret, now), null, "a changed account id breaks the signature");
assert.equal(unseal(body, "ticket", secret, now), null, "a token without its signature is refused");
assert.deepEqual(ticketClaim(unseal(ticket, "ticket", secret, now)!), { id: "u1", driveTicketId: "t1", isActive: true }, "a ticket is used up by its own id, by an active account only");
assert.equal(ticketClaim({ kind: "ticket", uid: "u1", exp: now } as unknown as Ticket), null, "a ticket without an id can't be used");
assert.equal(ticketClaim({ kind: "ticket", uid: "u1", jti: "", exp: now }), null, "nor one with an empty id");
const state = seal({ kind: "state", uid: "u2", nonce: "n", app: true, exp: now + STATE_MS }, secret);
assert.deepEqual(unseal(state, "state", secret, now), { kind: "state", uid: "u2", nonce: "n", app: true, exp: now + STATE_MS }, "a state round-trips");

// After Google: the phone app gets its deep link, the web goes to the page that manages that account's Drive.
assert.equal(returnUrl({ status: "connected" }, { app: true, admin: false }), "sarvixcore://oauth/callback?status=connected");
assert.equal(returnUrl({ status: "error", reason: "x y" }, { app: false, admin: true }), "/settings?section=data&reason=x+y&drive=error");
assert.equal(returnUrl({ status: "cancelled" }, { app: false, admin: false }), "/account?drive=cancelled");

// A trusted browser isn't held by the per-email lock; the per-IP limit holds everyone.
assert.equal(signInLocked(5, 0, false), true, "a locked email refuses an unknown browser");
assert.equal(signInLocked(5, 0, true), false, "a browser that signed in before gets past the email lock");
assert.equal(signInLocked(50, 20, true), true, "but not past the per-IP limit");
const S = "test-secret", me = { id: "u1", sessionVersion: 3 };
const cookie = (t: string) => `other=1; ${DEVICE_COOKIE}=${t}; theme=dark`;
assert.equal(trustedDevice(cookie(deviceToken("u1", 3, S)), me, S), true, "this account's device at its session version");
assert.equal(trustedDevice(cookie(deviceToken("u2", 3, S)), me, S), false, "another account's device");
assert.equal(trustedDevice(cookie(deviceToken("u1", 2, S)), me, S), false, "a device from before a password reset or sign-out-everywhere");
assert.equal(trustedDevice(cookie(deviceToken("u1", 3, "other")), me, S), false, "a token signed with another secret");
assert.equal(trustedDevice(cookie(deviceToken("u1", 3, S, Date.now() - DEVICE_MS - 1)), me, S), false, "an expired token");
assert.equal(trustedDevice(undefined, me, S), false, "no cookies at all");
assert.equal(trustedDevice(cookie(seal({ kind: "ticket", uid: "u1", jti: "t1", exp: Date.now() + TICKET_MS }, S)), me, S), false, "a Drive ticket isn't a device token");

// The encryption key: Drive connect refuses only a missing one; a set but non-standard key is hashed and still secret.
assert.equal(fieldKeyStatus(undefined), "missing");
assert.equal(fieldKeyStatus(""), "missing");
assert.equal(fieldKeyStatus(Buffer.alloc(32, 7).toString("base64")), "ok");
assert.equal(fieldKeyStatus("a long passphrase that isn't base64 of 32 bytes"), "derived");
// Production needs a real key; elsewhere a derived one will do; a missing one never does.
assert.equal(fieldKeyAcceptable("ok", true), true);
assert.equal(fieldKeyAcceptable("derived", true), false, "a derived key fails in production");
assert.equal(fieldKeyAcceptable("derived", false), true, "but is fine in CI or on a laptop");
assert.equal(fieldKeyAcceptable("missing", false), false);

// Changing the key: values sealed with the old key still open while it's FIELD_ENCRYPTION_KEY_PREVIOUS, new ones are
// sealed with the new key, and without the previous key the old values don't open.
const keyBefore = process.env.FIELD_ENCRYPTION_KEY, previousBefore = process.env.FIELD_ENCRYPTION_KEY_PREVIOUS;
const oldKey = "an old derived passphrase", newKey = Buffer.alloc(32, 9).toString("base64");
process.env.FIELD_ENCRYPTION_KEY = oldKey; delete process.env.FIELD_ENCRYPTION_KEY_PREVIOUS;
const sealedOld = encryptField("123456789"), vaultOld = encryptPayload("hunter2");
process.env.FIELD_ENCRYPTION_KEY = newKey; process.env.FIELD_ENCRYPTION_KEY_PREVIOUS = oldKey;
assert.equal(decryptField(sealedOld), "123456789", "an old field opens with the previous key");
assert.equal(decryptPayload(vaultOld), "hunter2", "an old Vault payload opens with the previous key");
const sealedNew = encryptField("987654321");
delete process.env.FIELD_ENCRYPTION_KEY_PREVIOUS;
assert.equal(decryptField(sealedNew), "987654321", "new values are sealed with the new key");
assert.throws(() => decryptField(sealedOld), "without the previous key, an old value doesn't open");
process.env.FIELD_ENCRYPTION_KEY = keyBefore; if (previousBefore === undefined) delete process.env.FIELD_ENCRYPTION_KEY_PREVIOUS; else process.env.FIELD_ENCRYPTION_KEY_PREVIOUS = previousBefore;
if (keyBefore === undefined) delete process.env.FIELD_ENCRYPTION_KEY;

// Deleting a member: a revoked Drive grant counts as a disconnected Drive; other Drive errors still stop the delete.
const driveError = (status: number, message: string) => Object.assign(new Error(message), { status });
assert.equal(driveAccessRevoked(driveError(400, "Google sign-in failed: Token has been expired or revoked.")), true);
assert.equal(driveAccessRevoked(driveError(401, "Google sign-in failed: invalid_client")), true);
assert.equal(driveAccessRevoked(driveError(500, "Google sign-in failed: backendError")), false, "Google being down isn't a revoke");
assert.equal(driveAccessRevoked(driveError(403, "Google Drive 403: rate limited")), false, "a Drive API error isn't a revoke");
assert.equal(driveAccessRevoked(new Error("network")), false);

console.log("storage checks passed");
