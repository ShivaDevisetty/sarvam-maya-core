# Finance architecture and migrations

Cashflow remains the single owner of `ExpenseAccount`, `ExpenseTransaction`, `SavingsGoal`, `ExpenseBudget`, `Subscription`, `Bill`, `Loan` and `CashflowEntry`. Wealth and Calendar continue to aggregate or reference those records. The new remittance tracker is explicitly a manual tracking ledger and never creates a transfer or payment.

## Prepared migration

Salary-day plans are stored under the authenticated user's existing `User.preferences.financePlanning.salaryPlans` JSON key. The planning route validates ownership, payday range and 100% allocation totals, so this workflow does not add a second ledger or require a Prisma migration.

`apps/web/prisma/migrations/20261122120000_finance_gate2_tracking/migration.sql` adds:

- `remittances`: owner-scoped manual source/destination amounts, fees, rate, status and dates.
- `fx_thresholds`: owner-scoped rate threshold preferences.
- `subscription_charges`: historical manual/imported charge observations.
- Nullable subscription fields for cancel-by date, cancellation URL and usage check-ins.

All additions are nullable or defaulted. Existing rows remain valid. Foreign keys cascade only with their existing owner/subscription parent. The migration is unapplied and has not been run against Neon.

## Rollback

Do not hand-edit a deployed migration. Before applying, test the forward migration on a disposable database and take the normal restore point. The migration is additive, but a reverse SQL file is intentionally not treated as a safe production rollback: dropping tracking tables or columns can destroy newly entered data. Production recovery is restore/forward-fix through the approved release process.

The migration order is compatible with the current history because it adds nullable
subscription columns first, then creates owner-scoped tables whose foreign keys
reference already-existing `users` and `subscriptions`. The unique indexes protect
FX threshold duplicates and repeated subscription charge observations. CI must
verify clean-baseline migration, upgrade migration, FK rejection, cascade behavior,
and index presence before any production activation. None of those database-backed
checks ran in this session.

## Security

All new routes use the existing `getExpensesUser()` owner scope. Remittance records never expose another owner's rows and never execute money movement. Shared goal buddies, family permissions and encrypted offline writes remain disabled.

## Planning transaction semantics

`/api/finance/planning` uses the authenticated user id for every read and write.
PUT and DELETE perform the read-modify-write under a PostgreSQL row lock in one
transaction, with no network call held inside the lock; unrelated preference keys
are preserved. A GET does not need a write lock and should remain a normal read.
Two writers changing the same salary-plan entry are serialized but remain
last-writer-wins; row locking is not optimistic conflict detection. Concurrent
same-entry conflict behavior and cross-user isolation remain PREPARED FOR CI, not
proven by the pure preference checks.
