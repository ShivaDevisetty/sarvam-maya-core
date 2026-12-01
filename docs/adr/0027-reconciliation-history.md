# 0027: Reopening a reconciled period keeps its history

- Status: proposed (design only; needs the owner's approval before any migration)
- Date: 2026-12-01

## Context

`account_reconciliations` holds one row per account and statement date. Reopening deletes that row, so what was
confirmed, and that it was reopened, is lost (one line in the activity log remains). Confirming the same date again
overwrites the earlier confirmation.

## Decision (proposed)

One new table and no change to the existing one:

| `account_reconciliation_events` | |
|---|---|
| `id`, `userId`, `accountId` | owner and account; both foreign keys cascade, as the existing table's do |
| `periodEnd` | the statement date |
| `event` | `CONFIRMED` or `REOPENED` |
| `statementBalance`, `appBalance` | as they were at that moment |
| `changes` | `REOPENED` only: JSON list of the transactions on or before `periodEnd` created or edited after the confirmation, as `{ id, action, at }`, at most 200. No description, merchant, amount or reference is copied |
| `at` | when |

Index on `(userId, accountId, periodEnd, at)`. Confirming and reopening write their event in the same database
transaction as the row they change. `GET /api/expenses/reconciliations` adds `events`, newest first; both clients show
them under the period. No route changes or deletes an event.

## Migration

`CREATE TABLE`, two foreign keys and one index. It takes no lock on a table in use, moves no data and drops nothing, so
PROD's data-loss gate has nothing to approve. Periods confirmed before it have no events; their own row still shows
them. About 200 bytes an event.

## Rollback

Code from before it ignores the table, so an application rollback needs nothing. Undoing the migration is
`DROP TABLE account_reconciliation_events`, which loses the events recorded since and nothing else; PROD's Neon restore
point comes first, and the daily backup holds the table.

## Until then

Reopening still deletes the record. Both clients ask first and say so; the activity log keeps that it happened.

## Alternatives considered

- A `reopenedAt` column on the existing row: the unique key on account and date then blocks confirming it again, or
  keeps only the last reopening.
- Copying the changed transactions: it would put descriptions and amounts in a second place.
