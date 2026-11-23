# Sarvix Finance Gate 2 capability matrix

This matrix preserves the original 29 feature IDs. “Enhanced” and “partial” are
implementation classifications, not production-release approval. Database-backed
and runtime-unverified work is not represented as complete merely because the web
build or a pure calculation check passes. Validation evidence is consolidated in
[integration-test-matrix.md](./integration-test-matrix.md).

Statuses use the master prompt vocabulary: **COMPLETED**, **ENHANCED-EXISTING**, **PARTIAL-WITH-BLOCKER**, and **DEFERRED-FOR-SAFETY**. No status means production persistence is active until the migration is applied through the approved pipeline.

| ID | Feature | Existing functionality reused | Web | Flutter | Tests | Migration | Missing / blocker | Final classification |
|---:|---|---|---|---|---|---|---|---|
| 1 | USD and INR tracking | Cashflow account/transaction APIs | Native amounts remain grouped by currency | Existing Cashflow/Wealth native amounts | currency, budget, Flutter suite | None | No other-currency UI expansion | ENHANCED-EXISTING |
| 2 | FX display and conversion | `useFx`, `/api/fx`, Wealth | Rate, as-of and stale provenance | On-demand converted net-worth display with stale/current provenance | currency checks; Flutter suite | None | Historical/manual provider controls remain limited | ENHANCED-EXISTING |
| 3 | Send-money-home ledger | New `/api/finance/remittances` | Manual create plus on-demand history/status dialog | TypeScript/build; API auth pending CI; focused Flutter API test; full Flutter suite | `20261122120000_finance_gate2_tracking` | Migration unapplied; YTD/history aggregation remains limited | PARTIAL-WITH-BLOCKER |
| 4 | Historical rate/transfer comparisons and thresholds | Existing FX response | User-defined USD/INR threshold records; current rate provenance/stale state | Not implemented | FX baseline only | `FxThreshold` prepared | Historical provider series still unavailable; migration unapplied | PARTIAL-WITH-BLOCKER |
| 5 | Converted net worth | Wealth live Cashflow bridge | Existing converted totals | On-demand USD conversion grouped by source currency | wealth/currency checks; Flutter suite | None | No multi-currency historical chart | ENHANCED-EXISTING |
| 6 | Can I afford it? | Planning core and Cashflow records | Amount, safe balance and result | Live amount input in Cashflow | planning/finance math | None | Date-specific projection not yet exposed | ENHANCED-EXISTING |
| 7 | Safe-to-spend | Scheduled bills, subscriptions, account summary | Obligation-aware 7-day calculation | Live subscription-aware calculation | planning checks | None | Salary schedule and buffer controls | ENHANCED-EXISTING |
| 8 | Savings-goal purchase scenario | Existing SavingsGoal | Purchase impact, delay and insufficient-input state | Cashflow planning dialog estimates delay from observed savings and a dated USD goal | finance math; Flutter suite | None | Native estimate uses observed savings; no date-specific amortization | PARTIAL-WITH-BLOCKER |
| 9 | Salary-day planner | Existing income/obligation data and `User.preferences` | Authenticated account-owned payday/allocation plan with next-payday and validation | Native editor uses the same authenticated planning API | planning, planning-preferences, Flutter API/full suite, build/type | None; stored in existing per-user preferences JSON | UI exposes one active plan; irregular-pay schedules and native delete remain | PARTIAL-WITH-BLOCKER |
| 10 | Trip-mode budget | Existing Trips, transaction tags and export API | Planning shows planned envelope, same-currency tagged actuals and remaining/over-budget amount without copying transactions | No native trip API/workflow; planning card explains existing Goals/Trips ownership | planning/build checks; Flutter suite | Existing Trip notes metadata | Category rollups, conversion provenance and native parity | PARTIAL-WITH-BLOCKER |
| 11 | Annual/festival sinking funds | Goals and dated records | Dated goals show remaining amount and monthly contribution need | Native planning card summarizes that dated Goals are the fund source | finance math; build/type; Flutter suite | Existing Goals | Dedicated fund CRUD and native contribution workflow | PARTIAL-WITH-BLOCKER |
| 12 | Obligation-aware forecast | Existing `CashFlowForecastCard` | Explicit planning mode beside baseline | Subscription-only planning mode | planning checks/build | None | Income recurrence and missing-input detail | ENHANCED-EXISTING |
| 13 | Unified financial calendar | Calendar layers and source IDs | Existing web Calendar integration | No Calendar destination by design | calendar checks | None | Flutter truthful web link/summary | ENHANCED-EXISTING |
| 14 | Subscription price-change detection | Subscription records | Manual actual-charge history and latest-vs-previous alert | Not implemented | Schema/build; route auth | `SubscriptionCharge` prepared | Migration unapplied; imported-charge automation absent | PARTIAL-WITH-BLOCKER |
| 15 | Manual usage check-in | Subscription records | Manual check-in and last-used note | Native manual check-in with authenticated PATCH; no external usage inspection | TypeScript/build; focused Flutter API test; full Flutter suite | Subscription columns prepared | Cancel/pause editing remains incomplete | PARTIAL-WITH-BLOCKER |
| 16 | Cancel-by workflow | Subscription records | Cancel-by, URL and link display | Not implemented | TypeScript/build | Subscription columns prepared | Edit form and workflow status | PARTIAL-WITH-BLOCKER |
| 17 | Derived pause suggestions | Bills/subscriptions | Manual review suggestion for stale/no check-in usage | Not implemented | Build/type | No | Heuristic only until migration/history is active | PARTIAL-WITH-BLOCKER |
| 18 | Loans, IOUs and interest | Existing LoansTab and schedules | Preserved and reused | On-demand authenticated loans and IOUs view | budget/interest checks; Flutter suite | None | Native record editing/payments | ENHANCED-EXISTING |
| 19 | Copyable IOU drafts | Existing CashflowEntry | Editable, copyable reminder draft derived from open IOU | Native copyable reminder draft; user initiates sending | Build/type; Flutter suite | No | Native draft editing | PARTIAL-WITH-BLOCKER |
| 20 | Loan payoff simulator | Existing interest schedule | Interactive extra-payment simulation in Loans | Native multi-loan month estimate | Finance math/interest checks; Flutter suite | No | Native detailed amortization breakdown | PARTIAL-WITH-BLOCKER |
| 21 | Snowball vs avalanche | New deterministic debt math | Multi-loan comparison within selected currency | Native multi-loan comparison | Finance math; Flutter suite | No | Native interest-total/date detail | PARTIAL-WITH-BLOCKER |
| 22 | Shared goal buddies | None | Not enabled | Not enabled | Security tests not applicable | Separate architecture | Participant permissions/threat model | DEFERRED-FOR-SAFETY |
| 23 | Family budgets | Existing owner scoping only | Not enabled | Not enabled | Negative cross-user tests required first | Separate architecture | Resource-level permissions and audit | DEFERRED-FOR-SAFETY |
| 24 | Plain-language insights | ReportsTab, summaries, categories | Live weekly summary and comparison | Weekly summary in Cashflow | build/type; Flutter suite | None | More reference-linked insights | ENHANCED-EXISTING |
| 25 | Weekly digest card | Existing transactions and budgets | Live seven-day card | Live seven-day card | build/type; Flutter suite | None | Acknowledgement/preferences | ENHANCED-EXISTING |
| 26 | Merchant rules | `categoryRules.ts`, CSV importer | Existing editable/import path retained | No dedicated rules UI | categoryrules/statement checks | None | Synced rule storage | ENHANCED-EXISTING |
| 27 | CSV import | `BatchCsvImportModal`, `statementCsv`, batch API | Preserved | No mobile importer | statement checks | None | Flutter parity | ENHANCED-EXISTING |
| 28 | Receipt OCR | `ReceiptScannerModal` and client OCR | Preserved | No proven free offline OCR added | scan/photoframe checks | None | Mobile offline OCR verification | ENHANCED-EXISTING |
| 29 | Local-first encrypted offline | Existing server-backed auth/storage only | Not activated | Not activated | None | Separate architecture | Threat model, key lifecycle and conflict protocol required | DEFERRED-FOR-SAFETY |

## Actual destination mapping

- Money & Currencies: web Cashflow Accounts, Transactions and Remittances; Flutter Cashflow/Wealth.
- Planning & Forecasts: web Cashflow › Planning; Flutter Cashflow card. Calendar is not presented as a Flutter destination.
- Bills & Subscriptions: web Cashflow › Subscriptions/Scheduled plus web Calendar; Flutter Cashflow data cards.
- Debt & Shared Money: web Cashflow › Loans; Flutter has no fabricated debt route.
- Insights: web Cashflow › All Spending/Reports; Flutter Cashflow weekly summary.
