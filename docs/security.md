# Security

What this app protects, from whom, how, and what's still open. Written from the code by the access audit on
2026-11-07 (`.claude/skills/access-audit`), which keeps it current. Secrets, their rotation and the pre-launch checklist
live in [deploy.md](deploy.md) (sections 3, 3c, 6 and 8) and aren't repeated here. Findings with their severities are in
`.claude/review-log/` (skill `access-audit` and `security-review`).

## Threat model

### What's worth protecting

| Asset | Where it lives | Protection |
|---|---|---|
| Vault passwords | `vault_items.ciphertext` (AES-256-GCM, `lib/fieldCrypto.ts`) | Admin only; a password reaches the browser only through routes that check the view password (`/api/vault/accounts/[id]/reveal`); list and detail responses never carry one |
| Net Worth numbers (account, routing, card, loan numbers) | `*Enc` columns, same encryption | Admin only; revealed through `/api/banking/[section]/[id]/reveal` |
| Each account's Google Drive | The account's own Drive; the refresh token in `storage_connections.configEnc` (encrypted) | Never sent to the page (`GET /api/storage/drive` returns only the email) |
| The admin account | `users` (bcrypt hash) | Sign-in limits, trusted browsers, `sessionVersion` revocation, the recovery key (ADR 0013) |
| Every account's records | Neon, scoped by `userId` | Server-side role check and owner scope on every route (below) |
| Backups | The admin's Drive, encrypted with `BACKUP_PASSPHRASE` (`backup.yml`) | Passphrase only in GitHub secrets |
| Deploy credentials | Vercel and GitHub secrets (`deploy.md` §3, §6) | Never in git (`check:env`, the pre-push scans) |

### Who might attack

- **Someone on the internet** with no account: sees `/login`, `/register`, `/recover`, the public `flags` route and the cron URLs.
- **A member** (up to 14, ADR 0010): signed in, may use Spending, Fitness, My Journey, Support, Notifications, their own files and account pages (`MEMBER_ROUTES` in `lib/admins.ts`). The interesting question is whether they can reach another member's or the admin's data.
- **Someone holding a stolen phone or laptop** that's signed in, or a leaked link (a Drive connect ticket, an invite).
- **A compromised outside service or dependency** (Google, npm packages); GitHub Actions with secrets.

### Trust boundaries

1. Browser or phone app → Vercel functions: every request re-reads the account's role, status and `sessionVersion` (`lib/auth.ts`, jwt callback).
2. Function → Neon: Prisma with the owner in the query (`dataOwnerOf`, `lib/auth.ts`).
3. Function → each account's Google Drive: the account's own token, files claimed by `appProperties.owner` and folder (`/api/files/uploads/finish`).
4. GitHub Actions → Neon, Vercel, Drive: secrets in the PROD environment; releases only by hand from `main` (`prod.yml`).

### Threats and what stands in the way

| Threat | Likelihood | Impact | In place | Open |
|---|---|---|---|---|
| A member reads or changes another account's records by changing an id | Low | High | Role check before data on all 90 non-public routes (of 94); owner in every member-reachable query, including nested ids (`ownsAccount`, `ownsCategory`, `ownsFitnessRef`, `claimModuleFile`, `canSeeTicket`); covered in CI by `support-smoke.mjs` | — |
| A member opens an admin page | Medium | Low | Admin APIs refuse members (403/401), so the page has no data | The page gate runs in the browser only (`Sidebar.tsx`), so an empty admin shell renders before the redirect |
| Password guessing | Medium | High | 5 per email and 20 per IP in 15 minutes; trusted browsers skip only the email lock (ADR 0013) | Sign-in timing shows whether an email has an account |
| Locking the admin out on purpose | Medium | High | Trusted browsers; the right recovery key always works (ADR 0013) | — |
| Leaked invite or Drive ticket | Low | Medium | Invites: 24 random bytes, one use, expiry, 15-account cap in one locked transaction; tickets: signed, 2 minutes | A ticket can be reused within its 2 minutes; an invite holder can check which emails already have accounts |
| An uploaded file runs script | Low | High | Served inline only with a `sandbox` CSP and `nosniff`; text never as HTML (`/api/files/[id]`) | Type rules check the file name, not its content |
| Encryption key weak or missing | Low | High | Production must have a real key (`fieldKeyAcceptable`); health check and monitor fail otherwise; key change without data loss (`deploy.md` §3c) | — |
| A destructive migration loses data | Low | High | PROD Guard refuses data-losing migrations unless approved; a Neon restore point before every migrate | — |
| A vulnerable dependency | Medium | Varies | `check:deps` in CI with a reviewed allowlist | Next 15's bundled postcss (allowed until 2026-12-07, build-time only) |
| Secrets in git or the client bundle | Low | High | `check:env` (no server variable in a client component), the pre-push scans, the public sync filter | — |

## Attack surface

| Surface | Routes | Guard |
|---|---|---|
| Public | `/api/auth/*` (NextAuth), `/api/auth/register` (invite), `/api/recover` (recovery key), `/api/flags/[code]` (bundled flag SVGs) | Invite, recovery key, two-letter code |
| Cron | `/api/cron/daily-runner`, `/api/cron/health` | `Bearer CRON_SECRET` in constant time; refused when unset |
| Members and admin, own data | `expenses/*`, `fitness/*`, `profile/journey/*`, `notifications`, `support`, `files/[id]` (open only), `files/uploads*`, `storage/status`, `storage/drive` (DELETE), `storage/drive/ticket`, `storage/drive/connect`, `storage/drive/callback`, `storage/presigned`, `user/password`, `user/device`, `preferences/dashboard`, `fx` | `isAuthorizedUser` (or the session alone for per-account settings) + owner scope |
| Admin only | `banking/*`, `budget/*`, `calendar/*`, `contacts/*`, `export`, `files` (list, change, delete, duplicate), `geocode/*`, `holidays`, `identity/*`, `looks`, `notes/*`, `notifications/subscribe`, `preferences/display`, `preferences/sidebar`, `settings/*`, `storage/*` (the rest), `tasks`, `trips/*`, `vault/*` | `isAdmin` on every method; owner scope kept as well |
| Uploads | Browser → the account's own Drive (`lib/uploadClient.ts`), then `/api/files/uploads/finish` | Owner and folder from Drive's `appProperties`; size, type and quota checked |
| Outside services | Google OAuth and Drive, Nominatim, Frankfurter, holiday feeds, Web Push, R2 (read-only) | Called from the server only; no private data sent (CLAUDE.md, External services) |
| Clients | Web app; Flutter app (`apps/mobile/lib/services/api_client.dart`, session kept in memory only) | Same routes and guards |
| Pipelines | `prod.yml`, `backup.yml`, `rotate-key.yml`, `monitor.yml` | By hand from `main` (PROD, rotation); secrets in GitHub |

## Open findings (2026-11-07)

All low or informational; none lets one account reach another's data. Fixes wait for approval.

1. Low: an invite holder can check which emails already have accounts (`api/auth/register/route.ts`: the "already exists" answer comes before the invite is used).
2. Low: sign-in timing shows whether an email has an account (`lib/auth.ts`: bcrypt is skipped when there's no account).
3. Low: the member page gate runs only in the browser (`components/Sidebar.tsx`); a member sees an empty admin page shell before the redirect. No data reaches it.
4. Low: a Drive connect ticket can be reused within its 2 minutes (`api/storage/drive/ticket`, `connect`).
5. Low: `/account?drive=error&reason=…` shows any text as an error (escaped, so no script).
6. Info: deleting an account answers a server error with the raw error text (admin only, `api/settings/users`).
7. Info: `users.dataOwnerId` (shared data) is still in the schema; nothing sets it, and no account has it since the 2026-11-01 migration. If it were set on a member, that member would work on another account's records.
8. Info: register and invite routes have no rate limit; invite tokens can't be guessed (24 random bytes).

Fixed earlier (`security-review` records): the admin lockout of sign-in and recovery, Drive tokens under a fallback key, and deleting a member with a revoked Drive grant.

## Keeping this current

Every `/access-audit` run updates this file: new routes in the attack surface, threats that changed, and the open findings. A new public route, role or outside service also needs a line here in the same change.
