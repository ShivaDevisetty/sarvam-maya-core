# Launch checklist

Everything deliberately left for later, in one place. Tick items off as they're done. Started 2026-10-24.

## When the app is done

Do these together: they all assume the screens and flows have stopped changing.

- [ ] **Change the admin password** in **Settings → Security** for `admin@dashboard.local`. Save the new one in the native Vault (`/vault`) or your encrypted offline backup.
- [ ] **Delete the "Temporary logins" table** from the [README](../README.md#live-site). The old password stays in git history, so changing it is what protects you.
- [ ] **Reset the Neon database password**, because it was pasted into a chat. In the Neon console: Roles → `neondb_owner` → Reset password. Then update `DATABASE_URL` and `DIRECT_URL` on Vercel (and redeploy), the GitHub secret `NEON_DIRECT_URL` if the backup is set up, and your encrypted vault backup.
- [ ] **End-to-end browser tests.** Add Playwright and a few flows: sign in, add a task, tick it done. Run them against the DEV site only, never the live site, and add a CI job. The ECC `e2e-runner` agent and `e2e-testing` skill are parked in `C:\Users\tejad\ecc-backup-2026-10-24` (`agents/`, `skills/`); move them into `.claude/`. CLAUDE.md's "no test framework" rule needs updating to allow Playwright for end-to-end only.
- [ ] **Turn on the daily database backup** (rebuilt 2026-11-07, docs/deploy.md section 5): set Google Drive up in production, connect the admin's Drive, add the GitHub secrets `NEON_DIRECT_URL`, `BACKUP_PASSPHRASE` (new, saved in the native Vault), `FIELD_ENCRYPTION_KEY`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, run it once by hand from Actions, and test a restore on a Neon branch.
- [ ] **Adapt Money → Budget (Cashew) to the app**, if wanted: today it is Cashew with a small patch and the app's look, with its own data in each browser ([ADR 0007](adr/0007-cashew-budget.md)). Options: share Spending's data, keep data on the server so laptop and phone match. Each is a change to Cashew's code (GPL-3.0) and needs its own plan. Until then, Cashew's Settings → Export/Import copies data between devices.
- [ ] **Launch video with `/brag-slim`** ([latent-spaces/brag](https://github.com/latent-spaces/brag), MIT). Install FFmpeg (`winget install Gyan.FFmpeg`), then `npx skills add https://github.com/latent-spaces/brag --skill brag-slim --agent claude-code` and say "let's /brag". Use the local dev app with demo data (`npm run demo`), never the live site, and not letsbrag.app. Put the video at the top of the README.

## Rarely run: test before launch

Paths that normal use and CI's smoke test seldom or never reach, so a break would go unnoticed until the day it matters. Found by reading the code on 2026-11-07; none of this is runtime-verified. Test on the DEV site or a Neon branch, never against live data. Don't delete any of them: each is a fallback something relies on.

- [ ] **Admin recovery** (`src/app/api/recover/route.ts`, `/recover`): only when the admin can't sign in. Needs `ADMIN_RECOVERY_KEY` (32+ characters), compared in constant time and rate limited; refuses everyone when unset. Test on DEV with DEV's own key: a wrong key is refused, repeated tries hit the limit, the right one works.
- [ ] **Restore a backup** (`.github/workflows/backup.yml`, `scripts/backup-to-drive.mjs`, [deploy.md](deploy.md) section 5): backups run daily, but a restore has never been done. Decrypt the newest dump with `BACKUP_PASSPHRASE`, restore it into a new Neon branch and open the app against that branch.
- [ ] **Daily cron** (`src/app/api/cron/daily-runner`, `runRecurring` and `runDaily` in `src/lib/cron.ts`): bill reminders, emptying the Trash after `trashDays` (from each owner's Drive) and clearing old failed sign-ins. A failure shows only in `/api/cron/health` and Settings › System Telemetry. After a day, check both, and that a file trashed longer ago than `trashDays` has left Drive.
- [ ] **Drive access revoked** (`tokenRequest` in `src/lib/storage/googleDrive.ts`): if someone removes the app at myaccount.google.com/permissions, every Drive call fails with "Google sign-in failed". On DEV with a test Google account (by hand, not with the browser tools): revoke it, check that uploads and downloads explain the problem and that reconnecting works.
- [ ] **Encryption key fallback** (`key()` and `generateBlindIndex` in `src/lib/fieldCrypto.ts`): if `FIELD_ENCRYPTION_KEY` is missing or isn't 32 bytes of base64, the key silently comes from `NEXTAUTH_SECRET` (and the blind index from it too without `BLIND_INDEX_SALT`). Then rotating `NEXTAUTH_SECRET` would make Drive connections and locked Banking fields unreadable. Before rotating any secret, confirm on Vercel that `FIELD_ENCRYPTION_KEY` is set and valid. Don't change this code without a re-encryption plan.
- [ ] **The 23 LOCAL file records** (`uploadTarget` and `localPathOf` in `src/lib/storage/backends.ts`): they point at a disk Vercel doesn't have, so opening one fails. Check their names in Files and decide what to keep (re-upload to Drive) or delete.
- [ ] **Old Fitness files on R2** (`createPresignedStorageDownload`, `deleteUserUploads` in `src/lib/storage.ts`): read-only, used only while the `R2_*` variables are set, when an old Fitness file opens or an account is deleted. Open one Fitness file from before 2026-11-06 on the live site.
- [ ] **Neon waking up** (Unverified): the free tier pauses when idle, so the first request after a quiet spell, possibly the cron, is slow. Open the site after a few idle hours, and keep an eye on cron health for timeouts.
- [ ] **Sign-in limit and revoking** (`src/lib/auth.ts`): the failed sign-in limit, and a deactivated or revoked account losing its session on the next request. On DEV with a test member: fail the password until it locks, and deactivate the member while they're signed in elsewhere.
- [ ] **Map lookups** (`src/lib/geocode.ts`, `src/app/api/geocode/route.ts`): without `NOMINATIM_USER_AGENT` they identify as a placeholder (`sarvam-maya-core`, or an address at the `sarvam.local` test domain), and Nominatim's policy asks for a real contact. Check that it's set on Vercel.
- [ ] **DEV database guard** (`scripts/dev-db-guard.mjs`): runs only in the DEV pipeline, which is paused, so it protects nothing now. When DEV comes back, check it stops a run pointed at production.
- [ ] **`scripts/vault-smoke.mjs`** (legacy): run by nothing (no npm script, no workflow) and written for the removed Vaultwarden (`VAULT_MASTER`, `VAULT_VIEW`). Decide whether to rewrite it for the native Vault or delete it.

`npm run check:env` (in CI's checks) keeps `.env.example` matching the variables the code reads, and stops a client component from reading a server-only variable.

## Whenever you're ready

- [x] **Set up DEV** ([deploy.md](deploy.md#3a-dev-and-prod-adr-0009)): done 2026-10-30, https://sarvam-maya-core-dev.vercel.app is deployed on the Neon `dev` branch's `sarvam_dev` database.
- [ ] **Web push keys:** the old key was committed to git, so don't reuse it. Run `npx web-push generate-vapid-keys`, set the three VAPID variables on Vercel ([deploy.md](deploy.md#3b-optional-services)), and turn Bill Alerts on again in the browser.
- [ ] **Biometric unlock:** enrol again on each device. Old enrolments are wiped because they protected nothing; a device without WebAuthn PRF says so and keeps the master password.
- [ ] **Vault backup:** any `.enc.json` made before 2026-10-30 holds no passwords. Make a new one after this release.
- [ ] **Google Drive for uploads** ([deploy.md](deploy.md) step 2): create the Google OAuth client, add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on Vercel, then **Settings → Data & Storage → Connect Google Drive**. Until then, uploads are refused.
- [ ] **UI audit account:** set `AUDIT_EMAIL` and `AUDIT_PASSWORD` to a DEV site account with `AUDIT_URL` set to the DEV site, so `npm run audit:ui` runs instead of skipping.
- [ ] **Remove unused GitHub apps** that can read this private repo (lovable.dev, SonarQube, Azure Pipelines): GitHub → Settings → Applications → Configure.
- [ ] **Delete the ECC backup** at `C:\Users\tejad\ecc-backup-2026-10-24` once you're sure you don't want ECC back (keep it until the end-to-end item above is done).
- [ ] **Cashew as a phone app:** install Android Studio (Android SDK), then build Cashew's Android app with `D:\dev\flutter-3.19.6` (`flutter build apk --release` in Cashew's `budget/`); an iPhone build needs a Mac.
- [ ] **Flutter app:** put the web build online at its own `…vercel.app` address, install Android Studio for Android builds, and connect To-Do to live data (ADR 0006).
- [ ] **Claude Code tools:** run `/mcp` → Reconnect for the Dart server, and `/mcp` → Neon → authenticate for the Neon server.
