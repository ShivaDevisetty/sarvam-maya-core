# Launch checklist

Everything deliberately left for later, in one place. Tick items off as they're done. Started 2026-10-24.

## When the app is done

Do these together: they all assume the screens and flows have stopped changing.

- [ ] **Change both admin passwords** in **Settings → Security**: `admin@dashboard.local` and `backup_admin@dashboard.local`. Save the new ones in the native Vault (`/vault`) or your encrypted offline backup.
- [ ] **Delete the "Temporary logins" table** from the [README](../README.md#live-site). The old passwords stay in git history, so changing them is what protects you.
- [ ] **Reset the Neon database password**, because it was pasted into a chat. In the Neon console: Roles → `neondb_owner` → Reset password. Then update `DATABASE_URL` and `DIRECT_URL` on Vercel (and redeploy), the GitHub secret `NEON_DIRECT_URL` if the backup is set up, and your encrypted vault backup.
- [ ] **End-to-end browser tests.** Add Playwright and a few flows: sign in, add a task, tick it done. Run them against the DEV site only, never the live site, and add a CI job. The ECC `e2e-runner` agent and `e2e-testing` skill are parked in `C:\Users\tejad\ecc-backup-2026-10-24` (`agents/`, `skills/`); move them into `.claude/`. CLAUDE.md's "no test framework" rule needs updating to allow Playwright for end-to-end only.
- [ ] **Rebuild the weekly database backup** (removed 2026-10-24). Bring the code back with `git checkout b66928c -- .github/workflows/backup.yml` and `git show b66928c:app/scripts/backup-to-drive.mjs > apps/web/scripts/backup-to-drive.mjs` (that commit predates the move to `apps/web`, so change `app/` to `apps/web/` in the workflow), and the docs with `git show b66928c:docs/deploy.md` (section 5: secrets and restore steps). It needs Google Drive connected first. Then set the GitHub secrets `NEON_DIRECT_URL`, `BACKUP_PASSPHRASE` (new, saved in the native Vault), `FIELD_ENCRYPTION_KEY`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, run it once by hand from Actions, and test a restore on a Neon branch. Put the README, deploy.md and data-storage.md backup notes back too.
- [ ] **Adapt Money → Budget (Cashew) to the app**, if wanted: today it is Cashew with a small patch and the app's look, with its own data in each browser ([ADR 0007](adr/0007-cashew-budget.md)). Options: share Spending's data, keep data on the server so laptop and phone match. Each is a change to Cashew's code (GPL-3.0) and needs its own plan. Until then, Cashew's Settings → Export/Import copies data between devices.
- [ ] **Launch video with `/brag-slim`** ([latent-spaces/brag](https://github.com/latent-spaces/brag), MIT). Install FFmpeg (`winget install Gyan.FFmpeg`), then `npx skills add https://github.com/latent-spaces/brag --skill brag-slim --agent claude-code` and say "let's /brag". Use the local dev app with demo data (`npm run demo`), never the live site, and not letsbrag.app. Put the video at the top of the README.

## Whenever you're ready

- [ ] **New `VERCEL_TOKEN`:** the PROD deploy failed on 2026-10-30 because the token was rejected. Create an account token on Vercel, update the PROD secret, and re-run the pipeline. The fixes in `7cf343b` aren't live until then.
- [ ] **Set up DEV** ([deploy.md](deploy.md#3a-dev-and-prod-adr-0009)): Neon `dev` branch, Vercel Preview variables, DEV secrets on GitHub, then run the DEV pipeline by hand. Until then nothing can be tested on https://sarvam-maya-core-dev.vercel.app.
- [ ] **Web push keys:** the old key was committed to git, so don't reuse it. Run `npx web-push generate-vapid-keys`, set the three VAPID variables on Vercel ([deploy.md](deploy.md#3b-optional-services)), and turn Bill Alerts on again in the browser.
- [ ] **Biometric unlock:** enrol again on each device. Old enrolments are wiped because they protected nothing; a device without WebAuthn PRF says so and keeps the master password.
- [ ] **Vault backup:** any `.enc.json` made before 2026-10-30 holds no passwords. Make a new one after this release.
- [ ] **Google Drive for uploads** ([deploy.md](deploy.md) step 2): create the Google OAuth client, add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on Vercel, then **Settings → Data & Storage → Connect Google Drive**. Until then, uploads are refused.
- [ ] **UI audit account:** set `AUDIT_EMAIL` and `AUDIT_PASSWORD` to a DEV site account with `AUDIT_URL` set to the DEV site, so `npm run audit:ui` runs instead of skipping.
- [ ] **Remove unused GitHub apps** that can read this private repo (lovable.dev, SonarQube, Azure Pipelines): GitHub → Settings → Applications → Configure.
- [ ] **Delete the ECC backup** at `C:\Users\tejad\ecc-backup-2026-10-24` once you're sure you don't want ECC back (keep it until the end-to-end item above is done).
- [ ] **Small UI fixes:** the browser tab still says "Personal Dashboard".
- [ ] **Cashew as a phone app:** install Android Studio (Android SDK), then build Cashew's Android app with `D:\dev\flutter-3.19.6` (`flutter build apk --release` in Cashew's `budget/`); an iPhone build needs a Mac.
- [ ] **Flutter app:** put the web build online at its own `…vercel.app` address, install Android Studio for Android builds, and connect To-Do to live data (ADR 0006).
- [ ] **DEV database:** create a Neon `dev` branch and set its strings as Vercel's Preview `DATABASE_URL` and `DIRECT_URL`, so DEV previews can sign in ([deploy.md](deploy.md#3a-dev-and-prod-adr-0009)).
- [ ] **Claude Code tools:** run `/mcp` → Reconnect for the Dart server, and `/mcp` → Neon → authenticate for the Neon server.
