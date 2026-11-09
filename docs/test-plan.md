# Test plan

What "working" means for each module, and what proves it. "Check" is a logic check in `npm run check:all` (no database; CI and the pre-push hook run it). "Smoke" is CI's smoke test, which signs in as the admin on a throwaway database and expects every page and API to answer (`stage-web.yml`). "Access" is `apps/web/scripts/support-smoke.mjs`, which invites members and checks who can reach what. "By hand" means nothing automated covers it yet: try it on a phone and a laptop after a release that touches it.

## Every release

PROD runs these before anything goes live (`docs/deploy.md` §3a):

| What must hold | Proved by |
|---|---|
| Every changed UI, module/API or migration file had its review skill run | `check-reviews.mjs` in PROD's Guard (`registry.check.mjs` tests the rule) |
| No migration deletes data unless approved | `check-migrations.mjs` in the Guard |
| Types, schema and every logic check pass | Stage 1: strict `tsc`, `prisma validate`, `check:all` |
| A fresh database builds from the migrations, the app builds and starts, every page and API answers | Stage 2: migrate, seed, build, Smoke |
| Members reach only their own pages and data; sessions end when revoked | Access |
| No account works on another's records | `check-no-shared-data.sql`, in CI and on Neon before migrating |
| Production can be rolled back | A Neon restore point before every migrate |
| Backups can be restored | `restore-test.yml`, monthly |

## By module

| Module | Must work | Proved by |
|---|---|---|
| Sign-in and accounts | Sign in, wrong password refused, five wrong tries lock the email (not a trusted browser), sign out ends the session on every device, invite sign-up, at most 15 accounts | Access, `check:storage` (sign-in lock, a last admin kept), `check:invites` |
| Recovery | The recovery key resets the admin's password; a wrong key is refused and rate limited | `check:storage` (recovery key set up, too many attempts), Smoke (`/recover` answers); a real reset by hand |
| To-Do | Add with a typed date ("tomorrow 5pm"), group by when it's due, complete, swipe to complete on a phone, reorder undated tasks | `check:taskdates`, `check:quickadd`, Smoke; swipe by hand |
| Calendar | Add, move and delete events; holidays load; overlapping events sit side by side | `check:calendar`, Smoke |
| Notes | Autosave, tags, checklists, pin, Recently Deleted for 30 days | `check:notes`, Smoke |
| Spending | Add a transaction, categories by type, statement import keeps money out with spending categories and money in with income ones, budgets, hide amounts | `check:categories`, `check:categoryrules`, `check:statement`, `check:currency`, `check:scan` (receipt text), `check:quotas`, `check:display`, Smoke, Access; hide amounts by hand |
| Bill alerts | Alerts three days before a renewal show the bill name and due date, never the amount; sign-out turns them off on the device | `check:display`, `check:push`; delivery by hand |
| Budget (Cashew) | The app loads with this account's colours and font | `check:cashew`, Smoke (the Cashew files answer) |
| Net Worth | Accounts, cards, loans; account numbers sealed and shown only after the password | `check:rotate` (sealing), Smoke; reveal by hand |
| Fitness | Log a weigh-in, upload a report, start and end a diet, target bands, odd weigh-ins flagged | `check:fitness`, `check:biomarkers`, Smoke, Access |
| My Journey | Add, edit and delete milestones, each account its own | `check:journey`, Access |
| Travel | Add a place from the map, geocoding at most once per save | `check:geocache`, Smoke |
| Contacts | `.vcf` import (iPhone and Android) and export, duplicates skipped | `check:vcard`, Smoke |
| Files | Upload to the account's own Drive, preview, trash and restore, quota | `check:quotas`, `check:storage-api` (needs a running site), Access (each account's own Drive) |
| My IDs | Severity from the expiry date, proofs, activity log | `check:identity`, `check:scan` (ID text), Smoke |
| Vault | Set up and unlock with the master password, recovery key, passkey unlock, entries never readable by the server | `check:vault`, `check:webauthn`, Access (vault key); unlock by hand |
| Settings | Display settings apply everywhere, sidebar layout, looks | `check:display`, `check:sidebar`, `check:looks`, `check:palettes`, `check:colors` |
| Installed app | Install offer, offline page, update prompt, kill switch, nothing private cached | `check:pwa`, Smoke (manifest, `sw.js` never cached, launch screens) |
| Backups | Daily encrypted backup to the admin's Drive; monthly restore with sealed fields opening | `check:backup`, `restore-test.yml` |

## By hand after a release

Nothing automated drives a real browser through these yet:

- Phone: install from Safari and Chrome; swipe a task; drag a bottom sheet closed; hide and show amounts with a half-typed form open; the update prompt after a release; bill alerts arriving without amounts.
- Widths: 320, 390 and 1024 px, light and dark: page headers, the currency menu, sheets and the install banner.
- Vault: unlock with the master password, the recovery key and a passkey; lock again.
- Cross-account: as a member, open an admin URL directly and confirm the redirect.

Browser tests (for example Playwright against CI's throwaway database) would turn this list into checks; they need a plan first, since they add a dependency and CI minutes.
