# 0027: Reopening a reconciled period keeps its history

- Status: accepted (owner, 1 Dec 2026), built on the branch; its migration runs on production only with the release the
  owner approves
- Date: 2026-12-01

## Context

`account_reconciliations` holds one row per account and statement date. Reopening deletes that row, so what was
confirmed, and that it was reopened, is lost (one line in the activity log remains). Confirming the same date again
overwrites the earlier confirmation.

## Decision

One new table and no change to the existing one:

| `account_reconciliation_events` | |
|---|---|
| `id`, `userId`, `accountId` | owner and account; both foreign keys cascade, as the existing table's do |
| `periodEnd` | the statement date |
| `event` | `CONFIRMED` or `REOPENED` |
| `statementBalance`, `appBalance` | as they were at that moment |
| `changes` | `REOPENED` only: JSON list of the transactions on or before `periodEnd` created or edited after the confirmation, as `{ id, action, at }`, at most 200. One deleted, moved to another account or redated past `periodEnd` since then isn't listed; the two balances still show its effect. No description, merchant, amount or reference is copied |
| `at` | when |

Index on `(userId, accountId, periodEnd, at)`. Confirming and reopening write their event in the same database
transaction as the row they change, one at a time per account (an advisory lock). Confirming or reopening a period
confirmed before this table existed first writes its confirmation, from the row as it was. `GET /api/expenses/reconciliations` adds `events`, newest first; both clients show
them under the period. No route changes or deletes an event.

## Migration

`20261201220000_reconciliation_history`: `CREATE TABLE`, one index and two foreign keys, in one transaction with
`SET LOCAL lock_timeout = '5s'`. Adding the foreign keys takes a short lock on `users` and `expense_accounts` that blocks
writes (not reads) to them; the new table is empty, so there is nothing to check and it is held for milliseconds. If the
lock can't be had within 5 s, all of it rolls back (recovery in `docs/deploy.md`). It moves no data and drops nothing, so PROD's data-loss gate has
nothing to approve. Periods confirmed before it have no events; their own row still shows
them. About 200 bytes an event.

## Rollback

Code from before it ignores the table, so an application rollback needs nothing. Undoing the migration is
`DROP TABLE account_reconciliation_events`, which loses the events recorded since and nothing else; PROD's Neon restore
point comes first, and the daily backup holds the table.

Old code running after the migration (an application rollback, or the seconds between migrating and promoting) deletes
the row on Reopen as it did and writes no event, so that one reopening isn't in the history; nothing fails.

## Alternatives considered

- A `reopenedAt` column on the existing row: the unique key on account and date then blocks confirming it again, or
  keeps only the last reopening.
- Copying the changed transactions: it would put descriptions and amounts in a second place.
