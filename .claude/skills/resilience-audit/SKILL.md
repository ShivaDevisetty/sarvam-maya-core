---
name: resilience-audit
description: Read-only failure, data-integrity and orphan-data audit (Neon, Drive, Vercel functions, crons, retries, partial writes, duplicates, leaks). Use before a release with migrations or multi-step writes, after an incident, or when asked "what happens if X fails?" or "are there orphaned records?". Reports findings, records them, and waits for approval before any fix.
---

# Failure, integrity and orphan-data audit (read-only)

The question: **when something fails halfway (Neon, Google Drive, the network, a function timeout, a retry), can data be lost, duplicated, orphaned or left inconsistent, or can a user be told an action worked when it didn't?**

Change nothing during the audit: no code, schema, data, Drive files or workflows. Never simulate failures against production. Never delete or "clean up" anything; if evidence is thin, write **UNKNOWN: DO NOT DELETE**.

## 1. Map what can fail (from the code)

- Hosting: Vercel serverless functions (4.5 MB body, 300 s limit, no lasting disk or process) and Neon on the free plan (pauses when idle, cold starts, 6-hour restore window).
- Storage: each account's own Google Drive (`lib/storage/googleDrive.ts`, `backends.ts`, `uploadClient.ts` → `/api/files/uploads` → `/finish`), the Trash (`lib/storage/trash.ts`), R2 read-only (`lib/storage.ts`).
- Time-based work: `/api/cron/daily-runner` → `runRecurring`, `runDaily` (`lib/cron.ts`); GitHub workflows (`backup.yml`, `monitor.yml`, `prod.yml`, `rotate-key.yml`).
- Outside services: Google OAuth and Drive, Nominatim, Frankfurter, holiday feeds, Web Push.
- Clients: the web app and the Flutter app (`apps/mobile`), which can retry and go offline.

## 2. Trace the important lifecycles

`create → use → update → delete/trash → cleanup` for: files and module attachments (`claimModuleFile`, `driveFileId`, thumbnails), transactions and the CSV importer, budgets, Vault items, Journey milestones, trips, invites and accounts, push subscriptions, sign-in attempts, backups.

At every step ask: what if it fails here? Look especially at **"the server succeeded, the response was lost, the client retried"**.

## 3. Check

- **Partial writes:** multi-step operations without `prisma.$transaction`; Drive or R2 writes followed by database writes (and the reverse); what's left if the second step fails.
- **Duplicates and idempotency:** double submits, retries, two tabs; uniqueness missing where the code assumes it (for example `files.providerPath`); counts checked before inserts (quotas).
- **Orphans:** `files` rows with no Drive object; Drive files with no row (`untrackedFiles`); `onDelete: SetNull` links; cascades on account deletion; archived tables without foreign keys; trash that never empties when a Drive grant is revoked.
- **Failure handling:** timeouts on outside calls, swallowed errors, `catch {}` that hides data loss, success shown when the outcome is unknown, unbounded retries, cron jobs that fail silently. The audit rows exist so `/api/cron/health` can see a stopped job.
- **State and money:** invalid status transitions, totals computed vs stored, float maths on money, timezones (`DASHBOARD_TZ`, `en-CA` date keys).
- **Leaks that matter on serverless:** per-instance caches (the Drive token `Map`), unbounded in-memory growth, and in the Flutter app, controllers, listeners and timers that outlive their screen.
- **Migrations:** data-losing statements (the PROD migration gate), schema drift, seed or purge migrations that touch real data.

## 4. Simulate safely

Only in CI's throwaway Postgres (`stage-web.yml`), a Neon branch made for the test (never `production`, never `dev` without asking), mocks, or logic checks (`*.check.ts`). For each scenario give: how to simulate it, the expected behaviour, the integrity checks and the cleanup. If it can't be simulated safely, say so.

## 5. Report, then stop

A failure matrix (scenario → component → current behaviour → risk → evidence → safe simulation → status). Then for each finding: **severity** (critical/high/medium/low/info) · **confirmed / potential / not verifiable** · file:line, table and field · trigger → failure point → root cause → data impact · why existing protection didn't catch it · recommended fix (with backup and rollback for anything touching data) · the test that would prove the fix.

Then record it and ask before fixing:
`node .claude/scripts/review-log.mjs --skill resilience-audit --files <files audited> --findings <n> --worst <none|low|medium|high|critical> --resolved no`
After approved fixes: re-run the affected scenarios and record again with `--resolved yes`.
