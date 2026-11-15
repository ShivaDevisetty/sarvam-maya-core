# sarvam-maya-core

**My Universe!, My rules.**

**One private dashboard for the whole of my life admin: calendar, to-dos, notes, fitness, spending, net worth, contacts, travel, files and IDs. It's mine, it runs on free services, and nothing in it is shared with anyone I haven't given a login to.**

[![DEV pipeline](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/workflows/dev.yml/badge.svg?branch=feat/sarvam-maya-core)](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/workflows/dev.yml)
![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Prisma 5](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)
![Flutter](https://img.shields.io/badge/Flutter-3.47-02569B?logo=flutter&logoColor=white)
![WebAuthn Passkeys](https://img.shields.io/badge/Auth-WebAuthn_Passkeys-4285F4?logo=passkey&logoColor=white)
![Hosted on Vercel](https://img.shields.io/badge/hosted_on-Vercel_Hobby-000000?logo=vercel&logoColor=white)
![Costs](https://img.shields.io/badge/monthly_cost-%240-16a34a)
![Private](https://img.shields.io/badge/repo-private-004741)

[Deploying](#deploying-it-online) · [How to use](#how-to-use) · [Screenshots](#screenshots) · [How it works](#how-it-works) · [Privacy](#privacy-and-security) · [FAQ](#faq) · [Docs](docs/README.md) · [Deploy guide](docs/deploy.md) · [Design system](DESIGN.md) · [Decisions](docs/adr/)

> 📷 Will attach proof later.

---

## Contents

- [Live site](#live-site)
- [Why this exists](#why-this-exists)
- [What it does](#what-it-does)
- [Deploying it online](#deploying-it-online), with [troubleshooting](#troubleshooting) and [using it on a phone](#use-it-on-your-phone)
- [How to use](#how-to-use)
- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [Privacy and security](#privacy-and-security)
- [Limitations](#limitations)
- [FAQ](#faq)
- [Flutter mobile app](#flutter-mobile-app)
- [Development](#development)
- [Licence](#licence)

## Live site

**https://sarvam-maya-core.vercel.app** (Vercel Hobby, Neon database). It changes only through the PROD pipeline; DEV is https://sarvam-maya-core-dev.vercel.app ([deploy.md](docs/deploy.md#3a-dev-and-prod-adr-0009)).

> **Temporary login.** This is the first password, kept here only while the app is being built. Anyone who can read this file can sign in, so change it in **Settings → Security** as soon as the app is done, then delete this table. The database, encryption and session secrets are never in the repo; they live in Vercel and secure environment variables.

| Account | Email | Password |
|---|---|---|
| Admin | `admin@dashboard.local` | Reset 2026-11-06; kept in your password manager, not in this file |

This login works only on this address. The DEV site has its own database and passwords. Five wrong passwords block an email for 15 minutes.

## Why this exists

My life admin was spread over too many places: a calendar app, a to-do app, a notes app, a fitness tracker, a spreadsheet for spending, another one for net worth, a folder of scanned IDs with expiry dates I kept forgetting, and a password manager on the side. Each one had its own login, its own idea of what my data was, and its own reason to show me ads or sell me a plan.

sarvam-maya-core puts all of it in one place that I own. It has my rules: no ads, no tracking, no bank connections, no AI reading my records, and nothing paid. The code is mine, the data sits in my own database and my own Google Drive, and passwords stay in my own CyberArk-style native Vault, where they belong.

It started life as a home server. It now runs on free hosted services, so it works from any country on a laptop or a phone ([ADR 0005](docs/adr/0005-hosted-on-vercel-neon-drive.md) explains why).

## What it does

- **Home.** One of your own videos from Files plays full-screen behind a glass info bar: the time, days left in the year, today's reminders, and your net worth (tap to switch between ₹ and $). Press **Ctrl+K** or **/** anywhere to search everything: modules, actions and your own records.
- **Calendar.** Day, work-week, week and month views, repeating events, and United States and India public holidays you can switch on and off.
- **To-Do.** Smart lists (Today, Scheduled, Important, All, Completed) and your own lists. Type "pay rent by Oct 5 !" and the date and importance are worked out for you. Overdue tasks stay on Today until they're done.
- **Notes.** Three panes like Apple Notes: folders, #tags, pinned notes and Recently Deleted, with checklists, bullets, headings and bold in plain text.
- **My Journey.** Your life story in one place: schooling, degrees, jobs, achievements, asset goals with progress bars (a dream home's stages, a car fund, grams of gold against a target), sports and horse riding, and 1-, 3- and 10-year horizons. It opens as the **Living Realm**, an illustrated landscape of nine landmarks, from the Childhood Meadows cottage to the Celestial Peaks observatory, each with a pill for its milestone and progress (tap one for its story and a progress slider) at Dawn, Day or Twilight, or as **Chronicles**, with tabs and a printable resume. Certificates or blueprints attach to your own Google Drive. Every member has their own.
- **Fitness.** Weight, body fat and resting heart rate on one chart, with a 7-day average, a projection from your last month and a target band you set. DEXA scans, blood reports, diet periods (kcal a day, from and to) and notes on one timeline.
- **Spending.** Drop a bank or card statement on the page to import it. Income, spending, net saved and savings rate for the month, Cashew's categories (its pictures or an emoji, its colours and editor), native Cashew-styled budget cards with fluid physics, top merchants, recurring payments, and Scan receipt, which reads a receipt photo in the browser (iPhone HEIC included) to fill the form and stores nothing. The currency dropdown in the page header filters to USD or INR, or converts every amount to any other currency at the day's rate.
- **Budget.** The [Cashew](https://github.com/jameskokoska/Cashew) app with a small patch ([apps/web/public/cashew-source/cashew.patch](apps/web/public/cashew-source/cashew.patch)): accounts in any currency, categories with emoji, budgets, goals, long-term loans, subscriptions and scheduled transactions. Its 9 core pages are tabs under the page header, like Spending's, and Subscriptions, Scheduled and Loans have full-width lists; its settings, backup, categories, titles and other utility screens are in **Settings › Budget tools**. It follows the app's colours, language and display settings. It keeps its own data in the browser, separate from Spending ([ADR 0007](docs/adr/0007-cashew-budget.md)).
- **Net Worth.** Bank accounts, credit cards, loans, investments, cash, money you owe or have lent, and statements. Net worth, assets and liabilities over time. Account, routing and loan numbers are encrypted and only shown after you re-enter your password. Exchange rates come from the European Central Bank (Frankfurter, no key).
- **Contacts.** Birthdays and anniversaries coming up, people you haven't been in touch with for 90 days, column filters, and vCard (.vcf) import and export.
- **Travel.** Every place you've been, plan to go or dream of, on a map. Click the map to add a place; countries visited out of 195 and the regions you've covered. Reverse geocoding queries an internal PostgreSQL Geocache first, preventing rate limit errors.
- **Files.** Photos, Videos, Documents and Zips, with folders, previews (including iPhone HEIC photos and videos that seek), hidden files, a Trash and duplicate finding. Every module's uploads land in **Records** (My IDs, Fitness, Net Worth, Spending), so nothing gets lost.
- **My IDs.** Passports, licences, insurance cards and visas, each checked like a security finding: expired is High, expiring within 90 days is Medium. Attach photos or PDFs of each one, and export the list as CSV.
- **Vault.** Password and secrets manager in Cashew design, encrypted on the server with AES-256-GCM. A master password opens it, a view password and a reason are asked before any password is shown, and it has a password generator, breach checks and encrypted backups you can restore. Biometric unlock (Touch ID, Face ID, Windows Hello) works on devices that support the WebAuthn PRF extension.
- **Help.** Members open tickets from a Help button: questions, problems or a request for more storage. Admins answer in the Support inbox under Settings › Users. It all stays in your own database, with no outside service.
- **Settings.** Cashew's look: an accent colour (Cashew's nine, the 30 earlier two-tone palettes that also paint the sidebar, or your own) that colours the whole app, Material You, light, dark or full black, four icon styles, and sidebar groups you can rename and rearrange. **Formatting** applies everywhere, Budget included: primary currency, number format (or follow the currency, so rupees keep lakh grouping), percentage decimals, first day of the week, and date and time format. **Accessibility & motion**: animations, counting numbers, more text contrast and compact page headers. Also a Control Center, Data & Storage (Google Drive, uploads, cleanup, export and import, audit log), one admin, and up to 14 invited members with their own Spending and Fitness. The Users page shows how many of the 15 places are taken, and every account can stay signed in on a phone, a tablet and a computer at once.
- **Everywhere.** Cashew's style across every page: the Metropolis font, a big centred page header that pins as you scroll, a clock in the sidebar, filter pills and a floating add button. To-Do lists, Notes tags, contact relationships, ID types, file folders, trips, loans, investments and cash each take a picture or an emoji and a colour.

## Deploying it online

Production is **Vercel Hobby** (the app) + **Neon** (Postgres) + **Google Drive** (files) + **Native Vault** (passwords). All free for personal use, with no card needed. The full guide is [docs/deploy.md](docs/deploy.md). In short:

1. **Neon:** create a Postgres 16 project in US East and copy the pooled and direct connection strings.
2. **Google Cloud:** enable the Drive API, create an OAuth client (Web application) with the redirect URI `https://<your-app>.vercel.app/api/storage/drive/callback`, and set the consent screen to **In production**.
3. **Vercel:** import this repo with **Root Directory `apps/web`** and add the environment variables listed in [.env.example](.env.example).
4. **Database:** the pipelines apply migrations ([deploy guide](docs/deploy.md#3a-dev-and-prod-adr-0009)). Seed each database once, with `SEED_ADMIN_PASSWORD` set: the seed refuses the placeholder passwords on any database that isn't local.
5. **Drive:** sign in and click **Connect Google Drive** in Settings → Data & Storage.

### DEV and live

Nothing runs on a laptop. **DEV** is https://sarvam-maya-core-dev.vercel.app, a Vercel preview on the Neon branch `dev`: the DEV pipeline deploys it from `feat/sarvam-maya-core`. **Live** changes only through the PROD pipeline. Setup: [deploy guide](docs/deploy.md#3a-dev-and-prod-adr-0009).

### Troubleshooting

| Problem | Fix |
|---|---|
| Sign-in says "Invalid email or password" with the right password | That database hasn't been seeded. On DEV, run the DEV pipeline by hand. |
| "Too many sign-in attempts. Wait 15 minutes" | Five wrong passwords for one email (or 20 from one address) lock sign-in for 15 minutes. Wait, then try again. |
| "FIELD_ENCRYPTION_KEY is missing or not 32 bytes of base64" | Set `FIELD_ENCRYPTION_KEY` on Vercel to the output of `openssl rand -base64 32`, then redeploy. |
| Uploads say "Connect Google Drive first" | Connect Drive in **Settings → Data & Storage**. |
| Google Drive worked, then stopped after about a week | The Google OAuth app is still in *Testing*. Set it to **In production** ([deploy guide](docs/deploy.md#2-google-drive-files)), then **Reconnect**. |
| VS Code underlines `url` and `directUrl` in `schema.prisma` | The Prisma extension checks against Prisma 7. This project uses Prisma 5, where both are correct; `npx prisma validate` is the real check. |

### Use it on your phone

Open your Vercel address on the phone and choose **Add to Home Screen** (Safari: the Share button; Chrome: the ⋮ menu). It then opens full-screen with its own icon, like an app. It still needs an internet connection and a sign-in.

> 📷 Will attach proof later.

## How to use

### Plan your day

1. Open **To-Do** and type a task in the box at the top. "Renew passport next Friday" gets a date; a `!` marks it important.
2. **Today** shows what's due and what's overdue; **Scheduled** shows everything with a date, grouped by week and month.
3. Add events in **Calendar** (click an empty slot) and switch the holiday layers on the left.

### Track money

1. In **Spending**, add expenses and income, set a budget per category, use **Scan receipt** to read a total from a photo, and **Import CSV** to bring in a bank or card statement. You can also drop the file at the top of Spending. You map the columns, review every row, and only the rows you tick are added, all together or not at all. Each row starts in the category you've used for that merchant before, or a built-in rule, and you can change it on the row. The file is read in your browser.
2. In **Net Worth**, add your accounts, cards, loans, investments and cash. Each record can have statements attached; they're kept in Files › Records › Net Worth.
3. Use the currency dropdown at the top of the page. **USD** or **INR** shows only that currency's records; any other currency shows every amount converted at the day's rate. Records keep their own currency.

### Keep documents safe

1. Add each ID to **My IDs** with its issue and expiry dates. The tiles at the top tell you what has expired and what's expiring within 90 days.
2. Attach a photo or PDF of each one. It goes to Files › Records › My IDs.
3. Everything else goes in **Files**: drop it on the right shelf, or into a folder inside it.

### Look after yourself

1. In **Fitness**, log your weight (and body fat if you have it), upload DEXA scans and blood reports, and start a diet with its daily calories.
2. The chart shows the trend for the last month, three months, year, or all of it, with diet periods shaded.

### Back it up and take it with you

1. **Settings → Data & Storage → Export** downloads everything as one zip: money and dated tasks as CSV (each currency with its own subtotal), notes as Markdown, and every record as JSON. Tick **Include the files** for the files too.
2. **Import** reads an export back and adds only what's missing.
3. **Vault → Export Backup** makes an encrypted `.enc.json` of your passwords, protected by a passphrase you choose. The zip doesn't replace it.
4. The database is also backed up every day, encrypted, to the admin's own Google Drive ([deploy guide](docs/deploy.md#5-database-backup)). The export is still the easiest copy to keep yourself.

## Screenshots

> 📷 Will attach proof later. Screenshots of these screens will be added once the restyle settles:

- **Spending:** spent, income, net saved and savings rate, income against spending, categories, budgets and top merchants.
- **Budget:** Cashew's pages as tabs along the top.
- **Calendar:** an Outlook-style week with two mini months, calendar layers and upcoming holidays.
- **To-Do:** smart lists on the left, and tables grouped into Overdue, Today and later on the right.
- **Fitness:** weight and body fat with the trend, then one timeline of weigh-ins, DEXA scans, reports and notes.
- **My IDs:** each document checked like a finding: expired, expiring soon, no expiry date, or valid.
- **Files:** four shelves and the Records each module keeps.
- **Settings:** palettes, Formatting, Accessibility & motion, and Data & Storage.

## How it works

```mermaid
flowchart LR
  P[Phone or laptop browser<br/>PWA standalone] -- "pages and API calls" --> V[Vercel functions<br/>Next.js app]
  V -- "records & geocache" --> N[(Neon Postgres)]
  P -- "file uploads go straight<br/>to the account's own Drive" --> G[(Each account's Google Drive<br/>sarvam-maya-core folder)]
  V -- "downloads stream back,<br/>Range for videos" --> G
  C[Vercel cron, daily] --> V
  P -- "WebAuthn / Passkeys<br/>biometric unlock" --> W[Local Secure Hardware<br/>Touch ID / Face ID / Hello]
```

- **One Next.js app** (App Router, TypeScript, Tailwind) serves the pages and the API. Every API route checks that you're signed in before it touches the database. Most need an admin; Spending and Fitness also admit invited members, on their own data.
- **Records live in Postgres** (Neon in production), through Prisma. Each record belongs to the account that made it: the admin or a member.
- **Every account's files go to its own Google Drive** (ADR 0011, 0012), so the host stores and pays for no one's files. Receipt scans are read in the browser and never stored. Cloudflare R2 is read-only, for Fitness files uploaded before 2026-11-06.
- **Files live in your Google Drive**, in a folder the app creates and is the only one allowed to see (the `drive.file` permission). The browser sends files straight to Drive, because a Vercel function only accepts 4.5 MB per request; downloads stream back through the app, so videos can seek.
- **Vault storage** keeps secrets encrypted in Postgres with AES-256-GCM. The server does the encrypting, with `FIELD_ENCRYPTION_KEY`, so this is not zero-knowledge.
- **Timed work** is one daily cron, `/api/cron/daily-runner`: it sends bill alerts, then empties old Trash and clears old sign-in attempts.

## Privacy and security

| What | Where it's kept | Who can see it |
|---|---|---|
| Your records (tasks, notes, money, fitness, contacts, trips, IDs) | Your Neon database | The admin. An invited member sees only their own Spending and Fitness records |
| Locked banking numbers, the Google Drive connection | The same database, encrypted with AES-256-GCM (`FIELD_ENCRYPTION_KEY`) | Shown only after you re-enter your password; the Drive token is never sent to the page |
| Files and photos | Your Google Drive, in the app's own folder | You, and the app through its `drive.file` permission |
| Passwords & Vault items | Your Neon database, encrypted on the server with AES-256-GCM (`FIELD_ENCRYPTION_KEY`) | Shown only after the master password and a view password. Anyone holding that key and the database could read them |

What leaves the app, and where to:

| Feature | What's sent | To |
|---|---|---|
| Travel | A place name, once when you save it (cached in PostgreSQL Geocache) | OpenStreetMap Nominatim (map tiles load in your browser) |
| Fitness files uploaded before 2026-11-06, if R2 was set up | The file itself | Your Cloudflare R2 bucket (read-only now) |
| Net Worth currency | Nothing personal: a request for the day's rates | Frankfurter (ECB rates), and currency-api through jsDelivr for the currencies it doesn't cover |
| Vault breach check | The first 5 characters of the password's SHA-1 hash, never the password | Have I Been Pwned |
| Calendar holidays | The year | Nager.Date and Google's public holiday calendar |
| Receipt scan, HEIC photos | Nothing: both run in your browser | — |

Sign-in is rate-limited (5 wrong passwords per email or 20 per address within 15 minutes), session cookies are Secure on https, and sign-up needs a one-time invite.

## Limitations

- **15 accounts at most.** One admin and 14 members, which keeps the app inside the free plans. A pending invite holds a place. To free one, deactivate a member and delete them, which removes their records and files for good.
- **One admin, and no password reset by email.** If a password is forgotten the app can't reset it. A member can be deleted and invited again, which loses their records; for the admin, the [deploy guide](docs/deploy.md#8a-locked-out-of-the-admin-account) has the steps.
- **Members get Spending, Fitness and My Journey only.** An invited member has their own Spending, Fitness and My Journey and a Help button to message the admin, and there's no sharing between accounts. They change their own password on the Account page.
- **Online only.** The home-screen app needs a connection and a sign-in. Offline it shows a message, not your records.
- **Backups need setting up.** A daily encrypted database backup to the admin's Google Drive runs once its GitHub secrets are added and Drive is connected ([deploy guide](docs/deploy.md#5-database-backup)). Uploaded files live in each account's own Drive and aren't part of it.
- **Notifications need setting up.** The bell shows alerts in the app. Push to your phone stays off until the VAPID keys are set ([deploy guide](docs/deploy.md#3b-optional-services)), and the Vercel cron sends them once a day.
- **Free-tier limits.** Imports are at most 4.5 MB (an export without files), a long job such as an export with files gets 5 minutes, the cron runs once a day, and Neon takes a moment to wake up after a quiet spell.
- **Files aren't encrypted by the app.** They're as private as your Google account. Locked banking numbers are encrypted; documents and photos are not.
- **Everything is entered by hand.** There are no bank, fitness-tracker or calendar connections, on purpose.

## FAQ

**Does it cost anything?**
No. Vercel Hobby, Neon's free plan and Google Drive cost nothing for personal, non-commercial use, none of them asks for a card, and the Vault is part of the app.

**Can anyone find it on the internet?**
They can reach the sign-in page if they know the address, but nothing else. Sign-up needs a one-time invite from an admin, and every page and API route needs a signed-in account.

**Where are my files, really?**
In your own Google Drive, in a folder called `sarvam-maya-core`, with `Files` and `Banking` inside. You can see them in Drive, but leave them there: the app keeps track of each file by its Drive id.

**What happens if I lose `FIELD_ENCRYPTION_KEY`?**
The locked banking numbers, the Vault's passwords and the Drive connection can't be read any more. Drive can be connected again, and passwords can be restored from an encrypted backup (`.enc.json`). Keep the key offline, not in the Vault: the Vault can't open without it.

**How does the Vault protect my secrets?**
Passwords are encrypted on the server with AES-256-GCM and stored in the database. It isn't zero-knowledge: the server holds the key, so `FIELD_ENCRYPTION_KEY` must stay secret. You open the Vault with your master password, or with biometrics on devices that support it, and a view password is asked before any password is shown.

**Is there a phone app?**
Add the web app to your home screen for a full-screen icon. It needs a connection; without one it shows an offline page, and no private records are stored on the device. A Flutter app is in `apps/mobile/`, but it isn't published in any app store.

## Flutter mobile app

A separate client for the web, Android and iPhone, in Cashew's style. It signs in to the live site: Home, Spending and Net Worth read live data, while To-Do and Appearance stay on the device ([ADR 0006](docs/adr/0006-flutter-client.md)).

```
cd apps/mobile
flutter pub get
flutter run -d chrome          # or: flutter analyze, flutter test, flutter build web
```

Details are in [apps/mobile/README.md](apps/mobile/README.md). Android builds need Android Studio; iPhone builds need a Mac.

## Development

Everything below runs in `apps/web/` unless noted.

```
npx tsc --noEmit              # type-check
npm run build                 # production build (runs prisma generate first)
npx prisma validate           # schema check
npm run check:storage         # one of the logic checks; also calendar, quickadd, scan, photoframe,
                              # buddy, identity, vcard, taskdates, fitness, notes, categories, categoryrules, biomarkers,
                              # cashew, looks, display, sidebar, vault, webauthn, push, geocache, quotas, invites,
                              # currency, statement, palettes, colors
AUDIT_URL=<DEV site> npm run check:storage-api   # against the DEV site: sign-in refusals, cron secret, settings, export
AUDIT_URL=<DEV site> npm run audit:ui            # accessibility and performance, in headless Chrome
```

**Pipelines** (ADR 0009): nothing runs locally. The **DEV pipeline** ([`.github/workflows/dev.yml`](.github/workflows/dev.yml)) runs on every push to `feat/sarvam-maya-core` and on pull requests, in stages. Web **Checks** (type-check, Prisma validation, the colour and palette checks, no secrets tracked) then **Build & test** (a fresh database built from every migration and seeded, a production build, a smoke test of every page and API as the admin, the Data & Storage checks, and the helpdesk, capacity and session checks), and **Flutter** (analyze, widget tests, web build) when `apps/mobile/` changes. The **PROD pipeline** ([`.github/workflows/prod.yml`](.github/workflows/prod.yml)) migrates Neon and deploys the live site, by hand from `main`.

Rules for changing things are in [CLAUDE.md](CLAUDE.md) (it applies to people as well as AI assistants), the design system is in [DESIGN.md](DESIGN.md), and lasting decisions are in [docs/adr/](docs/adr/).

```
apps/web/                       the app (Next.js)
  prisma/                  schema, migrations, seed and demo data
  src/app/(dashboard)/     one folder per module page
  src/app/api/             API routes, one folder per module; cron/daily-runner (jobs in lib/cron.ts)
  src/lib/                 auth, storage (Google Drive), uploads, encryption, module logic and checks
  src/components/          the interface, by module
  src/theme/               the colour scheme (Material 3 roles from one accent) and the palettes
  public/cashew/           Money → Budget: Cashew's web build (GPL-3.0), a separate program in a frame
  public/cashew-source/    our patch to Cashew (cashew.patch), served at /cashew-source/cashew.patch
  scripts/                 checks and the UI audit
  vercel.json              region, the daily cron, automatic deploys off
apps/mobile/               the Flutter client (web, Android, iPhone)
docs/                      index: docs/README.md
  deploy.md                Vercel, Neon, Google Drive, secrets
  data-storage.md          files, Drive, trash, export and import
  ai-reference.md          module-by-module notes and runbooks
  adr/                     architecture decisions
  screenshots/             older screenshots, to be refreshed
.github/workflows/         DEV and PROD pipelines and their stages (ADR 0009)
```

## Licence

This is a private project. There is no open-source licence, so all rights are reserved: the code is mine, and nobody else may copy, change or share it without asking.

Money → Budget is [Cashew](https://github.com/jameskokoska/Cashew), which is GPL-3.0. It runs as a separate program in a frame: its build is in `apps/web/public/cashew/`, our patch to it is served at `/cashew-source/cashew.patch`, and the Budget page shows its licence notice and links to its source ([ADR 0007](docs/adr/0007-cashew-budget.md)). Nothing else in the app is Cashew's code: the colours come from Material Color Utilities and the category search words were written for this app ([ADR 0008](docs/adr/0008-cashew-style.md)). Spending's category pictures are Freepik's, kept with attribution for now.

**If I ever make the repository public,** the plan is the [MIT licence](https://choosealicense.com/licenses/mit/) for the app's own code, with `apps/web/public/cashew/` and `apps/web/public/cashew-source/` staying under the [GPL-3.0](https://choosealicense.com/licenses/gpl-3.0/) and the Freepik pictures under their own terms. Before that, the seed data needs going through, since it holds personal details.

<!-- credits:start: generated by apps/web/scripts/credits.mjs from apps/web/src/data/credits.json; edit that file, not this section -->
It's built on open-source work, used under their own licences. **Settings → Credits** in the app lists the same credits with how each one is used, and [docs/icon-sources.md](docs/icon-sources.md) covers the icon sets.

- **Web app:** [Next.js](https://github.com/vercel/next.js) (MIT), [React](https://github.com/facebook/react) (MIT), [Prisma](https://github.com/prisma/prisma) (Apache-2.0), [NextAuth](https://github.com/nextauthjs/next-auth) (ISC), [Motion (framer-motion)](https://github.com/motiondivision/motion) (MIT), [Leaflet](https://github.com/Leaflet/Leaflet) (BSD-2-Clause), [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0 (engine), MIT (English data)), [heic-to](https://github.com/hoppergee/heic-to) (LGPL-3.0), [chrono-node](https://github.com/wanasit/chrono) (MIT), [fflate](https://github.com/101arrowz/fflate) (MIT), [world-countries](https://github.com/mledoze/countries) (ODbL-1.0), [Material Color Utilities](https://github.com/material-foundation/material-color-utilities) (Apache-2.0), [lucide](https://github.com/lucide-icons/lucide) (ISC), [Rive web runtime](https://github.com/rive-app/rive-wasm) (MIT), [Wobnimo](https://github.com/Pouryaak/wobnimo) (MIT), [AWS SDK for JavaScript](https://github.com/aws/aws-sdk-js-v3) (Apache-2.0), [bcryptjs](https://github.com/dcodeIO/bcrypt.js) (MIT), [web-push](https://github.com/web-push-libs/web-push) (MPL-2.0), [zod](https://github.com/colinhacks/zod) (MIT), [clsx](https://github.com/lukeed/clsx) (MIT), [Cashew](https://github.com/jameskokoska/Cashew) (GPL-3.0).
- **Build and checks:** [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) (MIT), [PostCSS and Autoprefixer](https://github.com/postcss/postcss) (MIT), [TypeScript and ts-node](https://github.com/microsoft/TypeScript) (Apache-2.0 (TypeScript), MIT (ts-node)), [Node.js, React and DOM type definitions](https://github.com/DefinitelyTyped/DefinitelyTyped) (MIT), [Vercel CLI](https://github.com/vercel/vercel) (Apache-2.0), [Playwright](https://github.com/microsoft/playwright) (Apache-2.0).
- **Flutter app:** [Flutter](https://github.com/flutter/flutter) (BSD-3-Clause), [flutter_animate](https://github.com/gskinner/flutter_animate) (BSD-3-Clause), [fl_chart](https://github.com/imaNNeo/fl_chart) (MIT), [app_links](https://github.com/llfbandit/app_links) (Apache-2.0), [Flutter and Dart team packages](https://github.com/flutter/packages) (BSD-3-Clause), [flutter_svg](https://pub.dev/packages/flutter_svg) (MIT).
- **Icons and pictures:** [Freepik (via Cashew)](https://www.flaticon.com/authors/freepik) (Flaticon licence, attribution required), [Material Icons (Round)](https://github.com/marella/material-design-icons) (Apache-2.0), [3dicons](https://github.com/realvjy/3dicons) (CC0-1.0), [Rive Animated Icons](https://github.com/nikkieke/rive_animated_icons) (MIT).
- **Fonts:** [Metropolis](https://github.com/dw5/Metropolis) (Public domain), [Bruno Ace SC](https://fonts.google.com/specimen/Bruno+Ace+SC) (OFL-1.1), [Rajdhani](https://fonts.google.com/specimen/Rajdhani) (OFL-1.1).
- **Development tools:** [Ponytail](https://github.com/DietrichGebert/ponytail) (MIT), [Context7](https://github.com/upstash/context7), [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp), [Taste Skill](https://github.com/leonxlnx/taste-skill), [Impeccable](https://github.com/pbakaus/impeccable), [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (MIT), [Emil Kowalski's skills](https://github.com/emilkowalski/skills) (MIT), [ECC](https://github.com/affaan-m/ECC) (MIT), [Humanizer](https://github.com/blader/humanizer) (MIT), [Neon agent skills](https://github.com/neondatabase/agent-skills), [context-mode](https://github.com/mksglu/context-mode) (Elastic-2.0), graphify.
- **References:** [Awesome Design MD](https://github.com/VoltAgent/awesome-design-md), [Public APIs](https://github.com/public-apis/public-apis), [Free Icon Resources](https://github.com/noahelhadedy/free-icon-resources), [Free for Dev](https://github.com/ripienaar/free-for-dev).
<!-- credits:end -->


