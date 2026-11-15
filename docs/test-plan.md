# Test plan

What "working" means for each module, and what proves it. "Check" is a logic check in `npm run check:all` (no database; CI and the pre-push hook run it). "Smoke" is CI's smoke test, which signs in as the admin on a throwaway database and expects every page and API to answer (`stage-web.yml`). "Access" is `apps/web/scripts/support-smoke.mjs`, which invites members and checks who can reach what. "Browser" is the Playwright tests in `apps/web/e2e`, which drive the real pages in Chromium on a desktop and on a touch phone at 390px (`npm run e2e`, in Stage 2 before the access test). "By hand" means nothing automated covers it yet: try it on a phone and a laptop after a release that touches it.

## Every release

PROD runs these before anything goes live (`docs/deploy.md` §3a):

| What must hold | Proved by |
|---|---|
| Every changed UI, module/API or migration file had its review skill run | `check-reviews.mjs` in PROD's Guard (`registry.check.mjs` tests the rule) |
| No migration deletes data unless approved | `check-migrations.mjs` in the Guard |
| Types, schema and every logic check pass | Stage 1: strict `tsc`, `prisma validate`, `check:all` |
| The main flows work in a real browser, on a desktop and a phone | Stage 2: Browser |
| A fresh database builds from the migrations, the app builds and starts, every page and API answers | Stage 2: migrate, seed, build, Smoke |
| Members reach only their own pages and data; sessions end when revoked | Access |
| No account works on another's records | `check-no-shared-data.sql`, in CI and on Neon before migrating |
| Production can be rolled back | A Neon restore point before every migrate |
| Backups can be restored | `restore-test.yml`, monthly |

## By module

| Module | Must work | Proved by |
|---|---|---|
| Sign-in and accounts | Sign in, wrong password refused, five wrong tries lock the email (not a trusted browser), sign out ends the session on every device, invite sign-up, at most 15 accounts | Access, Browser (wrong then right password), `check:storage` (sign-in lock, a last admin kept), `check:invites` |
| Recovery | The recovery key resets the admin's password; a wrong key is refused and rate limited | `check:storage` (recovery key set up, too many attempts), Smoke (`/recover` answers); a real reset by hand |
| To-Do | Lists (categories) are saved even while empty, can be renamed (their tasks and colour follow) and deleted (their tasks move to Tasks), and a new task can go to any list from the add box; add with a typed date and time ("tomorrow 5pm" keeps the 5 pm), the summary panel (done / total in the open view), Next up (Done; Later moves it to tomorrow at the same time), the week strip opens a day, day cards grouped by when it's due, complete, swipe to complete on a phone, reorder undated tasks, set or clear a time in the editor | `check:taskdates` (groups, labels, list names and order, the week strip, Next up, a time moving with its day), `check:quickadd`, Smoke, Browser (in All, swipe to complete on a touch phone, and lifting the finger doesn't open the editor), `support-smoke.mjs` (an empty list is saved, renaming moves its tasks, deleting moves them to Tasks, Tasks is fixed, members are refused; a task keeps its time, a bad time is refused, clearing the date clears the time) |
| Home | The summary tiles, what's due and Keep in touch fill from their modules (a dash when one can't load); the next renewal opens as a sheet; `?video=1` plays a video | Smoke (`/dashboard`, `/dashboard?video=1`); the tiles by hand |
| Calendar | Add, move and delete events; holidays load; overlapping events sit side by side; on a phone the month view shows dots and lists the tapped day; the To-Do tasks layer shows tasks on their days (timed ones at their time in Week and Day), hides finished ones unless "Show finished tasks" is on, and a task opened there can be ticked off, moved to the next day or opened in To-Do; the layers from other modules (bills, recurring ones monthly; subscription renewals by their cycle; birthdays and anniversaries every year; planned and visited trips across their days; ID expiry on the day and 30 days before) each switch on and off and open their record | `check:calendar` (layout, tasks on a day, the layer switches, the range the API takes, repeating and yearly dates, 29 February, trip spans), Smoke, `support-smoke.mjs` (a task in the range is found, one outside isn't, a bad range is refused, members are refused; a recurring bill shows the next month and never before its due date, layers refuse a bad range and members); the phone month view by hand |
| Notes | Autosave, tags, checklists, pin, Recently Deleted for 30 days | `check:notes`, Smoke |
| Spending | Add a transaction, categories by type, statement import keeps money out with spending categories and money in with income ones, budgets, hide amounts | `check:categories`, `check:categoryrules`, `check:statement`, `check:currency`, `check:scan` (receipt text), `check:quotas`, `check:display`, Smoke, Access, Browser (add a transaction; hiding amounts keeps a half-typed form) |
| Brand logos (ADR 0016) | Typing "sw" in the merchant field suggests Swiggy at once from the brand list (about 600 brands in 19 groups), the site's suggestions are added below 200 ms after typing stops, picking Swiggy fills the name and shows its logo, anything else keeps what was typed; a listed brand shows its logo from the first of five sources that has one; any other name, or no logo anywhere, shows its letter; raw statement lines find their brand; only listed domains are ever fetched | `check:brandlogos` (cleaning, matching, slugs, source order, allowed hosts, Google's 16px globe, a brand from each group, under 1 ms a search, the Flutter copy of the list up to date), Smoke (`/api/logos`: 401 signed out, 404 for an address, `localhost`, a path or an unlisted name; `/api/logos/search`: 401 signed out, empty for one letter, "swi" suggests Swiggy and tells the admin `X-Suggest-Sources: list`), Flutter `test/merchant_avatar_test.dart` and `test/brand_autocomplete_field_test.dart` |
| Search everything (ADR 0017) | Ctrl+K or `/` opens the search; typing finds modules and actions at once and, 200 ms later, the account's own records grouped (transactions with brand logos, accounts and cards, bills, notes, tasks, Journey, contacts, trips, events, Vault titles only while unlocked); picking one opens its page with the row ringed and opened; a member sees only Spending, Journey and their own tickets; no ⌘K anywhere | `check:search` (query length, amounts, snippets, result addresses, member groups), Smoke (`/api/search`: 401 signed out, empty for one letter, "charger" finds the seeded transaction), `support-smoke.mjs` (a member finds their own ticket, nobody else does, member groups only) |
| Modular Home and sidebar (ADR 0018) | Home shows the saved widgets in order; Customize moves a card (drag on laptops, arrows anywhere), resizes it (1×1 to full width), hides it, Add widget brings it back and Reset restores the default, all kept after a reload, and kept when the page is closed right after a change; a member's Home offers only Spending, Fitness and Journey widgets; the circle shows pinned contacts (pin button in Contacts); the sidebar folds to the icon rail (arrow or Ctrl+B, not while typing), drags from 200 to 320 px, snaps to the rail below 140 px, and opens at the saved width | `check:homelayout` (default, cleaning, moves, sizes, add back), `check:sidebar` (width range, snap), Smoke (`/api/preferences/home` lists the widgets; 401 signed out), `support-smoke.mjs` (a member reads and saves their own layout, admin widgets dropped and another account's untouched, members open /dashboard, a layout saves cleaned and resets, a member's width is kept in range, a contact pins) |
| Bill alerts | Alerts three days before a renewal show the bill name and due date, never the amount; sign-out turns them off on the device | `check:display`, `check:push`; delivery by hand |
| Budget (Cashew) | The app loads with this account's colours and font; the page header (Budget, Money › Budget) and the 9 core tabs open their screens with one scroll row at most; Settings › Budget tools opens More, Settings, Notifications, Backup, About, Categories, Edit Titles and Edit Budgets in the frame (Activity Log through More); `/budget?open=settings`, `?tab=categories` and `?tab=edit-titles` land there; Load sample data fills every tab (accounts, budgets, goal, subscriptions, bills, loans, transactions) and Clear sample data removes only those, leaving your own accounts and records | `check:cashew`, Smoke (the Cashew files answer; the three old links redirect); the Budget tools pills by hand |
| Net Worth | Accounts, cards, loans; account numbers sealed and shown only after the password; a card's limit used in ten segments | `check:rotate` (sealing), Smoke; reveal by hand |
| Fitness | Log a weigh-in, upload a report, start and end a diet, target bands, odd weigh-ins flagged | `check:fitness`, `check:biomarkers`, Smoke, Access, Browser (the Log weight sheet closes when dragged down) |
| My Journey | Add, edit and delete milestones, each account its own | `check:journey`, Access |
| Travel | Add a place from the map, geocoding at most once per save | `check:geocache`, Smoke |
| Contacts | `.vcf` import (iPhone and Android) and export, duplicates skipped | `check:vcard`, Smoke |
| Files | Upload to the account's own Drive, preview, trash and restore, quota | `check:quotas`, `check:storage-api` (needs a running site), Access (each account's own Drive) |
| My IDs | Severity from the expiry date, proofs, activity log | `check:identity`, `check:scan` (ID text), Smoke |
| Vault | Set up and unlock with the master password, recovery key, passkey unlock, entries never readable by the server | `check:vault` (incl. the move's batch rules), `check:webauthn`, Access (vault key; the move: a server-sealed entry seeded by Stage 2 is opened only with the proof, a stale or already-moved entry is skipped, a plain password refused), Browser (set up, lock, open with the master password); passkey, recovery key and the move card's own run by hand |
| Settings | Display settings apply everywhere, sidebar layout, looks | `check:display`, `check:sidebar`, `check:looks`, `check:palettes`, `check:colors` |
| Error log | Browser and server errors arrive scrubbed (no amounts, emails or members' messages), only the admin reads them, reports are bounded, rows go after 30 days | `check:errorlog`, Smoke (`/api/settings/errors`), Access (report, scrub, member refused) |
| Installed app | Install offer, offline page, update prompt, kill switch, nothing private cached | `check:pwa`, Smoke (manifest, `sw.js` never cached, launch screens) |
| Backups | Daily encrypted backup to the admin's Drive; monthly restore with sealed fields opening | `check:backup`, `restore-test.yml` |

## Browser tests

The tests are in `apps/web/e2e`, and Stage 2 runs them. On a desktop: a wrong then a right password; a transaction added after hiding amounts with the form half-typed; the Vault set up, locked and opened with the master password; a member sent from `/settings`, `/vault` and `/banking` to their own page. On a touch phone at 390px: swiping a task completes it; the Log weight sheet closes when its handle is dragged down; Spending's and Net Worth's headers keep their titles clear of buttons at 390 and 320px. A failed test's screenshots and trace are uploaded with the run for 7 days.

## By hand after a release

The browser tests run in Chromium, so these still need a real phone or a person:

- Phone: install from Safari and Chrome; the update prompt after a release; bill alerts arriving without amounts; anything that only Safari does.
- Light and dark at 320, 390 and 1024px: the currency menu, the install banner, and pages without a browser test.
- Vault: open with the recovery key and with a passkey.
