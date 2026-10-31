# 0010. One admin, 15 accounts, sessions the admin can end

- Status: accepted
- Date: 2026-10-30

## Context

The app ran with two admin accounts sharing one set of data, plus invited members. Free Vercel and Neon limits depend on how much the app is used, and invites had no ceiling. The second admin existed mainly so a person could stay signed in somewhere else, which one account on several devices does just as well.

Sign-in is a JWT cookie per device, which raised two problems. Nothing renewed the cookie, so every device was signed out 30 days after signing in. Nothing read the account again either, so Deactivate and Revoke Sessions only cleared a table JWT sign-in never uses, and a deactivated account kept working until its cookie ran out.

## Decision

- **15 accounts at most:** one `ADMIN`, the seeded account, and 14 `MEMBER`s. A pending invite holds a place. Sign-up and invite creation share a Postgres advisory lock, so a place can't be taken or promised twice.
- **One admin, in the database too:** the partial unique index `users_single_admin` refuses a second, the backup account is removed, and sign-up always creates a `MEMBER`.
- **Sessions:** each device keeps its own 30-day cookie, `SessionKeepAlive` renews it at most once a day, and the `jwt` callback reads role, `isActive` and the new `sessionVersion` on every request. Raising `sessionVersion` ends every cookie the account holds.
- **Changing a password** (`/api/user/password`, for any account) raises `sessionVersion`, so it ends the account's other sign-ins; the device that made the change signs straight back in.
- **Freeing a place:** the admin deletes a deactivated member, with their password and the member's name typed. The member's Drive and R2 files go first, then the account and its records.

## Alternatives considered

- Keep the backup admin deactivated: it would hold a place for nothing, and a second `ADMIN` row can't exist alongside the index.
- Count only active accounts: inactive members would keep using storage while no longer counted against the limit.
- Per-device session records: a table could list and end one device at a time, at the cost of a database write per sign-in and per renewal. Not needed for 15 accounts; Revoke ends all of an account's devices. The unused `sessions` table was dropped on 2026-10-31.

## Consequences

- Every signed-in request does one more small read. It runs only when the database is already in use, so it doesn't change how often Neon wakes.
- A lost admin password can't be fixed in the app; `docs/deploy.md` section 8a has the steps through the Neon console.
- If the database can't be read, a cookie stands rather than being deleted, because NextAuth removes the cookie of a session that throws.
- `dataOwnerOf` and `User.dataOwnerId` remain, unused by any account, because removing them touches every route.
