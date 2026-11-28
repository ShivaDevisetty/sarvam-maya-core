# Finance architecture and migrations

Cashflow remains the single owner of `ExpenseAccount`, `ExpenseTransaction`, `SavingsGoal`, `ExpenseBudget`, `Subscription`, `Bill`, `Loan` and `CashflowEntry`. Wealth and Calendar continue to aggregate or reference those records. The new remittance tracker is explicitly a manual tracking ledger and never creates a transfer or payment.

## Migration (applied)

Salary-day plans are stored under the authenticated user's existing `User.preferences.financePlanning.salaryPlans` JSON key. The planning route validates ownership, payday range and 100% allocation totals, so this workflow does not add a second ledger or require a Prisma migration.

`apps/web/prisma/migrations/20261122120000_finance_gate2_tracking/migration.sql` adds:

- `remittances`: owner-scoped manual source/destination amounts, fees, rate, status and dates.
- `fx_thresholds`: owner-scoped rate threshold preferences.
- `subscription_charges`: historical manual/imported charge observations.
- Nullable subscription fields for cancel-by date, cancellation URL and usage check-ins.

All additions are nullable or defaulted. Existing rows remain valid. Foreign keys cascade only with their existing owner/subscription parent. Applied to production on 27 Nov 2026 by PROD run 46055135566, after the restore point `prod-pre-migrate-46055135566`; CI migrates a fresh database from scratch on every run. Its two unique-index names were regenerated from the schema before release (22 Nov) so the database matches `schema.prisma`.

## Rollback

Do not hand-edit a deployed migration. Before applying, test the forward migration on a disposable database and take the normal restore point. The migration is additive, but a reverse SQL file is intentionally not treated as a safe production rollback: dropping tracking tables or columns can destroy newly entered data. Production recovery is restore/forward-fix through the approved release process.

The migration order is compatible with the current history because it adds nullable
subscription columns first, then creates owner-scoped tables whose foreign keys
reference already-existing `users` and `subscriptions`. The unique indexes protect
FX threshold duplicates and repeated subscription charge observations. CI must
verify clean-baseline migration, upgrade migration, FK rejection, cascade behavior,
and index presence before any production activation. The fresh-database migration has run in CI on every PROD run since; FK and cascade behaviour are exercised by
`e2e/finance.spec.ts` (create, status change, delete, duplicate target).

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

## This pass (28 Nov 2026)

No new migration. #16 uses the existing `cancelBy` and `cancelUrl` columns (the edit route now treats an empty link as
"none", as the form sends `""`). #6 and the shared payoff rules are calculation only.

## Offline (#29): design only

Not built, by decision. What a safe version would need, in order:

1. **Threat model.** A lost or shared phone, a stale cache shown as current, a write made offline that conflicts with
   the web, and a revoked account that keeps reading cached data.
2. **Keys.** The cache sealed with a key held in the OS keystore (`flutter_secure_storage`, already a dependency) and
   wrapped by the phone unlock the app already uses; never derived from the account password; deleted at sign-out and
   on a `sessionVersion` change (the site already ends sessions this way).
3. **Read cache first.** Read-only, per account, with the fetch time on screen and a hard expiry; no writes offline.
4. **Writes later, if at all.** A queue of intent records replayed through the same routes (so the server still
   authorises each one), each with an idempotency key, refused if the record changed since (a version column), and
   never for money movement between accounts.
5. **Revocation and backups.** Sign-out everywhere clears the cache on next contact; the cache is never part of a
   backup; the server stays the source of truth.

None of this claims zero-knowledge; it would protect the phone's copy, not change what the server holds.
