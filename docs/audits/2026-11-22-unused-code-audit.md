# Unused-code audit, 22 Nov 2026

Implemented-but-unused features, unreachable code, unfinished scaffolding and duplicate implementations in `main` at
`b4dddc0`. Read-only: nothing was deleted, refactored, committed or deployed. The proposed changes are in
[2026-11-22-cleanup-plan.md](2026-11-22-cleanup-plan.md).

## Method

- **Knip** (`npm run knip`, `apps/web/knip.json`) as a first list only: 8 unused files, 1 unused dependency, 1 unused
  devDependency, 2 unlisted dependencies, 113 unused exports, 27 unused exported types, 1 duplicate export. Each
  candidate below was checked by hand; three Knip findings turned out to be false positives.
- **Route callers:** all 117 `route.ts` files under `apps/web/src/app/api`, matched against every caller that can reach
  them: the web app (`src`, including the `vaultApi()` and storage `api()` helpers that build paths from a base),
  `apps/mobile/lib`, `scripts/`, `e2e/`, `public/sw.js`, `next.config.js`, `middleware.ts` and `.github/workflows/`.
- **Import graph:** importers of each candidate file, dynamic `import()` included; route entry points
  (`app/**/page.tsx`, `route.ts`) count as roots.
- **Prisma:** every one of the 56 models has at least one query in `src/` (`prisma.<model>`), so no orphan tables.
- **Git history** for when a caller disappeared (`git log -S`).
- Phone app: `flutter analyze` (no issues) and the destinations in `apps/mobile/lib/shell/app_shell.dart`.

Confirmed findings are stated as facts with their evidence; anything inferred says so.

## Classification key

| Class | Meaning |
|---|---|
| ACTIVE | Used by a reachable application path |
| DORMANT | Implemented, no known production caller |
| PARTIAL | Used, but missing intended functionality |
| LEGACY | Kept for compatibility, old links or old data |
| TEST/BUILD ONLY | Needed outside the runtime |
| SAFE REMOVAL CANDIDATE | Evidence supports removal |

## Summary

| # | Candidate | Class | Recommendation |
|---|---|---|---|
| 1 | `lib/vault/webauthn.ts` (older passkey unlock) | SAFE REMOVAL CANDIDATE | REVIEW FOR REMOVAL (first) |
| 2 | `lib/webauthnVault.ts` (current passkey unlock) | ACTIVE | KEEP |
| 3 | View password: `/api/vault/view-password` with no screen | PARTIAL | IMPROVE (high) |
| 4 | Monthly Vault export reminder (`lib/vault/export.ts`, `due: false`) | PARTIAL | IMPROVE or remove the reminder |
| 5 | `/api/vault/generate`, `/password-strength`, `/notices`, `/sync` | DORMANT | REVIEW FOR REMOVAL |
| 6 | `/api/storage/presigned` | DORMANT | REVIEW FOR REMOVAL |
| 7 | `lib/storage.ts` (Cloudflare R2, read-only) | LEGACY | KEEP until R2 is emptied |
| 8 | LOCAL storage backend and its 23 records | LEGACY / TEST | KEEP; DEFER the 23 records |
| 9 | `components/grafana/Grafana.tsx` | DORMANT | REVIEW FOR REMOVAL; fix docs |
| 10 | Demo mode (`lib/demoLive.ts`, `DEMO_LIVE = false`) | DORMANT by switch | KEEP |
| 11 | `CashFlowForecastCard` | ACTIVE | KEEP |
| 12 | Receipt OCR (`lib/ocr.ts`, Tesseract) | ACTIVE | KEEP |
| 13 | `lib/imageProcessing.ts` | SAFE REMOVAL CANDIDATE | REVIEW FOR REMOVAL |
| 14 | Custom category rules (`categoryRules.ts` localStorage functions) | PARTIAL | DEFER |
| 15 | `inAppParser.tryParseCurrencyConvert` | DORMANT | DEFER |
| 16 | Two add-transaction forms (`QuickAddDrawer`, `AddTransactionTab`) | ACTIVE, duplicate | REVIEW (consolidate) |
| 17 | `CurrencySelect.tsx`, `CategoryPicker.tsx`, `IconChip.tsx` | DORMANT | REVIEW FOR REMOVAL |
| 18 | `components/layout/PageHeader.tsx` (re-export shim) | SAFE REMOVAL CANDIDATE | REVIEW FOR REMOVAL |
| 19 | `SpendingHeatMap` chart | DORMANT | DEFER |
| 20 | `generateBlindIndex`, `toggleVaultFavorite` | DORMANT | DEFER / REVIEW |
| 21 | Redirect pages and old-link ids | LEGACY | KEEP |
| 22 | `/api/banking/legacy-transactions` | LEGACY | KEEP until no old rows |
| 23 | `@tesseract.js-data/eng`, `vercel`, `sharp` | TEST/BUILD ONLY | KEEP; declare `sharp` |
| 24 | Phone app parity | PARTIAL by design | DEFER (owner decision) |
| 25 | 113 unused exports | Mostly internal | No action |

## Findings

### 1. `lib/vault/webauthn.ts`: the older passkey unlock. SAFE REMOVAL CANDIDATE

- **Callers:** none (Knip and grep). Last changed in `d3b95b1` (26 Oct).
- **Purpose:** biometric Vault unlock. After a WebAuthn check it unwraps the **master password**, stored in
  `localStorage` (`smc_vault_bio_vault_pw`) under an AES-GCM key that the browser derives itself (`deriveLocalWrapKey`).
- **Security risk: high if re-connected.** Anything that can read the site's storage (an XSS, a browser extension)
  can derive the same key and recover the master password. The WebAuthn check doesn't protect the secret.
- **Replaced by:** `lib/webauthnVault.ts` (7 Nov, ADR 0014). It seals the vault key with the authenticator's PRF output
  and deletes the old file's storage keys (`LEGACY_SECRET_KEYS`) every time it runs.
- **Future usefulness:** none.
- **Recommendation: REVIEW FOR REMOVAL**, and first: an import by mistake would bring the weak design back.

### 2. `lib/webauthnVault.ts`: the current passkey unlock. ACTIVE

Callers: `components/vault/LockScreen.tsx`, `components/vault/VaultApp.tsx`, `npm run check:webauthn`. **KEEP.**

### 3. View password: route without a screen. PARTIAL

- **Route:** `app/api/vault/view-password/route.ts` (GET for status, PUT to set or change, which needs the current one).
- **Callers today:** none.
  - `/api/vault/status` reports `viewPasswordSet`.
  - The Vault shows "Set your view password… Settings › Profile & Security" (`components/vault/VaultApp.tsx:432`).
  - That panel has no view-password control.
- **When it broke:** the setting screen was in the old `app/src/…/settings` page and was lost in the move to
  `apps/web` (`4771dd6`, 23 Oct). The last caller, `scripts/vault-smoke.mjs`, was dropped on 21 Nov (`50f3294`).
- **Impact:**
  - **Confirmed:** no screen can set or change the view password.
  - **Inferred:** the owner set one before 23 Oct, so show, copy, change and export still work.
  - **Confirmed:** a fresh setup couldn't set one. Show, copy and change of server-sealed entries need it
    (`ActionDialog`, `ExportDialog`), so they'd be blocked.
- **Security risk:** none in the route itself (Vault session, the current password needed to change it). The gap is
  that you can't rotate it.
- **Recommendation: IMPROVE (high priority):** a "View password" card in Settings › Security, calling the existing
  route.

### 4. Monthly Vault export reminder. PARTIAL

- `GET /api/vault/export` returns `due: false` as a constant. `VaultApp.tsx:192` reads it, so "This month's encrypted
  vault export is due" never shows.
- The real rule, a month since the last `monthly-export` activity, sits unused in `lib/vault/export.ts`
  (`exportDue`, `lastExport`, `monthStart`).
- **Security risk:** none. **Future usefulness:** medium, a backup reminder.
- **Recommendation: IMPROVE** (wire `exportDue()` into the route) **or remove the reminder and the helper.** Owner's
  choice.

### 5. Four Vault routes without callers. DORMANT

| Route | What it does | Why dormant | Risk |
|---|---|---|---|
| `/api/vault/generate` | Server-side password generator | The browser generates them itself (`PasswordMeter`, `PasswordGeneratorModal`) | Low |
| `/api/vault/password-strength` | Scores a password sent to the server | The browser scores locally (`scorePassword` in `PasswordMeter.tsx`) | Low to medium: it invites sending a password over the wire for nothing |
| `/api/vault/notices` | Returns `{ exportDue: false }` | No caller; overlaps finding 4 | Low |
| `/api/vault/sync` | Writes a "sync" activity row | Left from the Vaultwarden era; nothing syncs | Low: a signed-in admin can add log rows |

All four came in `d3b95b1` (26 Oct) and check the Vault session. **Recommendation: REVIEW FOR REMOVAL** (smaller attack
surface). Update the smoke test and `docs/test-plan.md` if any is listed.

### 6. `/api/storage/presigned`. DORMANT

- **Callers:** none.
- **Purpose:** a presigned download from Cloudflare R2.
- **Why dormant:** `app/api/fitness/documents/[id]/route.ts` redirects to R2 itself through `lib/storage.ts`, so this
  route is a second way in to the same objects.
- **Security risk:** low (it checks the session and ownership of the key), but it's extra surface.
- **Recommendation: REVIEW FOR REMOVAL.** Also check the CI smoke list.

### 7. `lib/storage.ts` (R2, read-only). LEGACY

Callers: `app/api/fitness/documents/[id]/route.ts` (old Fitness files), `app/api/settings/users/route.ts` (deletes a
removed member's R2 objects), `/api/storage/presigned`. The env vars are in `.env.example` (`R2_*`).
**KEEP** until the launch-checklist item "Old Fitness files on R2" is done; then remove it with the R2 variables.

### 8. LOCAL storage backend. LEGACY / TEST

`lib/storage/backends.ts` (`uploadTarget`, `localPathOf`): files on disk for development and CI. On Vercel there's no
lasting disk, so the 23 LOCAL file records (launch checklist) point at nothing. **KEEP** the backend, since CI's
storage checks use it. **DEFER:** a one-off that marks or migrates the 23 records.

### 9. `components/grafana/Grafana.tsx` (+ `grafana.module.css`). DORMANT

- **Callers:** none since `09f560b` (26 Oct).
- **Purpose:** a no-dependency SVG chart kit (panels, stat, time series, gauge, bar gauge, donut).
- **Stale docs:** `docs/ai-reference.md` (lines 29 and 96) still says the money overviews use it.
- **Raw colours:** `G = { green: "#30A46C", … }`, counted in `scripts/token-baseline.json`.
- **Future usefulness:** low to medium; `components/ui/charts/*` covers the same ground.
- **Recommendation: REVIEW FOR REMOVAL**, and fix the two doc lines either way.

### 10. Demo mode. DORMANT by switch

- `lib/demoLive.ts` has `DEMO_LIVE = false`, off since 21 Nov by the owner's choice, and CLAUDE.md documents it.
- `components/ui/LiveNumber.tsx` (`useDemoTick`, `useDemoValue`, `DemoBadge`) is ACTIVE: 5 users wrap real numbers
  with it.
- **Risk:** none. It only changes what's on screen, never saves anything.
- **Recommendation: KEEP**, as a documented switch.

### 11. `CashFlowForecastCard`. ACTIVE

`components/expenses/CashFlowForecastCard.tsx` ← `ReportsTab` ← `BudgetShell` (Cashflow › All Spending). **KEEP.**

### 12. Receipt OCR. ACTIVE

- **Engine:** `lib/ocr.ts` (Tesseract.js, served from `public/tesseract`, no outside service). It's used by
  `components/ui/ScanButton.tsx` and `components/expenses/ReceiptScannerModal.tsx`, which `QuickAddDrawer` and
  `AddTransactionTab` open.
- **Text to fields:** `lib/scan.ts`.
- **Image preparation:** `lib/imageOptimizer.ts`.
- **Recommendation: KEEP.**

### 13. `lib/imageProcessing.ts`. SAFE REMOVAL CANDIDATE

A 20-line wrapper around `imageOptimizer`. No callers, because `lib/ocr.ts` imports `imageOptimizer` directly.
**REVIEW FOR REMOVAL.**

### 14. Custom category rules. PARTIAL

- **Active:** `lib/categoryRules.ts`'s `matchCategoryRule`, `merchantKey` and `learnMerchantCategories`
  (`AddTransactionTab`, `BatchCsvImportModal`, `ReceiptScannerModal`, `check:categoryrules`).
- **Dormant:** `saveCustomCategoryRules` and `addCustomCategoryRule`, which store custom rules in the browser's
  `localStorage` and have no screen. `getCategoryRules` is not dormant (corrected 22 Nov): `matchCategoryRule` calls it
  to merge custom rules with the defaults. With nothing able to save a custom rule, it returns the defaults in practice.
- **Future usefulness:** medium, "always file X under Y". If built, it belongs in Neon (per account), not
  `localStorage`.
- **Recommendation: DEFER:** decide whether to build a rules screen or drop the three functions.

### 15. `inAppParser.tryParseCurrencyConvert`. DORMANT

`lib/inAppParser.ts` is ACTIVE (`QuickAddDrawer`). Its currency-conversion parser and `DEFAULT_CATEGORY_SET` export
have no callers. **DEFER.**

### 16. Two add-transaction forms. ACTIVE, duplicate

- **`components/budget/QuickAddDrawer.tsx`** (ADR 0019): the + button on every Cashflow tab, plus Goals.
- **`components/expenses/AddTransactionTab.tsx`:** opens from the laptop header's "Add transaction" and "Import
  statement" buttons and the `expense:new` event (`BudgetShell.tsx:68-75`, `186-187`, `257`).
  - It carries the statement import (`StatementDropZone`, `BatchCsvImportModal`) and a second receipt-scan path.
- **Risk:** two forms can drift apart on validation and category rules. The server validates both, and so does the
  category-type invariant (CLAUDE.md).
- **Recommendation: REVIEW:**
  - Point "Add transaction" at the quick-add drawer.
  - Keep `AddTransactionTab` only for statement import, or move import into its own view.
  - Owner's decision before any change.

### 17. `CurrencySelect.tsx`, `CategoryPicker.tsx`, `IconChip.tsx`. DORMANT

| File | Since | Superseded by |
|---|---|---|
| `components/ui/CurrencySelect.tsx` (186 lines) | 25 Oct (`99ee549`) | `CurrencyPickerDropdown` (used by `ui/PageHeader.tsx`) |
| `components/ui/CategoryPicker.tsx` (146 lines) | 25 Oct (`99ee549`) | `IconPicker` (`CategoryEditor`, `LookBadge`) |
| `components/ui/IconChip.tsx` (20 lines) | touched 20 Nov by a rename only | `LookBadge` |

No callers, no security risk. `docs/ai-reference.md` mentions `IconChip`. **REVIEW FOR REMOVAL**, and update the doc
line.

### 18. `components/layout/PageHeader.tsx`. SAFE REMOVAL CANDIDATE

A 6-line re-export of `components/ui/PageHeader` with a `require()` default. No importers; every page imports
`@/components/ui/PageHeader`. **REVIEW FOR REMOVAL.**

### 19. `SpendingHeatMap`. DORMANT

`components/ui/charts/SpendingHeatMap.tsx` is exported from `charts/index.ts` but never rendered. Its siblings
`CategoryPieChart`, `Sparkline` and `BudgetHistoryBarChart` are ACTIVE. **DEFER:** a possible Cashflow calendar view.

### 20. `generateBlindIndex`, `toggleVaultFavorite`. DORMANT

- **`lib/fieldCrypto.ts` `generateBlindIndex`:** searchable hashes of encrypted fields. No caller. The launch
  checklist lists it next to the key fallback. **DEFER:** keep it if encrypted search is planned, and check its salt
  handling before any use.
- **`lib/vaultActions.ts` `toggleVaultFavorite`:** no caller and no favourite screen. **REVIEW FOR REMOVAL** (or
  IMPROVE if favourites are wanted).

### 21. Redirect pages and old-link ids. LEGACY

| Page | Redirects to |
|---|---|
| `/deadlines` | `/tasks?view=scheduled` |
| `/used-repos` | `/settings?section=credits` |
| `/expenses`, `/cashflow` | `/budget` |
| `/wealth` | `/banking` |

`lib/settingsLinks.ts` (the `GONE` ids, with `moreActions.check.ts`) does the same for old Settings links. All are kept
for bookmarks and the phone app. **KEEP.**

### 22. `/api/banking/legacy-transactions`. LEGACY

Called by `components/banking/WealthBridge.tsx` to move retired Wealth transactions into Cashflow (ADR 0021).
**KEEP** until no account has old rows; then **REVIEW FOR REMOVAL** with `WealthBridge`.

### 23. Build-only dependencies (Knip false positives)

| Item | Knip says | Reality |
|---|---|---|
| `@tesseract.js-data/eng` | Unused dependency | `scripts/copy-tesseract.cjs` copies its data in `predev`/`prebuild` |
| `vercel` | Unused devDependency | `.github/workflows/prod.yml` runs it (`apps/web/node_modules/.bin/vercel pull` and `build`) |
| `sharp` | Unlisted | Used by `prisma/demoData.ts` and `scripts/make-splash.mjs`; present only through `next` |

**KEEP** all three. **IMPROVE:** declare `sharp` as a devDependency, so the scripts don't depend on Next's tree.

### 24. Phone app parity. PARTIAL by design

| Web module | Phone (`apps/mobile`) |
|---|---|
| Home (`/dashboard`) | Home (live) |
| To-Do (`/tasks`) | To-Do (live, editable) |
| My Journey | My Journey |
| Cashflow (`/budget`) | Cashflow (reads transactions, budgets, goals) |
| Wealth (`/banking`) | Wealth (members: built from their own Budget accounts; see `docs/pending.md` P2-2) |
| My IDs (`/identity`) | My IDs (read only) |
| Files | Files (read only) |
| Settings › Appearance | Appearance |
| Notes, Calendar, Fitness, Trips, Vault, the rest of Settings, Account | **Not on the phone** |

- **Endpoints:** every address the phone calls exists (`/api/auth/*` through `[...nextauth]`, `/api/budget/subscriptions`
  through `budget/[section]`).
- **Documentation conflict:** `docs/prd.md` says "New Flutter features. The client is frozen", but phases A–F
  (21–22 Nov) added live To-Do, My IDs, Files and biometric unlock with the owner's approval.
- **Recommendation: DEFER:** the owner decides whether the phone keeps growing or stays a companion, then `prd.md` is
  updated.

### 25. Unused exports (113) and types (27)

Mostly constants and types exported for checks or readability and used inside their own file: `SNAP`, `KDF_ITERATIONS`,
`REMINDER_TZ`, the `lucide.tsx` icon set and so on. They're not dead code and need no action.

Two are worth tidying when their files are next touched:
- `currencies.ts` exports the same map twice (`CURRENCY_MAP` and `CURRENCY_DICT`, the latter used only by its check).
- `lib/useFx.ts` exports `loadFx` and `convert`, though only the hook and `total` are imported.

## What isn't dead

- **All 56 Prisma models** are queried from `src/`.
- **Every other API route** has a caller. `/api/vault/key` and `/api/vault/status` looked caller-less to a literal
  search but are reached through `vaultApi("/key")` and `vaultApi("/status")`. `/api/storage/audit`, `/cleanup`,
  `/import`, `/overview` and `/trash` are reached through the storage `api()` helper.
- **Demo mode, the forecast card, receipt OCR, categorization's matching and merchant learning, and the passkey
  unlock** are all reachable.

## Limits

- **Some routes and links are only found at runtime:** route detection is static. A path built at runtime from a
  variable that isn't in a string literal could be missed. The two helpers that do this (`vaultApi`, storage `api()`)
  were resolved by hand.
- **No running stack (CLAUDE.md), so callers weren't checked on a live system:** reachability comes from the code,
  not traffic. No production logs were read.
- **Production data wasn't queried:** "the owner set a view password before 23 Oct" (finding 3) is an inference.
  Checking it would mean reading `vault_view_secrets` on Neon, which this audit didn't do.
