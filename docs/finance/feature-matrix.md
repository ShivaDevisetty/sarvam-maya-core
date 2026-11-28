# Finance: the 29 features, by platform

Updated 28 Nov 2026 (`feat/sarvam-maya-core`, after `8f4ff9a`; production runs `b9f467b`). The 29 IDs and their order
are unchanged from the original brief. Statuses: **COMPLETED**, **ENHANCED-EXISTING** (built on what the app already
had), **PARTIAL-WITH-BLOCKER**, **DEFERRED-FOR-SAFETY**. A status is about behaviour that exists, not a card that
renders. "Phone web" is the same Next.js app at phone width (the installed app included); it shares every route and
calculation with the laptop, so its status is the laptop's unless the column says otherwise. Flutter is the native app
(`apps/mobile`).

The finance migration `20261122120000_finance_gate2_tracking` is **applied on production** (PROD run 46055135566,
27 Nov 2026, after a Neon restore point). Nothing in this pass needs a new migration.

| ID | Feature | Web (laptop) | Phone web | Flutter | Source and tests | Status |
|---:|---|---|---|---|---|---|
| 1 | USD and INR tracking | Each account and transaction keeps its own currency; totals are per currency | Same | Same, through the existing Cashflow and Wealth APIs | `expenses/*` routes; `check:currency` | ENHANCED-EXISTING |
| 2 | FX display and conversion | The cached rate with its date and a stale flag (`/api/fx`, Frankfurter) | Same | Converted net worth in Wealth, with the rate's date and stale flag | `lib/fx.ts`, `useFx.ts`; `check:currency`, `check:finance-math` (`convertMinor`) | ENHANCED-EXISTING |
| 3 | Send-money-home ledger | Record (recipient, both amounts, fee, status); change status; delete; year to date counts Sent and Settled only. Tracking only, never sends money | Same | List and create, with a status picker | `api/finance/remittances` (GET, POST, PATCH, DELETE, owner-scoped); `e2e/finance.spec.ts` (CI) | COMPLETED |
| 4 | Rate comparisons and targets | USD/INR targets marked reached or not against the cached rate; add and remove. No rate history: the app keeps only the latest rate, so no historical chart or "best day" | Same | Not shown | `api/finance/fx-thresholds`; `e2e/finance.spec.ts` (CI, duplicate is 409) | PARTIAL-WITH-BLOCKER: no rate history is stored; Flutter view not built |
| 5 | Converted net worth | Wealth totals per currency and converted | Same | On-demand USD conversion in Wealth | Wealth bridge (ADR 0021) | ENHANCED-EXISTING |
| 6 | Can I afford it? | Amount **and date**: what's safe by that date after the bills and renewals due before it (28 Nov) | Same | Amount only, 7-day window | `planningCore.affordByDate`; `check:planning` | ENHANCED-EXISTING (Flutter without the date) |
| 7 | Safe to spend | 7-day amount after known obligations, with the obligations shown | Same | Same calculation | `planningCore.safeToSpend`; `check:planning` | ENHANCED-EXISTING |
| 8 | Goal purchase scenario | Remaining after the purchase; delay only with a monthly contribution entered, otherwise "Needs input" | Same | Estimate from observed savings | `financeMath.goalPurchaseImpact`; `check:finance-math` | PARTIAL-WITH-BLOCKER: Flutter estimates from observed savings, not an entered contribution |
| 9 | Salary-day planner | One plan: payday and allocations totalling 100%, saved to the account; says when a save fails. Allocations aren't transfers | Same | Edits the same plan | `api/finance/planning`; `check:planning-preferences` | PARTIAL-WITH-BLOCKER: one plan only; irregular pay not modelled |
| 10 | Trip budget | Planned trips' envelope against tagged spending in the same currency | Same | Not built | `PlanningTab`, Trips envelope | PARTIAL-WITH-BLOCKER: no Flutter trip API |
| 11 | Sinking funds | Dated goals show the monthly amount needed (month-end safe) | Same | Summary only | `financeMath.sinkingFundMonthlyNeed`; `check:finance-math` | PARTIAL-WITH-BLOCKER: no dedicated fund records |
| 12 | Obligation-aware forecast | The forecast card plus the obligation-aware Planning figures, labelled as separate | Same | Subscription-aware figures | `CashFlowForecastCard.tsx`, `PlanningTab` | ENHANCED-EXISTING |
| 13 | Financial calendar | Bills, renewals and loans on the Calendar (ADR 0022) | Same (Calendar from the drawer) | Calendar is a labelled web fallback (opens the web page in the browser) | Calendar layers; `WebModuleScreen` | ENHANCED-EXISTING (Flutter: web fallback, by design) |
| 14 | Subscription price changes | Actual charges recorded per subscription; latest vs previous shown | Same | Not built | `api/budget/subscription-charges` (owner-checked, upsert on duplicates); `e2e/finance.spec.ts` (CI) | PARTIAL-WITH-BLOCKER: manual entries only; Flutter not built |
| 15 | Usage check-in | Inline note and date of last use | Same | Check-in from the subscription list | `PATCH /api/budget/subscriptions`; Flutter `api_client_test.dart` | COMPLETED |
| 16 | Cancel-by | Cancel-by date and cancellation link in the subscription form (28 Nov), a "Cancel by" countdown, and the link on the row. Opening the link cancels nothing | Same | Shown, not edited | `budgetSections.ts`; `check:budget` | ENHANCED-EXISTING (Flutter read-only) |
| 17 | Pause suggestions | Subscriptions with no recent check-in are suggested for review, labelled as a suggestion | Same | Not built | `RecordsTabs.tsx` | PARTIAL-WITH-BLOCKER: Flutter not built |
| 18 | Loans, IOUs and interest | Unchanged and preserved | Same | Loans and IOUs listed | `LoansTab.tsx`, `banking/loans`, `banking/cashflow` | ENHANCED-EXISTING |
| 19 | Reminder drafts | Editable draft per open IOU, opened by a button, copied by the user | Same | Copyable draft | `LoansTab.tsx` (`IouDraft`) | ENHANCED-EXISTING (Flutter draft not editable) |
| 20 | Payoff simulator | Months and interest with an extra payment | Same | Months **and interest** from the shared rules (28 Nov) | `financeMath.ts` and `data/finance_math.dart`, both checked against `financeVectors.json` | COMPLETED |
| 21 | Snowball vs avalanche | Both, with interest; freed minimums roll over; equal rates tie on the smaller balance | Same | Same, from the shared rules | as #20; `check:finance-math`, `finance_math_test.dart` | COMPLETED |
| 22 | Shared goal buddies | Not built | Not built | Not built | `docs/prd.md` (no records shared between accounts); `check-no-shared-data.sql` in CI and PROD | DEFERRED-FOR-SAFETY: PRD OUT OF SCOPE |
| 23 | Family budgets | Not built | Not built | Not built | as #22 | DEFERRED-FOR-SAFETY: PRD OUT OF SCOPE |
| 24 | Plain-language insights | The weekly summary in plain words, with the comparison it's based on | Same | Weekly summary | `ReportsTab.tsx` | ENHANCED-EXISTING |
| 25 | Weekly digest card | Last 7 days vs the 7 before | Same | Same | `ReportsTab.tsx`, `spending_screen.dart` | PARTIAL-WITH-BLOCKER: no acknowledgement or preference stored |
| 26 | Merchant rules | Category picked from the merchant; rules are kept in this browser only (`localStorage`), not synced | Same (that browser) | Not built | `categoryRules.ts`; `check:categoryrules` | ENHANCED-EXISTING (browser-local, said so) |
| 27 | CSV import | Statement import with column mapping, preview, duplicates and per-row category; spending and income kept apart | Same | Not built | `BatchCsvImportModal.tsx`, `statementCsv.ts`, `/api/expenses/batch`; `check:statement` | ENHANCED-EXISTING |
| 28 | Receipt OCR | On-device in the browser (Tesseract), fields confirmed before saving | Same | Not built | `ReceiptScannerModal.tsx`, `lib/ocr.ts`; `check:scan` | DEFERRED-FOR-SAFETY (Flutter): a native OCR library is a new dependency, which needs the owner's approval |
| 29 | Local-first encrypted offline | Not built | Not built | Not built | `architecture-and-migrations.md` § Offline (design only) | DEFERRED-FOR-SAFETY: design only by decision |

## Already done, deliberately not rebuilt

Remittances (with status change and delete), rate targets, subscription check-ins and charges, the salary plan, the
payoff estimate with the rollover fix, IOU drafts and the weekly summary were live before this pass and were kept as
they are. This pass added: #6 by date, #16 cancel-by editing, #20/#21 shared payoff rules on Flutter with interest, and
the shared test cases (`apps/web/src/lib/financeVectors.json`).

## Cashflow's tabs

Cashflow keeps its 11 tabs and their routes. The five areas map onto them: Money (Home, Transactions, Accounts,
Remittances), Planning (Planning, Goals), Bills (Subscriptions, Scheduled), Debt (Loans), Insights (Budgets, All
spending). No tab was added, removed or renamed.
