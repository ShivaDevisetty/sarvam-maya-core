# Proposed cleanup plan, 22 Nov 2026

From [2026-11-22-unused-code-audit.md](2026-11-22-unused-code-audit.md). Nothing here has been done; each batch needs
the owner's go-ahead. It removes dead and risky code, fills the one real gap, and leaves every useful future feature
in place or behind a decision. Numbers in brackets are the audit's findings.

## Ground rules

- One batch, one commit, one review record. No mixing with feature work.
- Before deleting a file, check that it still has no caller: `npm run knip`, plus a grep for its path and export names,
  including `vaultApi("/…")` and the storage `api("/…")` helpers.
- Each batch runs these checks:
  - `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`
  - `npm run check:all`
  - `npm run build`
  - `git diff --check`
  - `flutter analyze` when `apps/mobile` changes
- Removing an API route: say so in `docs/security.md`'s attack-surface list and `docs/test-plan.md` where listed, and
  run `module-audit` and `access-audit`.
- No schema change and no migration in any batch below.
- A release goes through `prod.yml` as usual. Batches 1–3 change no visible behaviour and can ship together.

## Batch 1: remove the risky and the trivially dead (owner: Claude Code, after approval)

| Remove | Why | Evidence to re-check first |
|---|---|---|
| `apps/web/src/lib/vault/webauthn.ts` [1] | Kept the master password in `localStorage` under a key the browser derives; replaced by `lib/webauthnVault.ts` | No importer; `webauthnVault.ts` clears its storage keys |
| `apps/web/src/lib/imageProcessing.ts` [13] | Wrapper nobody calls; `lib/ocr.ts` imports `imageOptimizer` directly | No importer |
| `apps/web/src/components/layout/PageHeader.tsx` [18] | Re-export shim; pages import `@/components/ui/PageHeader` | No importer of `components/layout/PageHeader` |

Done when the files are gone, all checks pass, and `npm run knip` no longer lists them. Risk: none at runtime.
Reviews: `module-audit`.

## Batch 2: retire the dormant routes (owner: Claude Code, after approval)

| Remove | Why |
|---|---|
| `app/api/vault/generate/route.ts` [5] | Passwords are generated in the browser |
| `app/api/vault/password-strength/route.ts` [5] | Scored in the browser; the route invites sending a password to the server |
| `app/api/vault/sync/route.ts` [5] | Vaultwarden leftover; only writes a log row |
| `app/api/vault/notices/route.ts` [5] | Returns a constant; superseded by Batch 4's decision |
| `app/api/storage/presigned/route.ts` [6] | Duplicate path to R2; Fitness documents redirect on their own |

- Update `docs/security.md` (attack surface) and the activity names in `components/vault/api.ts` only if "sync" is
  listed there.
- Verify:
  - Each path answers 404 on the next PROD build.
  - The Vault's show, copy, change, export and lock still work. The CI smoke test covers sign-in and the Vault status.
- Reviews: `module-audit` and `access-audit` (the attack surface shrinks).

## Batch 3: tidy dormant UI and docs (owner: Claude Code, after approval)

| Change | Why |
|---|---|
| Remove `components/ui/CurrencySelect.tsx`, `CategoryPicker.tsx`, `IconChip.tsx` [17] | Superseded by `CurrencyPickerDropdown`, `IconPicker`, `LookBadge` |
| Remove `components/grafana/` [9], or keep it with a note | Unused since 26 Oct; `components/ui/charts` covers it |
| `docs/ai-reference.md`: drop the Grafana and `IconChip` claims [9][17] | They describe code no page uses |
| `currencies.ts`: one name for the map (`CURRENCY_MAP`), update `currency.check.ts` [25] | Duplicate export |
| `package.json`: add `sharp` as a devDependency [23] | `prisma/demoData.ts` and `scripts/make-splash.mjs` import it; today it's only there through `next` |

Removing Grafana also lowers `scripts/token-baseline.json` (run `npm run check:tokens -- --write`).
Reviews: `design-review` for the UI files, `module-audit`.

## Batch 4: decisions, then small features (owner: User decides, Claude Code builds)

| Item | Options | Recommendation |
|---|---|---|
| View password screen [3] | Add a "View password" card to Settings › Security (set, change with the current one, show when it's locked) using `/api/vault/view-password` | **Build it.** It's the only way to rotate the view password, and a fresh setup can't use the Vault without it |
| Monthly Vault export reminder [4] | (a) Wire `lib/vault/export.ts`'s `exportDue()` into `GET /api/vault/export`; (b) drop the reminder note and the helper | (a): a small backup safety net |
| Two add-transaction forms [16] | (a) "Add transaction" opens the quick-add drawer, and `AddTransactionTab` becomes "Import statement" only; (b) keep both | (a): one form to keep right |
| Custom category rules [14] | (a) A rules screen with rules stored in Neon per account; (b) drop the three `localStorage` functions | Decide with the Cashflow roadmap; until then leave them |
| `toggleVaultFavorite` [20] | (a) Build favourites in the Vault list; (b) remove it | (b) unless favourites are wanted |
| Phone app scope [24] | Keep growing the phone app, or keep it a companion | Decide, then update `docs/prd.md` (it still says the client is frozen) |

Each built item goes through `/plan-review` first, then the usual reviews (`design-review`, `break-ui`, `module-audit`;
`access-audit` for the view-password card) and a test-plan line.

## Batch 5: legacy, once its data is gone (owner: Joint)

| Item | When | Then |
|---|---|---|
| `lib/storage.ts` and the `R2_*` env vars [7] | After the launch-checklist item "Old Fitness files on R2" moves the objects to Drive | Remove the module, the R2 branch in `api/fitness/documents/[id]`, and the variables from `.env.example`, `docs/deploy.md` and Vercel |
| The 23 LOCAL file records [8] | Decide: mark them missing, or delete their rows | A one-off script with a Neon restore point first; the LOCAL backend stays for CI |
| `/api/banking/legacy-transactions` and `WealthBridge` [22] | When no account has old Wealth transactions (a read-only count on Neon) | Remove both |

Nothing in Batch 5 runs against Neon without the owner's approval and a restore point (CLAUDE.md).

## Keep, no action

- `lib/webauthnVault.ts` [2].
- Demo mode (`DEMO_LIVE = false`) [10].
- `CashFlowForecastCard` [11].
- Receipt OCR and `lib/imageOptimizer.ts` [12].
- `SpendingHeatMap` [19], as a possible calendar view.
- `generateBlindIndex` [20], if encrypted search is planned; check its salt handling before any use.
- Redirect pages and old-link ids [21].
- `@tesseract.js-data/eng` and `vercel` [23].
- The 113 internal exports [25].

## Order and size

1. **Batches 1 and 2:** one release, about 8 files removed and no visible change.
2. **Batch 3:** next, with the doc fixes.
3. **Batch 4:** one decision at a time. The view-password card comes first, because it's the only functional gap.
4. **Batch 5:** follows the R2 and old-data work in `docs/launch-checklist.md`.

The P0 items in `docs/pending.md` (restore test due 2 Dec 2026, credential rotations) aren't affected by this plan and
stay first.
