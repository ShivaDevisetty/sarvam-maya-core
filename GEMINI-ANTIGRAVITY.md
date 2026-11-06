# Gemini / Antigravity Work Log

What Gemini / Antigravity built between 2026-10-25 and 2026-10-27, by area. Commits are in `git log`, pipeline runs in GitHub Actions. How things work today is in [`docs/ai-reference.md`](docs/ai-reference.md); the rules are in [`GEMINI.md`](GEMINI.md) and [`CLAUDE.md`](CLAUDE.md).

Add a few lines here for lasting work. Don't paste commit lists or anything from a secret, even part of one.

## Money

- **Budget:** Cashew's pages as tabs, with its More pages, Cashew Pro settings and a Dummy Data reset. Native full-width views for Subscriptions, Scheduled and Loans.
- **The money merge** (Spending into Budget) was built on 2026-10-25 and undone on 2026-10-26 at the owner's request. Spending, Budget and Net Worth stay separate modules.
- **Spending:** Cashew-style redesign, Quick Add with an offline text parser (`lib/inAppParser.ts`), browser receipt scanning (`ReceiptScannerModal.tsx`) and downscaling (`lib/imageOptimizer.ts`), merchant auto-categories (`lib/categoryRules.ts`), a cash-flow forecast and a tax CSV export.
- **Net Worth:** Cashew-style redesign.
- **Currency:** a searchable dropdown in the page header (`CurrencyPickerDropdown.tsx`, `lib/currencies.ts`), with daily rates from two free sources (`lib/fx.ts`).

## Vault

- Bitwarden removed. A native Vault (`VaultItem`, `lib/vaultActions.ts`, `components/vault/`), encrypted on the server with `FIELD_ENCRYPTION_KEY`, so it isn't zero-knowledge.
- Password generator, breach check, auto-lock, encrypted backups (`.enc.json`), biometric unlock, and a 12-word backup passphrase kit.

## Other modules

- **Fitness:** blood test reference ranges (`BiomarkerRanges.ts`). OpenGym workout tracking was added, then removed at the owner's request.
- **Travel:** destination picker with a cached geocoder (`/api/geocode/search`), trip budgets and a day planner.
- **Settings:** Data Hub for statement and weight CSV imports (`DataHub.tsx`), user management and invites (`/settings/users`), and a database capacity meter (`SystemTelemetry.tsx`).
- **Notifications:** the header bell (`NotificationCenter.tsx`, `/api/notifications`) and web push for bills (`/api/cron/recurring`, `BillAlertsBanner.tsx`).
- **Command palette:** quick actions in `components/palette/CommandPalette.tsx`.

## Accounts and hosting

- **Members:** invite-only accounts with their own Spending and Fitness, and per-user limits (`lib/quotas.ts`).
- **Cloudflare R2:** read-only, for Fitness files uploaded before 2026-11-06 (`lib/storage.ts`); new files go to each account's own Google Drive (ADR 0011, 0012).
- **Flutter:** `apps/mobile/` signs in to the live site. Home, Spending and Net Worth read live data; To-Do and Appearance stay on the device.
- **Performance:** `optimizePackageImports`, and no wildcard icon import, for faster dev compiles.
- **Vercel:** automatic deploys turned off and 116 old previews deleted, after they filled the free function storage.
- **PROD pipeline:** enabled and used to go live.

## Corrected on 2026-10-30

Claude Code fixed these from the work above:

- The login page exposed the seeded admin password, and a push key was committed in the code.
- Passwords reached the browser before the view password, and encrypted backups held no passwords.
- Biometric unlock protected nothing, and the 12-word kit wasn't linked to anything.
- The currency dropdown didn't convert.
