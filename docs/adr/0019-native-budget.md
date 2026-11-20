# 0019. One native Budget for every account

- Status: accepted
- Date: 2026-11-15
- Supersedes: [0007](0007-cashew-budget.md)

## Context

Money had two modules that did much the same job. Spending (`/expenses`) was native: Next.js on Neon, open to every
account on its own data, with the statement importer, receipt OCR, the currency switcher and bill alerts. Budget
(`/budget`) was Cashew's Flutter web build in a frame (ADR 0007): the admin only, its data in one browser's
IndexedDB with no sync or backup, about 67 MB of static files, a GPL-3.0 program kept apart, and a patch plus a
Flutter 3.19.6 rebuild for every change. All the data in both was test data.

## Decision

`/budget` is the one money module, native on the existing Neon tables, for every account (members included, each on
their own data). Spending's page became Budget's shell; `/expenses` redirects to the same tab of `/budget`. Cashew is
removed. It ships in three releases:

1. **This release.** Budget's tabs: Home, Transactions, Budgets, All Spending, Subscriptions, Scheduled, Loans and
   Accounts (`components/expenses/BudgetShell.tsx`, tab names in `lib/budgetTabs.ts`). Categories and Export open from
   Transactions' header, in place of its list (a sheet would stack the category editor's own dialog on it).
   Subscriptions and Scheduled are `/api/budget/<section>` (the `Subscription` and `Bill`
   tables), now open to members; Loans are `/api/banking/loans`, the one Banking section members reach
   (`MEMBER_SECTIONS` in `lib/bankingServer.ts`); the rest of Net Worth stays the admin's. The category pictures moved
   from Cashew's build to `public/category-icons/`. Removed: `public/cashew`, `public/cashew-source`, Settings ›
   Budget tools, Guide & FAQ and Feedback, the Cashew panel in Settings, `check:cashew`.
2. **Next.** Goals (a `SavingsGoal` table, the Goals tab), lent and borrowed money in Loans (Banking's existing
   `CashflowEntry` ledger, rather than a new table), and budgets with several categories, weekly, monthly or custom
   periods, pinning and history. The migration moves each budget's category into a join table and drops
   `ExpenseBudget.categoryId`, so its PROD release needs `approve_destructive`. Bill and subscription search results
   open in Budget for members too.
3. **Then (done 2026-11-15).** A per-account Load / Clear sample data pill in Budget's header
   (`/api/expenses/sample`, the records in `lib/budgetSampleCore.ts`, all tagged `isSample`: written in one
   transaction, refused with 409 if a sample name is already taken, cleared with every transaction that uses a sample
   account), and the Flutter app's Spending screen reading budgets and goals (`getBudgets`, `getGoals`; the built-in
   sample budgets show only while it's offline or signed out).

**Cashew's look, natively (2026-11-15, after release 2).** The owner found Budget still looked like Spending, so its
screens are being rebuilt in Cashew's layouts on the same APIs, in three UI releases (mock approved first):
1. Home and quick add: `components/budget/` HomeTab (an account strip with balances and transaction counts, pinned
   `BudgetPaceCard`s with a Today mark and a per-day allowance from `budgetPace` in `lib/budgetPeriods.ts`, goal and
   loan cards, Upcoming / Overdue / Lent / Borrowed tiles, and `ActivityFeed` beside them on laptops) and
   `QuickAddDrawer` behind a `Fab` on every tab (expense, income, transfer, goal funds as the goal is linked, money
   owed; receipt scan and "type it"). The natural-language quick add and the old overview were removed.
2. Transactions, All Spending, Budgets and Accounts (2026-11-15): Transactions in pill filters with the feed's day
   headings and round pictures; All Spending leads with the category donut beside a ranked list, a picked category's
   transactions below; Budgets are full-width `BudgetPaceCard`s with edit, remove and history; Accounts is a card grid
   with live balance, transaction count and the month's money in and out. No new routes.
3. Goals, Loans, Subscriptions and Scheduled (2026-11-15): goal cards on the shared `ProgressCard` (`components/budget/cards.tsx`)
   with edit, remove and "+ Add funds" (quick add opened on that goal); Subscriptions with per-month and per-year totals
   and the next renewal; Scheduled grouped Overdue / Upcoming / Paid with a "Pay?" button; Loans with Lent, Borrowed and
   Loans left tiles and payoff cards, then Owed & lent. Adding and editing stay in each section's own form, folded under
   "Add or edit" (`components/budget/RecordsTabs.tsx`). No new routes.

## Alternatives considered

- Keep both modules: two places to log the same spending, and Budget's data only in one browser, unbacked-up.
- Merge Cashew's data into Neon: a sync bridge inside Cashew, meaning more Dart patches, GPL source to ship and
  rebuilds.
- A new parallel Budget backend: Spending's tables, routes, encryption, importer and Flutter API already did the job.

## Consequences

- Every account's money is in Neon, backed up and the same on every device; the Flutter app's `/api/expenses/*` and
  `/api/budget/subscriptions` calls keep working (the latter now answers members too, not only the admin).
- The deploy is 67 MB smaller, there's no GPL-3.0 program to keep apart, and no Flutter 3.19.6 rebuilds.
- Cashew-only features (budget periods and history, goals, lent and borrowed) were missing until release 2, which
  added them on 2026-11-15 (migration `20261115120000_budget_goals_periods`, which also adds release 3's `isSample`
  columns so that release needs no migration).
- The app keeps Cashew's look (ADR 0008) and the Freepik category pictures, credited in Settings › Credits.
- **2026-11-20, at the owner's request:** Settings is regrouped (Account, Personalise, Modules, Data, Admin, About), every section in More's panel style. More becomes Modules › Cashflow, with Accounts, Categories and Sample data added; its CSV export moves to Data & Storage. Dead switches (2FA, PIN, per-module timing and quiet hours), the Control Center, DataHub and the Service status card are removed. New: Sign out everywhere, My IDs expiry alerts and To-Do reminders (migration `20261120090000_module_alerts`, four additive columns), and each scheduled job's last run in System Telemetry.
- **2026-11-19, at the owner's request:** Cashew is gone from the app. Settings › More is the app's own screen in
  Cashew's More Actions layout with the parts of Cashew worth keeping, on Cashflow's data: Bill Splitter, Auto Pay with
  Paid Date and Pay from (migration `20261119120000_auto_pay`, run by the daily job), Export CSV File for every module
  and Import CSV File with a template. Cashew's Settings, Activity Log and Backup sections, its web build and patch, the
  frame code and `check:cashew` are removed; sign-out still clears what Cashew left in a browser. Cashew stays in
  Credits as an inspiration; the category pictures stay credited to Freepik.
- **2026-11-18, at the owner's request:** Budget tools is gone: its five screens are five Settings sections below
  Credits (About, More, Settings, Activity Log, Backup). About is the app's own screen in Cashew's About layout
  (`AboutPanel.tsx`: the app's logo, details, developer, graphics and tools, no links); the other four are each
  Cashew's own screen, unchanged inside, sharing one frame
  that stays loaded while you move between them (`components/settings/CashewScreens.tsx`). The Cashew patch opens its
  Settings and Transaction Activity Log on `{"cashewOpen": ...}`, and Cashew is now built with
  icon tree-shaking, which cuts its first load by about 29 MB. Old `?section=budget-tools&page=<screen>` links open
  the matching section.
- **2026-11-18, at the owner's request:** Cashew's Notifications screen left Budget tools. Its options (the
  "Notifications Disabled" banner, Add Transaction Reminder with Reminder Type and Alert Time, Upcoming Transactions)
  are now in Settings › Notifications › Cashflow reminders, sent by the server as web push (`lib/txReminder.ts`,
  `/api/cron/reminders`, `.github/workflows/reminders.yml` every evening hour; migration `20261119090000_tx_reminder`).
  Upcoming Transactions is the Bills module switch, which the daily bill alerts now honour. Budget tools keeps five
  screens.
- **2026-11-17, at the owner's request:** Settings › Budget tools is back as it was on 14-15 Nov (the six screens the owner chose), with Cashew's web build in
  `public/cashew` (and its patch in `public/cashew-source`) running its More, Settings, Activity Log, Notifications,
  Backup and About screens in a frame. They work on Cashew's own IndexedDB in each browser, not on Cashflow's Neon data;
  the owner chose that knowingly. Guide & FAQ and Feedback stay removed. Cashew is credited again as shipped code
  (GPL-3.0, its licence in `public/cashew/LICENSE`).
- Account logos stay in the Drive folder called "Spending" (`MODULE_FOLDERS.expenses`): renaming it would split
  existing files across two folders.
