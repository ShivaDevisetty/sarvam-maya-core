# Plan: Money works like Budget (Cashew) everywhere

Status: **not in the code.** Phases 1 to 6 were built on 2026-10-25 and undone on 2026-10-26 (`09f560b`), at the owner's request: Spending, Budget (Cashew) and Net Worth stay three modules, and Settings › Money and ADR 0010 are gone. The header currency dropdown and `lib/fx.ts` came back separately. Kept for reference (written 2026-10-26). Build it in the phases below, one phase per session, each one green on the DEV pipeline before the next. The owner answered every §1 decision on 2026-10-26. To run it in one go, use the prompt in §7.

## The request

Spending and Net Worth should work the way Money → Budget (Cashew) works: Cashew's pages as tabs on top, its features, its charts, its categories with emojis, its currency handling. Remove what the three modules duplicate, rename by one standard, add a **Settings › Money** section for the money settings, and apply Cashew settings app-wide where they make sense.

## 1. Decisions (answered 2026-10-26)

1. **Where money data lives: on the server (Neon), drawn natively in Cashew's style.** Today Cashew keeps its data in each browser (localStorage), so laptop and phone differ, nothing else in the app can read it, and clearing the browser loses it. Moving Spending and Net Worth *into* Cashew would make that worse and lose Net Worth's encryption, statements and files. So: build Cashew's pages natively on the app's own data, then retire the Cashew iframe. **Answered: yes. The existing money data is throwaway**: nothing is migrated; old models and rows are removed (on Neon only after the owner confirms the list of what is deleted).
2. **Three modules become two** (answered: yes):
   - **Budget** (`/budget`): everything day to day. Spending folds into it; `/expenses` redirects here.
   - **Net Worth** (`/banking`): the balance sheet. Accounts, cards, investments, cash, loans, statements, net worth over time.
   - Names follow Cashew's: Home, Transactions, Budgets, Goals, Subscriptions, Scheduled, Loans, All Spending, Accounts, Categories, Titles.
3. **The Cashew iframe goes at the end** (Phase 6). The iframe is today's Money › Budget page: Cashew's own Flutter app shown in a frame, with its data in the browser. No import is needed (the data is throwaway). This also removes `apps/web/public/cashew/`, `cashew.patch` and Settings › Budget, and with them the GPL-3.0 code in the repo.
4. **Currencies:** Cashew's full currency list in one dropdown; rates update by themselves once a day from Frankfurter (ECB, free, keyless, about 30 currencies including USD and INR, already used). **Answered:** add a second free, keyless daily source for the other currencies (fawazahmed0/exchange-api, 200+ currencies; check `docs/free-resources.md`, its terms and that it needs no key first, and record it there; if it fails those checks, use typed-in rates only for those currencies). Each currency has a **Rates** setting in Settings › Money with two options: **Automatic** (the API's rate, refreshed daily; if the API is down, the last fetched rate, shown with its date, then the typed-in rate if none was ever fetched) and **Fixed** (always the rate you type in).

## 2. What is duplicated today, and what stays

| Feature | Spending | Net Worth | Cashew (Budget) | After |
|---|---|---|---|---|
| Transactions | `ExpenseTransaction` | `Transaction` | its own | One list: `ExpenseTransaction`, shown in Budget › Transactions; Net Worth's `Transaction` model goes |
| Accounts | `ExpenseAccount` | `BankAccount`, `CreditCard`, `CashHolding`, `InvestmentAccount` | wallets | One set: Net Worth's accounts. Transactions point at them; `ExpenseAccount` goes |
| Budgets | `ExpenseBudget` (monthly, per category) | | budgets (custom/daily/weekly/monthly/yearly periods, category include/exclude, income budgets, pinned, colour) | New `Budget` model with Cashew's fields; `ExpenseBudget` goes |
| Goals | | | goals | New `Goal` model |
| Subscriptions and bills | recurring payments | `Subscription`, `Bill`, `CashflowEntry`, `CashflowPayment` | subscriptions, scheduled | Budget › Subscriptions and Scheduled on `Subscription` and `Bill` (already started in `api/budget/[section]`); Cashflow folds into Scheduled; recurring-payment detection becomes "make this a subscription?" |
| Loans and debts | | `Loan`, money owed or lent | long-term loans, credit and debts | Budget › Loans (both kinds) on `Loan`; Net Worth counts them as liabilities or assets |
| Categories | Cashew's already (`ExpenseCategory`) | | Cashew's | One list with emojis (`ItemLook`), used by every money screen |
| Merchants | top merchants | | titles (auto-category) | Budget › Titles |
| Charts | `expenses/charts.tsx`, `ExpensesGrafana.tsx`, `Sparkline` | `BankingOverview` charts | line, pie, bar, heat map | One chart kit (below); the Grafana view and other one-off charts go |
| Currency | USD / INR / Both toggle | USD / INR / Both toggle | any currency, a primary one | One currency dropdown (below) |
| Receipt scan, export | yes | statements, export | | Kept: receipt scan in Add transaction, statements in Net Worth |

## 3. Shared building blocks (used app-wide)

- **`CurrencySelect`** (`components/ui/`): Cashew's currency list with flags, plus **"All, in <primary>"**. It replaces every USD/INR/Both toggle. Amounts stay in their own currency and are only converted for totals, as today. Rates are fetched server-side once a day (the daily cron) and cached in `FxRate`; typed-in rates and the Automatic/Fixed choice are in Settings › Money. Add a `check:currency` assert for the fallback order.
- **Chart kit** (`components/ui/charts/`, hand-drawn SVG like today's, no new dependency): Cashew's spending line graph, category pie, budget-history bars, heat map, and a sparkline. Used by Budget, Net Worth, and Fitness's weight trend. Theme tokens only; reduced motion respected.
- **`CategoryPicker`**: Cashew's categories with their pictures or emojis, used wherever a category is chosen.

## 4. Settings › Money (new section)

Primary currency (moved from Preferences, which keeps number and date formatting); **exchange rates**: per currency, Automatic (from the API, with the last fetched rate and then your typed rate as fallbacks) or Fixed (your typed rate), plus the date each rate was last updated; **Edit Home** (show, hide and reorder Budget Home's sections: accounts, budgets, goals, all-spending summary, net worth, overdue and upcoming, credit and debts, loans, spending graph, pie chart, heat map, transactions); default account; upcoming-days window for Scheduled; categories and titles (links to the editors); import Cashew CSV; export. Stored in `User.preferences.money`, through `lib/preferences.ts` like `display`.

**App-wide from Cashew's settings:** number format, decimals, first day of the week, date and time format, animations and contrast are already app-wide (ADR 0007). Edit Home's idea comes to the app's own Home later (cards from every module), as its own plan.

## 5. Phases (step → verify)

1. **ADR 0010 and building blocks.** Write the ADR from the §1 decisions; build `CurrencySelect`, the chart kit and `CategoryPicker`; swap them into Spending and Net Worth as they are today. → verify: strict `tsc`, `npm run build`, new `check:currency` (conversion and "All" totals), DEV pipeline, both pages in the dev app in light and dark.
2. **Data model.** Prisma: add `Budget` and `Goal`, link transactions to Net Worth accounts, and drop `ExpenseAccount`, `ExpenseBudget`, Net Worth `Transaction`, `CashflowEntry` and `CashflowPayment` (no data is kept; owner's decision). Update the seed, `prisma/demoData.ts` and `expenseSeedData.ts` to the new models. → verify: `prisma validate`, migrate a fresh database plus demo data, DEV pipeline. **Before running on Neon: list the tables and row counts to be dropped, make a Neon branch as a backup, and ask.**
3. **Budget, native.** Tabs like today's Budget: Home (with Edit Home), Transactions, Budgets, Goals, Subscriptions, Scheduled, Loans, All Spending, plus the Edit data menu (Accounts, Budgets, Categories, Titles, Goals). Every route uses `isAdmin` and `dataOwnerOf`. `/expenses` redirects. → verify: `/module-audit`, smoke test updated for the new routes, the dev app on desktop and phone.
4. **Net Worth, trimmed.** Remove what moved to Budget (Cashflow, Subscriptions, owed and lent), use the chart kit and `CurrencySelect`, keep the wallets, encrypted fields and statements untouched. → verify: as in Phase 3.
5. **Settings › Money.** As in §4; Primary currency moves; Settings › Budget remains until Phase 6. → verify: `check:display` and a new `check:money` for the preferences, smoke test.
6. **Retire the Cashew iframe.** Remove `public/cashew/`, `cashew.patch`, `cashewSettings.ts`, Settings › Budget, and the smoke-test lines for them. Update README (licence section), ADR 0007 (superseded), CLAUDE.md, GEMINI.md, DESIGN.md, `docs/ai-reference.md`. → verify: DEV pipeline, the dev app, then go live through PROD.

## 6. Limits and risks

- **Vercel Hobby:** lists are paginated, chart data is summed on the server (responses stay well under 4.5 MB), no request comes near 300 s. No new costs; Frankfurter stays keyless; a second rate source only if the owner approves it.
- **Neon:** Phase 2 drops live tables. Back up to a Neon branch first, run `prisma migrate deploy` on purpose, and confirm with the owner.
- **Encryption:** Net Worth's locked fields (`fieldCrypto`) are not touched by the merge.
- **Cashew's data in browsers** is throwaway (owner's decision), so the iframe can go once the native pages are done.
- **GPL-3.0:** building Cashew's pages from its design is fine; copying its Dart code into TypeScript would be a derivative work. Draw from the screens, not the code.
- **Flutter prototype** (`apps/mobile/`) follows later, as its own task.

## 7. Prompt to run it in one go (after the limit resets)

Paste this as one message into Claude Code (or Antigravity, starting with "Follow GEMINI.md."):

```
Read CLAUDE.md and docs/plans/money-like-cashew.md. Run `git log -1` on branch feat/sarvam-maya-core and tell me the commit, then build the whole plan, Phases 1 to 6, in order, without stopping between phases. The §1 decisions are answered; don't ask them again.

For each phase: build it; run the strict type-check (`npx tsc --noEmit --noUnusedLocals --noUnusedParameters` in apps/web), `npm run build`, the phase's checks and `/module-audit` on new or changed API routes; update the smoke test in .github/workflows/stage-web.yml for every added, renamed or removed route; check the pages in the local dev app with chrome-devtools as the seeded dev user only (light, dark, phone width); commit the phase with a clear message, push feat/sarvam-maya-core, and wait for the DEV pipeline to pass. If it fails, fix it before the next phase.

Stop and ask me only before: anything run against Neon (Phase 2 drops tables: show me the tables and row counts, and make a Neon backup branch first), anything on Vercel or Google Drive, pushing main, going live, or adding the second exchange-rate source if it fails the checks in docs/free-resources.md.

Keep the rules: Cashew style (DESIGN.md), scheme tokens only, AppIcon, PageHeader, display settings for money and dates, no new UI or chart dependency, Vercel Hobby limits, Net Worth's encrypted fields untouched. Keep .github/workflows/backup.yml uncommitted. At the end, update README, CLAUDE.md, GEMINI.md, DESIGN.md, docs/ai-reference.md, docs/deploy.md, .env.example and ADR 0007/0010 for what changed, and give me a short report: what was built, what was removed, checks run, and anything left for me.
```
