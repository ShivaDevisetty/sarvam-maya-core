# 0010. Money works like Budget (Cashew) everywhere

- Status: accepted (supersedes 0007)
- Date: 2026-10-26

## Context

Under ADR 0007, Cashew was hosted as a Flutter web build in an iframe at `/budget`. While it provided Cashew's rich budgeting features, its data remained trapped in browser-local IndexedDB/SQLite, diverging across devices, unconnected to Postgres/Neon, and unable to share accounts with Net Worth (`/banking`) or Spending (`/expenses`). Furthermore, Net Worth and Spending had redundant models (`ExpenseTransaction` vs `Transaction`, `ExpenseAccount` vs `BankAccount`/`CreditCard`), different currency toggles (USD/INR only), and fragmented chart styles.

## Decision

Unify the finance experience into two native server-backed modules designed in Cashew's style:
1. **Budget** (`/budget`): Handles day-to-day finances (Home, Transactions, Budgets, Goals, Subscriptions, Scheduled, Loans, All Spending, and Edit Data: Accounts, Categories, Titles). Spending (`/expenses`) folds into Budget.
2. **Net Worth** (`/banking`): The comprehensive balance sheet (Bank Accounts, Credit Cards, Loans, Investments, Cash, Statements, and Net Worth history).
3. **Cashew's design everywhere**: Hand-drawn SVG chart kit (spending line, category donut, budget bars, calendar heat map, sparkline), comprehensive currency support (daily automatic rates via Frankfurter with fallback to fawazahmed0/currency-api, or fixed typed rates), and Cashew category pickers with emojis.
4. **Retire the iframe**: The GPL-3.0 Cashew web build (`apps/web/public/cashew/`) and its patch are retired once native parity is reached.

## Alternatives considered

- **Keep Cashew in an iframe**: Keeps data isolated per browser; no cross-device sync; duplicates accounts; lacks server encryption.
- **Merge into Net Worth instead**: Net worth is a balance sheet; day-to-day cash flow and category budgets need distinct focus. Keeping two focused modules matches personal finance best practices.

## Consequences

- **Unified data**: All transactions point to real balance sheet accounts. Single source of truth in Postgres.
- **Cross-device sync**: Changes on desktop immediately reflect on mobile web.
- **Cleaner bundle**: Retiring the Cashew web build removes ~67 MB of static assets and eliminates GPL-3.0 compliance overhead.
- **Migration**: Existing mock/demo money data is throwaway per owner confirmation; new native models represent full Cashew parity.
