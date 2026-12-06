# Security

What this app protects, from whom, how, and what's still open. Written from the code by the access audit on
2026-11-07 (`.claude/skills/access-audit`), which keeps it current. Secrets, their rotation and the pre-launch checklist
live in [deploy.md](deploy.md) (sections 3, 3c, 6 and 8) and aren't repeated here. Findings with their severities are in
`.claude/review-log/` (skill `access-audit` and `security-review`).

## Threat model

### What's worth protecting

| Asset | Where it lives | Protection |
|---|---|---|
| Vault passwords | `vault_items.ciphertext`: new entries sealed in the browser with a vault key the server never sees (ADR 0014, `lib/vault/crypto.ts`); older ones still AES-256-GCM on the server (`lib/fieldCrypto.ts`) until the owner runs release 2a's move (`/api/vault/move`) | Admin only. The master password never reaches the server (it gets an unlock proof; five wrong ones lock the vault); a recovery key shown once; PRF passkeys on supporting devices; a 4-digit PIN per device (ADR 0025: the key split between the device and `vault_pin_devices`, five tries, every device PIN deleted when the master password changes). A server-sealed password reaches the browser only through routes that check the view password (`/api/vault/accounts/[id]/reveal`) or, for the move to the browser's key, the master password's proof (`POST /api/vault/move`, 50 at a time, logged); list and detail responses never carry one |
| Net Worth numbers (account, routing, card, loan numbers) | `*Enc` columns, same encryption | The owner of the record (loans: members too, ADR 0019; the rest admin only); revealed through `/api/banking/[section]/[id]/reveal` after the signed-in account's password |
| Each account's Google Drive | The account's own Drive; the refresh token in `storage_connections.configEnc` (encrypted) | Never sent to the page (`GET /api/storage/drive` returns only the email) |
| Payment references (a UPI or SPEI reference on a transaction) | `expense_transactions.paymentRefEnc`, AES-256-GCM (`lib/fieldCrypto.ts`), rotated with the field key (`reencrypt-fields.mjs`) | The transaction's owner only, masked in lists (its last four characters at most); whole from `GET /api/expenses/transactions/<id>` only, and in an export only when asked |
| The admin account | `users` (bcrypt hash) | Sign-in limits, trusted browsers, `sessionVersion` revocation, the recovery key (ADR 0013) |
| Every account's records | Neon, scoped by `userId` | Server-side role check and owner scope on every route (below) |
| Backups | The admin's Drive, encrypted with `BACKUP_PASSPHRASE` (`backup.yml`) | Passphrase only in GitHub secrets |
| Deploy credentials | Vercel and GitHub secrets (`deploy.md` §3, §6) | Never in git (`check:env`, the pre-push scans) |

### Who might attack

- **Someone on the internet** with no account: sees `/login`, `/register`, `/recover`, the public `flags` route and the cron URLs.
- **A member** (up to 14, ADR 0010): signed in, may use Budget (its own transactions, subscriptions, scheduled bills and loans; ADR 0019), Fitness, My Journey, Support, Notifications, their own files and account pages (`MEMBER_ROUTES` in `lib/admins.ts`). The interesting question is whether they can reach another member's or the admin's data.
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
| A member opens an admin page | Medium | Low | Admin APIs refuse members (403/401); the dashboard layout sends a member to their own pages on the server (path from `src/middleware.ts`), and the sidebar does the same on in-app links | — |
| Password guessing | Medium | High | 5 per email and 20 per IP in 15 minutes; trusted browsers skip only the email lock (ADR 0013); a wrong email takes as long as a wrong password (a dummy bcrypt compare) | — |
| Locking the admin out on purpose | Medium | High | Trusted browsers; the right recovery key always works (ADR 0013) | — |
| Leaked invite or Drive ticket | Low | Medium | Invites: 24 random bytes, one use, expiry, 5 tries, 15-account cap in one locked transaction; register answers the same for an email that has an account and uses the invite up either way. Tickets: signed, 2 minutes, one use, only the newest (`users.driveTicketId`) | Whoever opens a leaked ticket link first, before the app does, can still attach their Drive |
| An uploaded file runs script | Low | High | Served inline only with a `sandbox` CSP and `nosniff`; text never as HTML (`/api/files/[id]`) | The content check knows common formats only (`lib/fileContent.ts`) |
| Encryption key weak or missing | Low | High | Production must have a real key (`fieldKeyAcceptable`); health check and monitor fail otherwise; key change without data loss (`deploy.md` §3c) | — |
| A destructive migration loses data | Low | High | PROD Guard refuses data-losing migrations unless approved; a Neon restore point before every migrate | — |
| A vulnerable dependency | Medium | Varies | `check:deps` in CI with a reviewed allowlist | None allowed: Next's postcss is overridden with the patched 8.5.28 |
| A script injected from another site, the app framed by another site, data sent to an unknown host | Low | High | No user-written HTML is rendered (React escapes text; the only raw HTML is bundled icon SVGs); `X-Frame-Options: SAMEORIGIN`; a Content-Security-Policy (`lib/csp.ts`) limiting scripts, frames, connections, forms and `<base>` to this site and the few hosts listed there; an inline script runs only with that page load's nonce | Inline styles stay allowed (Framer Motion and Next) |
| Someone floods the error log, or it keeps private data | Medium | Low | `POST /api/errors` takes JSON only (a cross-site form can't send it without a preflight), 8 KB at most, 20 new error groups per hashed address per 10 minutes and 300 an hour in all; a repeat only adds to a count. Messages are cut to their first line with digits, emails, quoted text and tokens removed; members' messages aren't kept; rows go after 30 days (`lib/errorLog.ts`) | An error's first line could still name something a person typed, such as a word in a search |
| Secrets in git or the client bundle | Low | High | `check:env` (no server variable in a client component), the pre-push scans, the public sync filter, Gitleaks on every push (`secrets.yml`, pinned 8.30.1; the whole history was scanned on 2026-11-21: no secret of this app, the reviewed matches are in `.gitleaksignore`) | — |
| Something private, or someone else's licensed art, reaches the public `sarvix-app` repository | Low | Medium | `scripts/sync-public-app.mjs` copies only `publish/sarvix-app/`, documents and images only, blocks private addresses, secrets, admin pages and third-party names in text, and publishes an image only when its path and SHA-256 are in its allowlist | — |

### Input, output and patching (checked 28 Nov 2026)

- **Input is checked on the server.** Every route checks the session and role first, then the body: each module's
  `parse*` helpers, zod in Expenses and Support, enums and lengths in Settings and preferences. Pages validate too, for
  speed only. Uploads are checked on name, size and quota before the browser sends anything to Drive, and again
  against Drive's own metadata when recorded (`/api/files/uploads`, `/finish`). A PDF or a picture must also be one by
  its first bytes, read back from Drive at `/finish` (`lib/fileContent.ts`, `check:filecontent`); camera raw, TIFF,
  video, sound and documents aren't checked that way. A file restored from an export zip is.
- **Output is escaped.** React escapes text. `dangerouslySetInnerHTML` appears only for icon markup generated into the
  repository (`components/icons/`) and the palette and splash boot scripts, whose only account data is a theme name and
  a hex colour that `/api/settings` validates.
- **The browser policy is enforced** (`Content-Security-Policy`, `lib/csp.ts`, 28 Nov 2026, P1-1), alongside
  `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`.
  In CI, `e2e/csp.spec.ts` loads each top-level page and fails on any violation; it doesn't open previews, receipt OCR,
  uploads or maps, so code paths that load only after a click were checked by reading them (HEIC previews use
  `heic-to/csp`, which needs no eval; Tesseract's one `new Function` is an unreachable fallback). An inline
  script runs only with the nonce `middleware.ts` makes for that page load (P1-2); Next's own, the palette's and the
  splash's carry it, and no page is prerendered, since a prerendered one couldn't. The API and Next's files get the same
  policy without a nonce (`next.config.js`).
- **Cross-site requests can't change anything.** The session cookie is `SameSite=Lax` (NextAuth's default), so a
  browser doesn't send it with another site's POST; and `middleware.ts` refuses any state-changing `/api` request the
  browser marks as `cross-site` or `same-site` (`Sec-Fetch-Site`) before a route runs (`lib/originGuard.ts`, `check:origin`, smoke-tested).
  The Flutter app, the cron and curl send no such header and are unaffected.
- **CSV exports can't carry formulas.** Every export cell goes through `lib/csvCell.ts`: text starting with `= + - @`,
  a tab or a carriage return gets a leading apostrophe, numbers stay numbers (`check:csv`, smoke-tested).
- **Dependencies are patched through review.** `check:deps` fails CI on an unreviewed high or critical npm advisory
  (`apps/web/audit-allowlist.json`); Dependabot proposes updates to the pinned GitHub Actions weekly; new packages
  follow CLAUDE.md › Dependencies and provenance.
- **No penetration test has been done.** The evidence is the audits recorded in `.claude/review-log/` and the open
  findings below.

### OWASP coverage (chapter level, 28 Nov 2026)

Mapped against OWASP **ASVS 5.0.0** (web and API, Level 2 as the target) and **MASVS 2.1.0** (the Flutter app). This
is an engineering baseline, not a certification, and it is mapped chapter by chapter: a requirement-by-requirement
review hasn't been done. The manual **OWASP compliance scan** workflow (`.github/workflows/security-audit.yml`)
re-runs the automated part.

| Area | Where it stands | Evidence |
|---|---|---|
| ASVS V1 Encoding and sanitization; V3 Web frontend | React escaping, enforced CSP and security headers, CSV formula cells neutralised | above; `csp.spec.ts`, `check:csv` |
| ASVS V2 Validation and business logic | Server-side validation on every route; invariants with checks (CLAUDE.md › Invariants) | module `parse*`, zod, `check:*` |
| ASVS V4 API and web service | Session and role on every route; cross-site state changes refused | `middleware.ts`, [Attack surface](#attack-surface), `check:origin` |
| ASVS V5 File handling | Name, size and quota checked before upload; Drive metadata and, for PDFs and pictures, the first bytes after | `/api/files/uploads`, `lib/fileContent.ts`, `check:filecontent` |
| ASVS V6 Authentication; V7 Session management | Rate-limited sign-in, passkeys, recovery key; 30-day JWT re-checked every request, `sessionVersion` ends every session; no per-device session list (a separate design) | `lib/auth.ts`, ADR 0010, ADR 0013 |
| ASVS V8 Authorization | One admin, members on their own rows only; cross-account cases in CI | `lib/admins.ts`, `dataOwnerOf`, `support-smoke.mjs` |
| ASVS V11 Cryptography; V14 Data protection | Vault sealed in the browser (older entries on the server until the move); Drive tokens and Banking fields under `FIELD_ENCRYPTION_KEY`; backups encrypted | ADR 0004, ADR 0014, `docs/data-storage.md` |
| ASVS V13 Configuration; V16 Logging and errors | Env vars checked (`check:env`), npm advisories gated (`check:deps`); error log scrubbed, no secrets logged | `lib/errorLog.ts`, `docs/deploy.md` |
| MASVS-STORAGE, CRYPTO, AUTH | Session cookie in the phone's secure store; Android backups off; biometric unlock is local only, the site still checks the session | `services/session.dart`, `AndroidManifest.xml`, `app_lock.dart` |
| MASVS-NETWORK, PLATFORM, CODE | HTTPS to the live site only; deep links limited to the OAuth return; dependency review manual (no Dart scanner approved) | `main.dart`, the audit's Flutter report |
| Not applicable | Records shared between accounts (excluded by `docs/prd.md`), OTP (not part of the design), WebRTC | |
| Device checks still pending | A real Android device (P1-7), the installed app on iPhone beyond the top edge | `docs/pending.md` |

## Attack surface

| Surface | Routes | Guard |
|---|---|---|
| Public | `/api/auth/*` (NextAuth), `/api/auth/register` (invite), `/api/recover` (recovery key), `/api/flags/[code]` (bundled flag SVGs), `POST /api/errors` (error reports), `GET /api/calendar/feed/<token>.ics` (Calendar's private feed, ADR 0022) | Invite, recovery key, two-letter code; error reports: JSON only, 8 KB, rate-limited per hashed address and site-wide, scrubbed on the server; the feed: a 32-character random token found by its SHA-256 (sealed with the field key to show it again), the same 404 for a wrong, replaced or turned-off link or an account that's no longer an active admin, no notes, participants or holidays, amounts only if switched on; Vercel's CDN may serve a replaced link for up to an hour; no rate limit of its own (a link can't be guessed, but each well-formed token costs one indexed lookup), and the link shows in Vercel's request logs |
| Public static files | `/category-icons/*` (the category pictures), `/category-packs/*` (installed artwork packs, none yet; docs/category-icon-packs.md) and `/icons/*` (app icons and the Solar sprites, ADR 0030); the middleware skips them and `next.config.js` sends their Content-Security-Policy | None needed: no data |
| Cron | `/api/cron/daily-runner`, `/api/cron/health` | `Bearer CRON_SECRET` in constant time; refused when unset |
| Members and admin, own data | `account` (an account's own name, display name, region, formats and appearance, always the session's id; any other key refuses the whole change, role, email and sessions included: ADR 0028, `check:account`, smoke), `expenses/*` (a transaction's Quick Expense save key is unique per account holder, so a repeated key returns only the caller's own transaction; `expenses/reconciliations` reads, confirms and reopens statement periods only for an account the caller owns, with the same 404 for another account's id or a missing one, and never changes a transaction; each confirming and reopening is kept, and no route changes or deletes that (ADR 0027); an account's `wealthLinkRef` must name the caller's own Wealth account or card, same kind and currency, ADR 0021; members have none, so theirs stay unlinked), `budget/*` (subscriptions, scheduled bills, loans list; ADR 0019; `budget/subscription-charges` only for a subscription the caller owns), `finance/*` (salary plans in the caller's own preferences; remittance records (create, status change, delete) and rate targets with the owner in every query, and the same 404 for another account's id or a missing one; tracking only, nothing is sent or settled), `banking/loans` and its `reveal` (the account's own password unlocks a loan number) and `banking/cashflow` with its `payments` (money owed and lent), `banking/loans/<id>/payments` and `banking/attachments` (payment proof and loan documents, ADR 0020: a file id from the request is claimed only if it's the caller's own unlinked file in their Loans folder, and a payment or file is reached only through an entry or loan the caller owns): the Banking sections members reach, `MEMBER_SECTIONS` in `lib/bankingServer.ts`; budgets, goals and those records share a 500-per-account limit, `fitness/*`, `profile/journey/*`, `notifications`, `preferences/home` (own layout only, under the signed-in id; a member's Home layout keeps only member widgets; ADR 0018), `search` (each group only where the role can open its page; Vault titles only while the Vault is unlocked; ADR 0017), `support`, `files/[id]` (open only), `files/uploads*`, `storage/status`, `storage/drive` (DELETE), `storage/drive/ticket`, `storage/drive/connect`, `storage/drive/callback`, `user/password`, `user/device`, `preferences/dashboard`, `preferences/shortcuts` (favorites and recent pages, ADR 0029: pages only, never records or Vault items; every list re-filtered by the account's role on read and write; a reorder (`{ order }`) only rearranges the caller's own stored favorites, never adding or dropping one; `check:shortcuts`, smoke cases), `fx`, `logos` (public brand images only, ADR 0016), `logos/search` (brand suggestions; sends typed text to Logo.dev and Clearbit, approved by the owner) | `isAuthorizedUser` (or the session alone for per-account settings) + owner scope |
| Admin only | `banking/*` (every section but `loans` and `cashflow`, plus `documents`, `snapshots`, `live` (Cashflow accounts counted in Wealth) and `legacy-transactions` (moves the old Wealth rows into Cashflow, into accounts the caller owns; ADR 0021)), `calendar/*` (including `calendar/feed`, which makes, changes or turns off the signed-in admin's own feed link, and `calendar/layers`: the dates of bills, subscriptions, trips and ID expiry, with titles, amounts and links only, never ID numbers or notes), `tasks/*` (including `tasks/lists`), `export`, `files` (list, change, delete, duplicate), `geocode/*`, `holidays`, `identity/*`, `looks`, `notes/*`, `notifications/subscribe`, `preferences/display`, `preferences/sidebar`, `settings/*`, `storage/*` (the rest), `tasks`, `trips/*`, `vault/*` | `isAdmin` on every method; owner scope kept as well |
| Uploads | Browser → the account's own Drive (`lib/uploadClient.ts`), then `/api/files/uploads/finish` | Owner and folder from Drive's `appProperties`; size, type, quota and (PDFs, pictures) content checked |
| Outside services | Google OAuth and Drive, Nominatim, Frankfurter, holiday feeds, Web Push, R2 (read-only), Logo.dev, theSVG, Simple Icons, CompanyEnrich, Google favicons (brand logos), Clearbit Autocomplete and Logo.dev search (brand suggestions) | Called from the server only; no private data sent (CLAUDE.md, External services). The logo sources receive only a domain or icon name from the fixed brand list (`data/brands.json`), never a merchant name; redirects are followed only to those hosts; SVGs are served with a no-script policy; the Logo.dev keys (`NEXT_LOGO_DEV_TOKEN`, `LOGO_DEV_SECRET_KEY`) are server-only. The brand list (`data/brands.json`) is public data and is also in the web page's script, so both apps search it without a network call. Exception, approved by the owner (ADR 0016): `/api/logos/search` sends what someone types in the merchant field (2 to 50 characters) to Logo.dev's search and Clearbit; only names and domains come back (Logo.dev's `logo_url`, which carries the publishable key, is dropped); the `X-Suggest-Sources` header, which shows whether the Logo.dev key is set, goes to the admin only |
| Clients | Web app; Flutter app (`apps/mobile/lib/services/api_client.dart`, session kept in memory only) | Same routes and guards |
| Pipelines | `prod.yml`, `backup.yml`, `rotate-key.yml`, `monitor.yml`, `restore-reminder.yml` (25 November: opens an issue while `NEON_RESTORE_READER_URL` is unset; sees only whether it exists), `restore-test.yml` (monthly: newest backup from the admin's Drive into a Postgres inside the job; prints counts only, and the login's role name when the role check fails; psql errors are terse, so no row values reach the log; masks the Drive token, shreds the dump and sampled rows, and passes the Neon URL to `docker` through its environment, never its arguments) | By hand from `main` (PROD, rotation) or on a schedule; secrets in GitHub; private repository, no pull-request trigger on jobs that hold secrets |

`/api/finance/import-settings` (GET, PUT, DELETE) and `GET /api/finance/planning?currency=` (since Dec 2026) read and change only the signed-in account's own preferences and records; a rule's category and a template's account must be the caller's own (`support-smoke.mjs`).

## Open findings (2026-11-21)

Fixes wait for approval.

26. **High on the live site, fixed on the branch** (`docs/pending.md` P0-5): the live site's zip export and Drive backup
    hold every account's records, plus invite tokens, password hashes and push keys, and import gives what it adds to
    the admin. Admin only. Zips already in Drive still hold them until the owner removes them.

The rest are low or informational; none lets a member reach another account's data.

5. Low: `/account?drive=error&reason=…` shows any text as an error (escaped, so no script).
6. Info: deleting an account answers a server error with the raw error text (admin only, `api/settings/users`).
22. Info: the vault PIN (ADR 0025, `api/vault/pin`, `api/vault/pin/unlock`) is admin only and scoped to the caller; a device id the server doesn't know answers 410 with nothing in it, the share leaves only for the right proof, and five wrong PINs delete the device's row. The proof can't be tested offline without the device's salt, which never reaches the server.
7. Info: `users.dataOwnerId` (shared data) is still in the schema; nothing sets it. The pipelines now fail if any account has it (`apps/web/scripts/check-no-shared-data.sql`: after the CI smoke tests, and on Neon before every migrate). The column is kept for now.
8. Info, accepted 1 Dec 2026: no rate limit on register or invite creation beyond the 5 tries per invite. Tokens can't be guessed (24 random bytes), a wrong one costs one indexed lookup (a counter would cost more), and invites can't outnumber the 15 places.
14. Fixed 2026-12-04 (P1-5): every install in CI runs `npm ci --ignore-scripts`, so no package's install script runs before the Vercel and Prisma steps that hold secrets; each job that needs Prisma's client or engines runs `prisma generate` or the Prisma CLI itself. The lockfile's integrity hashes cover each package. The Vercel CLI is a devDependency that runs only in CI; `check:deps` allows no advisory. Every action is pinned to a full commit (P1-8).
    - **Its own advisories (assessed 5 Dec 2026, look again by 5 Jan 2027):** `npm audit` counts 38 in the dev tree (2 critical, 22 high), every one under `vercel@63.1.2`: `tar` 7.5.11/7.5.22, `undici` 5.28/5.29/6.29/7.30, `zod` 3.22/4.1, `minimatch`, `path-to-regexp`, `js-yaml`, `smol-toml`, `@fastify/busboy`, `ajv`, `glob`, and `cross-spawn` 7.0.6 through `execa`. Upgrading doesn't clear them: an isolated lockfile audit gives 35 for 63.1.2, 37 for 66.6.0 and 36 for 68.6.0 (released 3 Dec), each with the critical `tar` one. Every fix is a new major (`tar` 8, `undici` 6/7, `zod` 4, `minimatch` 11, `busboy` 3), so forcing them with overrides would change the APIs inside the tool that publishes production, untestable outside a PROD run. Exposure, by data path: PROD runs the CLI only for `pull`, `build` and `deploy --prebuilt`, with `VERCEL_TOKEN`, on Ubuntu runners. `cross-spawn`'s advisories are Windows-only. `tar` needs a crafted archive to extract, and these commands extract none from outside sources (the runtime downloads in `@vercel/fun` serve `vercel dev`, which CI never runs). `undici` talks only to Vercel's API over TLS. The parsers (`zod`, `js-yaml`, `smol-toml`, `minimatch`, `path-to-regexp`, `ajv`, `glob`) read this repository's own configuration, so abusing them needs write access to `main`, which already means running code in CI. Installs run with `--ignore-scripts` from the lockfile's integrity hashes, and the CLI is pinned exactly. Remaining risk: low, accepted until Vercel ships a CLI whose tree clears them; then upgrade in its own release, proved by a PROD run, whose staged deployment fails before promotion if the CLI misbehaves.
15. Low: anyone may write into the error log (`POST /api/errors`, open so the sign-in page's errors arrive). The text is scrubbed and shown as plain text, never a link, but it could carry a web address meant to lure the admin.
19. Info: Clearbit's brand suggestions (`/api/logos/search`, after the app's own list) aren't filtered, so an odd or unsuitable company name can appear in the merchant dropdown. Only a name and domain are shown, and nothing is chosen without a click.
20. Info: Calendar's feed link (ADR 0022) isn't a session, so "Sign out on every device" doesn't stop it; Turn off or New link in Calendar's Sync to Google Calendar does at once (Vercel's CDN can serve a cached copy for up to an hour), and deactivating the account does too. Anyone holding the link sees the included dates (never notes, participants or, unless switched on, amounts).
16. Info: once an address has used its 20 new error groups, a known error still answers 204 and a new one 429, so a prober could tell whether a given error was already logged.

Fixed 2026-11-21: 21, setting a member's password (`POST /api/settings/users/password`) and deleting a member (`DELETE /api/settings/users`) checked the admin's own password with no count of wrong tries; both now count wrong tries (`ownPasswordCheck` in `lib/storage/guard.ts`: five wrong in 15 minutes, then 429), under a key of their own (`confirm:<account id>` in `login_attempts`), so the sign-in lock can't block the dialogs and mistakes in them don't lock signing in. Setting a member's password also clears that member's sign-in lock.

Fixed 2026-11-14: 18, `/api/logos` followed any redirect from its logo source; it now follows at most two, and only to the logo hosts (`lib/logoProviders.ts`).

Fixed 2026-11-07: 13, `prod.yml` fetched `vercel` and `prisma` with `npx` (their dependencies resolved at run time, outside the lockfile); both are now exact devDependencies installed by `npm ci`, and each secret is given only to the steps that use it. Dependabot (`.github/dependabot.yml`) proposes updates to the pinned actions weekly. 12, the restore test read Neon as the owner role; it now signs in as `restore_reader` (made with SQL, so not in `neon_superuser`; `SELECT` on `storage_connections("userId","configEnc")` and `users(id, role)` only; read-only by default), through `NEON_RESTORE_READER_URL`, and checks each run that the role is refused `users.email` (`deploy.md` §5). The role and secret were set up on 28 Nov 2026; run 46181360791 confirmed it (not in `neon_superuser`, refused `users.email`). The grants still cover every account's row of those columns; the sealed values open only with `FIELD_ENCRYPTION_KEY`. 11, actions and the Postgres image used by tag in the workflows that hold the backup and encryption secrets (`backup.yml`, `restore-test.yml`, `rotate-key.yml`, `prod.yml`): each is now pinned to a full commit SHA or image digest, with the version in a comment, so a moved tag can't change what runs; 1, register shows whether an email has an account (same answer now, the invite used up either way, 5 tries per invite); 2, sign-in timing (a dummy bcrypt compare); 3, the member page gate only in the browser (now in `(dashboard)/layout.tsx` too); 4, Drive connect tickets reusable for 2 minutes (re-rated Medium: another person's Drive could receive this account's uploads; now one use); 9, `/connect?ticket=…` didn't check the account is still active (now it does; `/callback` already refused an inactive account, so no Drive could be connected). Fixed earlier (`security-review` records): the admin lockout of sign-in and recovery, Drive tokens under a fallback key, and deleting a member with a revoked Drive grant.

## Keeping this current

Every `/access-audit` run updates this file: new routes in the attack surface, threats that changed, and the open findings. A new public route, role or outside service also needs a line here in the same change.
