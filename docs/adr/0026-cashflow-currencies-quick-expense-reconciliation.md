# 0026. Cashflow: more currencies, payment labels, Quick Expense and statement reconciliation

- Status: accepted
- Date: 2026-11-29

## Context

Cashflow could record only USD and INR, kept no note of how something was paid, had no fast way to log one expense
from a phone, and no way to check an account against a bank statement. The owner approved B1 to B4 as one release
(28 Nov 2026): Safe until payday, then these. Paid memberships, widgets and native iPhone shortcuts were deferred.

## Decision

- **Currencies:** the `ExpenseCurrency` enum gains CAD, GBP, AUD and MXN (additive migration). The summary works out
  USD and INR as before, plus each other currency an account is kept in.
- **Regional presets:** one versioned file, `apps/web/src/data/regionalPresets.json`, copied byte for byte to the
  Flutter app's assets (`check:presets`), gives each region's payment-method labels, payment apps and bill names
  (offered as you type an upcoming bill on the web). The
  account holder's country picks the region, else the account's currency. They're suggestions and tracking labels only: nothing is ever paid from Sarvix.
- **Payment fields:** `paymentMethod` and `paymentApp` on a transaction, plus `paymentRefEnc`, a reference encrypted
  with `lib/fieldCrypto.ts` and included in key rotation. Left out of an update, they stay as they are.
- **Quick Expense:** a compact form on the web (the quick-add menu, `?action=quick`, and the installed app's
  long-press shortcut) and in the Flutter app (Cashflow's header and an Android launcher shortcut through
  `quick_actions`, opened only once the app is unlocked). Each entry sends a save key; `@@unique([userId, clientKey])`
  makes a repeated tap or retry return the saved transaction rather than a second one.
- **Reconciliation:** `account_reconciliations` keeps a statement period only when the statement's closing balance
  matches Sarvix's balance on that date to the cent. A credit card's amount owed is compared as the negative balance
  Sarvix keeps. A confirmed period shows "Needs review" once its date's balance moves, and can be reopened. It never
  adds, merges or changes a transaction; same-amount transactions near the date are offered as possible reasons.
- **Import review:** beside duplicates, the CSV preview suggests refunds (money in from a merchant paid in the 90 days
  before, at most what was paid) and own-account transfers (the same amount within three days). Suggestions only:
  nothing is ticked, merged or changed (`suggestMatches`, `lib/statementCsv.ts`).

- **Since December 2026 (no migration, all in `users.preferences`):** a salary plan carries a pay schedule
  (`lib/paySchedule.ts`: weekly, every two weeks, twice a month, monthly, or typed by hand), and imports remember
  merchant rules and how each bank's file is read (`lib/importPreferences.ts`, `/api/finance/import-settings`). The phone
  shows Safe until payday as the site works it out (`lib/paydayServer.ts`), so the two can't disagree.
- **Import, since December 2026:** a row that looks like a payment to the card is pointed out (nothing is unticked by a guess), a
  statement whose running balance doesn't follow is called incomplete, and each import carries a key, so sending it twice
  adds its rows once (`clientKey`, one import at a time per account holder).

## Alternatives considered

- The account's currency alone choosing the presets (how this first shipped, on the wrong belief that there was no
  country setting): `users.country` already exists, and someone in India with a dollar account pays by UPI. Since
  December 2026 the country chooses; the currency only fills in when it's blank, and always sets the transaction's.
- References in every list: a list carries a masked ending. The whole reference comes from one owner-only request, and
  goes into an export only when asked for.
- Plain-text payment references: they can identify a payment, so they're sealed like the other `*Enc` fields.
- Reconciling from the CSV importer's rows only: the balance check works for any statement, imported or not.

## Consequences

- Adding a currency now means the enum, `CURRENCIES` in `lib/expensesTypes.ts`, a region in the presets file and the
  Flutter symbol in `currencySymbol()`.
- Enum values can't be dropped easily: the migration is forward-only. Code from before it can't read rows in
  the new currencies, so check for them before any rollback (`docs/deploy.md` §3c).
- The Flutter app gains a feature (approved for this release; `docs/prd.md`). Widgets and iPhone shortcuts are still
  deferred: the iPhone path stays the installed web app (ADR 0015), which has no app shortcuts.
