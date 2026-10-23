# Claude Code prompt — Banking & Accounts module

This describes the Banking & Accounts module **as it is built today** (commit `85aff6d` on `feat/sarvam-maya-core`, icons updated in `26eb5bc`, then extended with Overview, Cashflow and balance snapshots; see "Later additions" at the end). Use it to rebuild the module, extend it, or check that a change still matches the design. Paste everything below the line into Claude Code from the repo root (`D:\sarvam-maya-core`).

---

The "Banking & Accounts" module under Money already exists. Before changing it, read these files and keep to their structure, naming, auth and error handling:

    app/prisma/schema.prisma                          (BankAccount, CreditCard, Loan, InvestmentAccount, CashHolding, Transaction, FinancialDocument)
    app/src/lib/bankingSections.ts                    (the field config that drives every form, list and validation)
    app/src/lib/bankingServer.ts                      (auth, validation, DTO mapping, document cleanup, reveal limiter)
    app/src/lib/fieldCrypto.ts                        (AES-256-GCM for locked fields)
    app/src/app/api/banking/[section]/route.ts        (generic CRUD for the six record sections)
    app/src/app/api/banking/[section]/[id]/reveal/route.ts
    app/src/app/api/banking/documents/route.ts
    app/src/app/api/banking/documents/[id]/route.ts
    app/src/app/(dashboard)/banking/page.tsx
    app/src/components/banking/SectionView.tsx
    app/src/components/banking/DocumentsPanel.tsx
    docs/adr/0004-banking-locked-fields-encrypted.md

Stack: Next.js App Router + TypeScript + Tailwind + Framer Motion + lucide-react (through `<AppIcon>`), PostgreSQL through Prisma, NextAuth credentials, all in Docker. It must run on sarvam-maya-core without outside services: no bank connections, no aggregators (Plaid and similar), no external API calls.

===============================================================
0. CORE PRINCIPLE
===============================================================
Everything is entered by hand. Nothing connects to a bank. Account, routing and loan numbers are sensitive: they are encrypted before they reach Postgres, never sent to the browser in lists, and only shown after the user re-enters their account password.

Currency is stored per record. Totals are grouped by currency and never converted or summed across currencies.

===============================================================
1. SECTIONS (seven tabs)
===============================================================
One page, `/banking`, with seven tabs as filter pills:

1. Bank Accounts        section key `accounts`      model BankAccount
2. Credit Cards         section key `cards`         model CreditCard
3. Loans                section key `loans`         model Loan
4. Investments          section key `investments`   model InvestmentAccount
5. Cash & Wallet        section key `cash`          model CashHolding
6. Transactions         section key `transactions`  model Transaction
7. Financial Documents  (not a record section; its own API)

Tabs 1-6 are driven entirely by `SECTIONS` in `bankingSections.ts`. To add a field, add it to that config and to the Prisma model plus a migration. The form, list, validation and export follow automatically. Do not write a parallel per-section route or form.

Fields per section (* = required, 🔒 = locked/encrypted):

Bank Accounts
  Bank name*, Account nickname*, Account type* (Checking, Savings, Money Market, CD, Cash account),
  Last 4 digits, Currency*, Current balance* (may be negative), APY/interest rate %, Opened date,
  Bank website (http/https only), Customer service, Account number 🔒, Routing number 🔒, Notes.
  Changing the balance stamps `lastUpdated`.

Credit Cards
  Card name*, Bank/issuer, Last 4 digits, Currency*, Credit limit, Current balance* (amount owed; may be negative),
  APR %, Card expiration (MM/YY), Annual fee, Rewards type, Autopay (Off, Minimum due, Statement balance, Full balance),
  Statement day of month (1-31), Payment due day of month (1-31), Account number 🔒, Notes.
  Derived, never stored: Available credit = limit − balance; Utilization %.

Loans
  Lender*, Loan type* (Mortgage, Auto, Personal, Student, Home equity, Other), Currency*, Original amount,
  Current/remaining balance* (one field; the two meant the same thing), Interest rate %, Monthly payment,
  Start date, End date (not before start), Loan number 🔒, Notes.
  Derived: Remaining term from end date ("3y 4m" / "Ended"); Paid off %.

Investments
  Institution*, Account type* (Brokerage, 401(k), IRA, Roth IRA, HSA, Other), Account nickname, Last 4 digits,
  Currency*, Current value*, Contributions, Cost basis, Beneficiary, Notes.
  Derived: Gain/loss = value − cost basis.

Cash & Wallet
  Name*, Type* (Physical cash, Wallet, Foreign currency, Cash kept at home, Other offline money), Currency*,
  Amount*, Where it is kept, Notes.

Transactions (its own section, not mixed into accounts)
  Type* (Income, Expense, Transfer, Refund, Deposit, Withdrawal), Date*, Amount*, Currency*, Merchant,
  Category (default "Uncategorized"), Account (a link to any record in sections 1-5 the user owns), Notes.
  Receipts are attached as documents of type "receipt".
  Income, Refund and Deposit count as money in; Expense and Withdrawal as money out; Transfer as neither.

Every section: summary tiles per currency, filter pills by its type field, add/edit/delete, and a
per-record "Documents" button. Cards layout for sections 1-5, a row list for Transactions.

===============================================================
2. DATABASE (current shape; do not change without a migration)
===============================================================
Money is Decimal (never Float). Every model has userId with onDelete Cascade and an index on userId.
Locked fields are stored in `<field>Enc` columns (e.g. `accountNumberEnc`, `routingNumberEnc`, `loanNumberEnc`).

Transaction links to an account with `accountRef String?` in the form "<section>:<id>" (for example
"accounts:abc"). It is not a foreign key because it can point at any of five tables. When that record
is deleted, matching transactions have accountRef set to null.

FinancialDocument: docType, title, docDate?, ownerRef? ("<section>:<id>" or null for a general document),
fileName, providerPath (relative to STORAGE_LOCAL_PATH), sizeBytes, mimeType, notes. Kept apart from the
Files module's FileRecord so the Banking permission governs these files, not the Files permission.

Relevant migrations: 20260926000000_bank_account_fields, 20260926010000_banking_sections.

===============================================================
3. SECURITY (non-negotiable)
===============================================================
- Every handler calls getServerSession, then canAccessModule(userId, role, "BANKING", needsWrite),
  with needsWrite true for POST/PATCH/DELETE and uploads. Every query is scoped by userId.
- Never trust an id from the body without confirming the user owns it (records, accountRef, ownerRef).
- Locked fields: AES-256-GCM in lib/fieldCrypto.ts, key `FIELD_ENCRYPTION_KEY` (32 random bytes, base64)
  from .env and docker-compose. Stored as "v1:<iv>:<tag>:<data>". If the key is missing, saving a locked
  field returns 503 rather than storing plain text.
- API responses never include ciphertext. They include a `has<Field>` flag (e.g. hasAccountNumber).
- Leaving a locked field blank on edit keeps the saved value. Sending null explicitly clears it.
- Reveal: POST /api/banking/<section>/<id>/reveal { field, password } checks the account password with
  bcrypt, allows 5 wrong tries per 10 minutes per user (in-memory; resets on restart), logs an activity
  entry without the value, and returns the plain value. The UI shows it for 15 seconds, then hides it.
- Documents: 25 MB max, extensions pdf, png, jpg/jpeg, gif, webp, heic, doc/docx, xls/xlsx, csv, txt, zip.
  No html, svg or scripts. Stored under storage/<userId>/banking/<uuid>-<safe name>. Downloads are
  attachments with an RFC 5987 filename and `X-Content-Type-Options: nosniff`. The path is checked to stay
  inside the storage root.
- Deleting a record also deletes its documents (rows and files) and unlinks its transactions.
- Settings > Data & Backup export includes Banking, with every `*Enc` column stripped.
- Every create/update/delete/reveal/upload writes an ActivityLog row with module "BANKING".
- User1 has no Banking access by default (seed sets BANKING to NONE).

===============================================================
4. API ROUTES
===============================================================
    GET    /api/banking/<section>              list (newest/alphabetical per section, max 500)
    POST   /api/banking/<section>              create
    PATCH  /api/banking/<section>              update by body.id; fields left out are kept
    DELETE /api/banking/<section>?id=          delete (+ its documents, + unlink transactions)
    POST   /api/banking/<section>/<id>/reveal  show one locked field after password check
    GET    /api/banking/documents[?ownerRef=]  list documents (all, or one record's)
    POST   /api/banking/documents              multipart upload: file, docType, title, docDate, ownerRef, notes
    GET    /api/banking/documents/<id>         download
    DELETE /api/banking/documents/<id>         delete row and file

`<section>` is one of accounts, cards, loans, investments, cash, transactions. Anything else is 404.
Validation runs server-side from the same field config: required fields, 3-letter currency codes
(upper-cased), last 4 = exactly 4 digits, MM/YY expiry, day 1-31, percent 0-100 with 3 decimals, money
with 2 decimals below 1e12 (negative only where the field allows it), dates between 1900 and 2200,
select values from their option list. Errors are 400 with a message naming the field.

===============================================================
5. PAGE AND UI
===============================================================
- Header: IconChip `icon="bank"` (mint tint), title, a subtitle saying nothing connects to a bank and
  locked fields are encrypted.
- FilterPills for the seven tabs, with lucide icons in the pills.
- SectionView renders any section from its config: an "Add <singular>" button; a generated form in a
  formSlide panel (3 columns on wide screens, locked fields show a lock and "Saved. Type to replace");
  StatTile summary tiles per currency; type filter pills when more than one type is present; cards or rows;
  derived values and non-empty detail fields; each locked field as "•••• Reveal".
- DocumentsPanel: an upload form (file, type, title, date, notes, and a "Belongs to" picker on the Documents
  tab), a type filter, and a list with download and delete icon buttons.
- Icon-only buttons have aria-labels. Use theme tokens and `components/ui/` (Card, StatTile, FilterPills,
  IconChip) and variants from lib/motion.ts. Icons go through `<AppIcon name="...">` so the Settings >
  Appearance > Icons choice applies.
- Default currency in forms is USD.

===============================================================
6. WIRING AND DOCS
===============================================================
- Sidebar: Money > "Banking & Accounts", route /banking, permissionKey "banking" (nav-config.ts).
- docker-compose passes FIELD_ENCRYPTION_KEY to the app; .env.example documents it.
- docs/deploy.md: the encryption key must be copied to wherever sarvam-maya-core runs, never regenerated (a new key makes the
  migrated values unreadable), and backed up apart from the database. Banking documents move with their files.
- docs/adr/0004 records the encryption decision. Update it if the design changes.
- CI smoke test (.github/workflows/ci.yml): Admin gets 200 on /banking and every
  /api/banking/<section> and /api/banking/documents; User1 gets 403 on /api/banking/accounts and
  /api/banking/documents.

===============================================================
OUT OF SCOPE — do not build
===============================================================
- Bank connections, Plaid or any aggregator, statement import or parsing.
- Currency conversion.
- Real bank logos (the icon system shows concepts only).
- Encrypting the non-locked fields or document files at rest (the sarvam-maya-core host's own storage covers those).
- Sharing Banking data with User1 (that is a permission change the Admin makes).
- Key rotation (no re-encrypt script exists yet; see ADR 0004).

===============================================================
KNOWN LIMITS OF THE CURRENT BUILD
===============================================================
- Uploads are read fully into memory (25 MB cap), and downloads are read whole, not streamed.
- The wrong-password limit for reveal is in memory and resets when the app restarts.
- Documents and non-locked columns are not encrypted at rest.
- Balance history starts the month snapshots began; earlier months are never invented.
- The daily snapshot capture runs on the first /banking visit of the day (no cron), in UTC.

===============================================================
WHEN YOU CHANGE THIS MODULE
===============================================================
1. Change the field config and Prisma model together; create a migration only when the schema changes.
2. Run `npx prisma validate`, `npx prisma generate`, and
   `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` from app/, then `npm run build`.
3. Restart the dashboard-app container (the Windows bind mount does not hot-reload new routes).
4. Test against the running app as Admin and User1: create/edit/delete in each touched section, validation
   errors, that the database stores ciphertext for locked fields, reveal with right and wrong passwords,
   document upload/download/delete, cascade on record delete, and the export having no `Enc` keys.
   Delete your test rows afterwards.
5. Update docs/deploy.md, ADR 0004 and the CI smoke test if services, env vars, routes or
   permissions change.

===============================================================
LATER ADDITIONS (Overview, Cashflow, snapshots)
===============================================================
- Tabs are now: Overview (default), Bank Accounts, Credit Cards, Loans, Investments, Cash & Wallet,
  Transactions, Cashflow, Financial Documents. A page-level $ USD / ₹ INR / Both control drives Overview
  and Cashflow; currencies are never summed.
- BalanceSnapshot (balance_snapshots): one row per record per month for accounts, cards, loans,
  investments and cash, upserted on (userId, recordRef, capturedOn). Written on create/balance change,
  dropped for the current month on delete, and captured in full on the first
  GET /api/banking/snapshots of the day. Cards and loans are liabilities. Migration
  20260928020000_add_balance_snapshots backfilled the current month only.
- Cashflow (cashflow_entries, cashflow_payments): receivables and payables with people. A section in
  bankingSections.ts (generic CRUD) plus POST/DELETE /api/banking/cashflow/<id>/payments[/<pid>].
  settled, outstanding and status (SETTLED > OVERDUE > PARTIAL > DUE_SOON > OPEN) are derived at read
  time. A payment can't exceed the outstanding amount or be dated in the future (one day of slack for
  UTC). A repayment never creates a Transaction; that is deliberate.
- Overview: net-worth hero, owed-to-me / I-owe tiles, the full-width "Portfolio breakdown" card
  (components/charts/StyleChartCard.tsx, six styles, shared with Expenses), a mixed record grid,
  What you owe, Coming up, Cashflow roll-up, Recent documents, Security.
- Chart style per user per module: User.chartStyles, GET/PUT /api/preferences/chart-style.
- CI: Admin 200 and User1 403 on /api/banking/cashflow and /api/banking/snapshots.
