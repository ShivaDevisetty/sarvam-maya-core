# 0021. Cashflow and Wealth: one place for daily money, one for the balance sheet

- Status: accepted
- Date: 2026-11-15

## Context

Budget (`/budget`) and Net Worth (`/banking`) overlapped:

- two account lists, one typed in Net Worth and one worked out from transactions in Budget, so the same bank could show two balances;
- two transaction ledgers, Net Worth's `transactions` table with free-text categories and Budget's `expense_transactions`;
- Loans and Owed & lent on both pages;
- Net Worth in an older look, with 96 fixed colour classes.

A clickable preview of the plan was approved; its extra features (splits, refunds, property and a debt planner) were left out.

## Decision

- **Names.** Budget is called **Cashflow** and Net Worth **Wealth**, in the sidebar, the phone bar, page titles, breadcrumbs, the browser tab, search, the command palette, Home's cards, Settings › Records and the Flutter app.
  - The addresses stay `/budget` and `/banking`, for bookmarks, the app and the routes. `/cashflow` and `/wealth` redirect there.
  - Drive folder names don't change.
- **Wealth without duplicates.**
  - Wealth's Transactions tab is gone. Its USD and INR rows move into Cashflow through `POST /api/banking/legacy-transactions`, in one database transaction: categories are matched by name and direction, or created under a name no other category has (`lib/wealthCore.ts`); an account is picked per currency; the old rows are removed first, so a second move at the same time rolls back. Income, deposits and refunds arrive as income; expenses, withdrawals and transfers as spending, a transfer marked in its note. Rows in other currencies can't move (Cashflow keeps USD and INR); the move card lists them to delete. Dropping the table is a separate, later, data-losing release, once it's empty.
  - Loans and Owed & lent open Cashflow › Loans from link cards. Wealth's own Owed & lent view (`CashflowView`) is removed.
  - Loan agreements and proof stay with each loan (ADR 0020).
- **Accounts bridge.** A Cashflow bank, cash, savings or credit account can be switched to "Include in Wealth" (`expense_accounts.includeInWealth`); investment and loan accounts can't, since they'd count as cash.
  - It may name the typed Wealth account or card it replaces (`wealthLinkRef`, `accounts:<id>` or `cards:<id>`, same currency and kind; checked on the server).
  - Wealth's Overview, its Bank accounts and Credit cards tabs and its monthly snapshots count included accounts live (`lib/wealthLive.ts`, `GET /api/banking/live`): bank, cash and savings accounts as liquid cash, credit accounts as money owed.
  - Snapshots record them as `cashflow:<id>`, and a linked typed record drops out of the current month. Only the admin has Wealth, so only the admin's account cards show the switch, with the role passed from the server.
- **Look.** Wealth's components use the theme tokens (`text-muted`, `text-income`, `text-expense`, the tints) instead of fixed grey, emerald, red and rose classes.

## Alternatives considered

- **Renaming the addresses too:** this would break bookmarks, notifications and the phone app for no gain. Redirects cover the new names.
- **Replacing typed accounts outright:** banks with no logged transactions would vanish from net worth. Linking keeps both.
- **Dropping the old table in the same release as the move:** a failed or skipped move would lose data. Keeping the table until the move is confirmed is safer.

## Consequences

- The net-worth line moves once in the month an account goes live: a live balance replaces a typed one.
- The phone app shows the new names after it's rebuilt.
- To do later: drop `transactions` and its section config once it's empty (`approve_destructive`).
