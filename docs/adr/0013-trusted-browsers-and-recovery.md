# 0013. Trusted browsers past the sign-in lock, and recovery that can't be blocked

- Status: accepted
- Date: 2026-11-07

## Context

Sign-in locks an email after 5 wrong passwords in 15 minutes, and refused even the right password while locked. Admin
recovery counted every wrong key under one shared name, so 5 wrong keys from anyone blocked it for everyone. Together,
about 10 requests every 15 minutes from someone who knew the admin's email kept the admin out of both ways in.

## Decision

A browser that signed in to an account with "Remember me" ticked gets a signed, httpOnly cookie (`sarvix-device`,
`lib/trustedDevice.ts`, set by `POST /api/user/device`, sent only to `/api/auth`, valid a year) naming the account and
its `sessionVersion`. Such a browser isn't held by the per-email lock; the per-IP limit (20 in 15 minutes) and the
password still apply. The recovery route checks the key first: the right key always works, and wrong keys are limited
per IP address.

## Alternatives considered

- Let the right password through any lock: simpler, but a guesser spread across many IP addresses would then face only
  the per-IP limit.
- Leave sign-in as it was and fix only recovery: recovery is the guaranteed way back in, but sign-in could still be held
  off at will.

## Consequences

The owner's usual browsers stay usable during an attack, and a password reset or "sign out everywhere" (a
`sessionVersion` bump) retires every trusted cookie. A new browser still waits out the lock. The phone app doesn't set
the cookie yet, so it waits too. The 32+ character recovery key is what keeps the unlimited right-key path safe.
