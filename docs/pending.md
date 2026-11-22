# Pending work

The one backlog for everything parked while the web and phone UI/UX work is under way. Each item has a status (not
started, planned, built, done) and the date its status was last checked. Section A doesn't wait for the UI work;
CLAUDE.md asks for any of its items due within 14 days to be raised before work starts.

## A. Deadline or safety

| Item | Status | Due | Last checked | Notes |
|---|---|---|---|---|
| `restore_reader` Neon role and the `NEON_RESTORE_READER_URL` repository secret | planned | before 2 Dec 2026 | 22 Nov 2026 | The monthly restore test (`restore-test.yml`, on the 2nd) stops at its first step without the secret, and never falls back to the owner's URL. On 13 Nov the secret was in neither the repository nor any environment; whether the role exists wasn't checked (the Neon connector needs signing in). Steps: `docs/deploy.md`, section 5 (the role in the Neon SQL Editor, then the secret). `restore-reminder.yml` opens an issue on 25 Nov if the secret is still missing. On 22 Nov the secret was still missing, the last two `restore-test.yml` runs had failed (7 and 9 Nov), and no restore has been done (launch checklist). |
| Release prerequisites still open (production deployed without them) | not started | before the next release | 22 Nov 2026 | Releases `d3c5206` and `67f2fb6` went to production on 22 Nov at the owner's instruction with these unresolved; deploying didn't satisfy them. 1) A backup restored successfully (`restore-test.yml` passing, after the `restore_reader` row above). 2) The admin password changed (Settings › Security). 3) New VAPID keys (`npx web-push generate-vapid-keys`, set on Vercel; the old key was committed to git). Details in `docs/launch-checklist.md`. Check and raise all three before any PROD run. Checked again 22 Nov (no secret values read): the restore test still failing and `NEON_RESTORE_READER_URL` still missing; the Neon password reset (checklist item) not evidenced; the live VAPID public key can't be read without signing in. Monitor's "The admin can sign in" step skips and still passes when `MONITOR_ADMIN_EMAIL` and `MONITOR_ADMIN_PASSWORD` aren't set (its log on 22 Nov: "Sign-in check skipped"), and neither is set, so it proves nothing about the admin password: set both with the new password after the change, and the next Monitor run checks it. |
| Neon `dev` branch: keep it, compare it later | planned | none | 13 Nov 2026 | Never reset or delete it. The DEV pipeline stopped on 5 Nov, before the two migrations that deleted transactions on production (`20261107000100_purge_sample_transactions`, `20261108000000_purge_seed_transactions`), so `dev` should still hold those rows as they were. Steps below. |
| Vault: no banking, email or Google passwords | planned | until Vault release 2 is done | 13 Nov 2026 | A rule, in force now. Entries saved before the browser key are still sealed with the server's key until 2a's move runs, and the Vault isn't zero-knowledge until 2b. |

### Comparing `dev` with production

These steps come from the two purge migrations; the earlier report that listed them couldn't be found. Everything here is
read only, and nothing runs against either branch without asking first.

1. On each branch, list the transactions per owner: `SELECT "userId", count(*) FROM expense_transactions GROUP BY 1`, and
   the ids with type, description, merchant, amount, currency and account name.
2. Take the rows that are on `dev` but not on production.
3. Set aside the ones the migrations meant to delete: those tagged `sample`, and those matching one of the 25 seed rows
   listed in `20261108000000_purge_seed_transactions/migration.sql`.
4. Anything left is a real transaction that went missing. List it for the owner; restoring it on production needs their
   approval and a Neon restore point first.

## B. After the UI work

| Item | Status | Last checked | Notes |
|---|---|---|---|
| Vault release 2a, the move | built | 13 Nov 2026 | Commit 27aa9f7 on `feat/sarvam-maya-core`; the web stages passed by hand (run 42864762789). Not on `main` and not live. Next: the owner confirms the 77c5f45 batch (live since 10 Nov) on both phones, then `main` and PROD, then the move itself (checklist below). |
| Vault release 2b | planned | 13 Nov 2026 | Imports sealed in the browser, the server refusing format 1, the zero-knowledge wording in the docs, then delete the plaintext export kept for the move. |
| Content-Security-Policy, enforced | not started | 13 Nov 2026 | Report-only now (`next.config.js`). Open every module with the browser console open, fix what it reports, then switch to enforced. Security finding 10 (inline scripts) stays open after that. |
| Dependabot pull requests | not started | 13 Nov 2026 | #1 `actions/cache` 4 to 6, #2 `actions/setup-node` 4 to 7, #3 `actions/checkout` 4 to 7. Merge each once its CI passes. |
| Security Lows | not started | 13 Nov 2026 | Findings 5, 6, 7, 8, 10 and 14 in `docs/security.md`. |
| Error-log Lows | not started | 13 Nov 2026 | Findings 15 and 16 in `docs/security.md`. |
| Vercel CLI advisories | not started | 13 Nov 2026 | Its own dependencies carry known advisories (finding 14); they stay until `vercel` is updated in `package.json`. |
| `dev.yml` still uses `npx` | not started | 13 Nov 2026 | `npx prisma` and `npx --yes vercel@63.1.2` in `.github/workflows/dev.yml`. DEV is disabled. |
| Reminders: Web Push only, or a Telegram bot too | not started | 13 Nov 2026 | A decision. Not WhatsApp or OpenWA. |
| Retire the Flutter app | dropped | 17 Nov 2026 | Not retiring: the owner's choice on 17 Nov is the Flutter app for Android and the installed web app (PWA) for iPhone. `/api/storage/drive/ticket` stays for it. |
| Android app: next improvements | not started | 17 Nov 2026 | Proposed on 17 Nov, none picked yet. (1) Stay signed in: keep the session in Android's encrypted storage (`flutter_secure_storage`, one new package); signing out wipes it. (2) When the site answers 401, say the session ended and go to sign-in instead of quietly showing sample data. (3) One release signing key as GitHub secrets, so a new APK installs over the old one (today each build has its own debug key: uninstall first). (4) The phone bar has 6 tabs; Material suggests 3 to 5 (for example 4 plus More). Builds: Actions › Build Android APK (`docs/deploy.md` §3a-1). |
| Freepik pictures | not started | 13 Nov 2026 | Sarvix's category pictures (`apps/mobile/README.md`). Replace them only if the repository ever goes public. |
| Architecture pass (optional) | not started | 13 Nov 2026 | An improve-codebase-architecture review. |

### Running the move (2a), once it's live

1. Use a laptop on a steady connection, signed in as the admin, with one vault tab. Don't run key rotation at the same time.
2. Open the Vault and unlock it. The card "Move N entries to your browser's key" shows only while older entries remain;
   note N, and two or three of those entries to check afterwards.
3. Export first: **Export a backup**, **Encrypted backup**, a passphrase, download. Check the file isn't empty and keep
   the passphrase apart from it.
4. Tick that the backup is done, enter the master password and press **Move N entries**. Keep the tab open until it
   finishes. Five wrong master passwords lock the vault for 5 minutes.
5. The result: "each one opens to the same secret" means done. "Changed during the move": run it again. "Couldn't be
   opened with the server's key": those entries are untouched; report them and don't delete them. "Didn't check out":
   stop, don't edit those entries, restore them from the export. "The move stopped": what was moved is safe; run it again.
6. Reload: the card is gone. Show and copy the passwords of the entries noted in step 2, check their notes and address,
   lock, unlock and check again, on the phone too.
7. Keep the export until 2b is done, then delete it.

## C. Part of the UI work

These move into the UI plan.

| Item | Status | Last checked | Notes |
|---|---|---|---|
| Phone test checklist on iPhone and Android | Android done | 17 Nov 2026 | Android (the Flutter APK from run 44141937759, on the owner's phone, 17 Nov): the Sarvix icon and name, a wrong password stays on sign-in with its reason, the real sign-in shows live data, back goes to Home then leaves, Sign out under Appearance, sample data. iPhone (the installed web app) still to do, including the update prompt and alerts after Add to Home Screen. |
| The remaining ~25 dialogs as phone sheets | not started | 13 Nov 2026 | `components/ui/Sheet.tsx` is the pattern. |
| The remaining phone and money-display Lows | not started | 13 Nov 2026 | |
| Space backgrounds and the dashboard intro | not started | 13 Nov 2026 | Canvas 2D. |
