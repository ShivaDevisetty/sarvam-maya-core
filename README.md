# sarvam-maya-core

**My Universe!, My rules.**

**One private dashboard for the whole of my life admin: calendar, to-dos, notes, fitness, spending, net worth, contacts, travel, files and IDs. It's mine, it runs on free services, and nothing in it is shared with anyone I haven't given a login to.**

[![DEV pipeline](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/workflows/dev.yml/badge.svg?branch=feat/sarvam-maya-core)](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/workflows/dev.yml)
![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Prisma 5](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)
![Flutter](https://img.shields.io/badge/Flutter-3.24_native-02569B?logo=flutter&logoColor=white)
![Cloudflare R2](https://img.shields.io/badge/Storage-Cloudflare_R2-F38020?logo=cloudflare&logoColor=white)
![WebAuthn Passkeys](https://img.shields.io/badge/Auth-WebAuthn_Passkeys-4285F4?logo=passkey&logoColor=white)
![Hosted on Vercel](https://img.shields.io/badge/hosted_on-Vercel_Hobby-000000?logo=vercel&logoColor=white)
![Costs](https://img.shields.io/badge/monthly_cost-%240-16a34a)
![Private](https://img.shields.io/badge/repo-private-004741)

[Quick start](#quick-start) · [Installation](#installation) · [Deploying](#deploying-it-online) · [How to use](#how-to-use) · [Screenshots](#screenshots) · [How it works](#how-it-works) · [Privacy](#privacy-and-security) · [FAQ](#faq) · [Docs](docs/README.md) · [Deploy guide](docs/deploy.md) · [Design system](DESIGN.md) · [Decisions](docs/adr/)

> 📷 Will attach proof later.

---

## Contents

- [Live site](#live-site)
- [Why this exists](#why-this-exists)
- [What it does](#what-it-does)
- [Quick start](#quick-start)
- [Installation](#installation), step by step, with [troubleshooting](#troubleshooting)
- [Deploying it online](#deploying-it-online), and [using it on a phone](#use-it-on-your-phone)
- [How to use](#how-to-use)
- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [Privacy and security](#privacy-and-security)
- [Limitations](#limitations)
- [FAQ](#faq)
- [Flutter app (prototype)](#flutter-app-prototype)
- [Development](#development)
- [Licence](#licence)

## Live site

**https://sarvam-maya-core.vercel.app** (Vercel Hobby, Neon database). It changes only through the PROD pipeline; DEV is the preview of `feat/sarvam-maya-core` ([deploy.md](docs/deploy.md#3a-dev-and-prod-adr-0009)).

> **Temporary logins.** These are the first passwords, kept here only while the app is being built. Anyone who can read this file can sign in, so change both in **Settings → Security** as soon as the app is done, then delete this table. The database, encryption and session secrets are never in the repo; they live in Vercel and secure environment variables.

| Account | Email | Password |
|---|---|---|
| Main admin | `admin@dashboard.local` | `PfsPqHiRzZETFVWpL4x8NeUu` |
| Backup admin (same data) | `backup_admin@dashboard.local` | `Pf-i4bZSf3zRv8zPE3wC33oc` |

Sign-in fails on any other address (preview links like `sarvam-maya-core-xxxx.vercel.app` have no database), and five wrong passwords block that email for 15 minutes.

## Why this exists

My life admin was spread over too many places: a calendar app, a to-do app, a notes app, a fitness tracker, a spreadsheet for spending, another one for net worth, a folder of scanned IDs with expiry dates I kept forgetting, and a password manager on the side. Each one had its own login, its own idea of what my data was, and its own reason to show me ads or sell me a plan.

sarvam-maya-core puts all of it in one place that I own. It has my rules: no ads, no tracking, no bank connections, no AI reading my records, and nothing paid. The code is mine, the data sits in my own database and my own Google Drive, and passwords stay in my own CyberArk-style native Vault, where they belong.

It started life as a home server. It now runs on free hosted services, so it works from any country on a laptop or a phone ([ADR 0005](docs/adr/0005-hosted-on-vercel-neon-drive.md) explains why).

## What it does

- **Home.** One of your own videos from Files plays full-screen behind a glass info bar: the time, days left in the year, today's reminders, and your net worth (tap to switch between ₹ and $). Press **⌘K** (Ctrl+K) anywhere for the command palette.
- **Calendar.** Day, work-week, week and month views, repeating events, and United States and India public holidays you can switch on and off.
- **To-Do.** Smart lists (Today, Scheduled, Important, All, Completed) and your own lists. Type "pay rent by Oct 5 !" and the date and importance are worked out for you. Overdue tasks stay on Today until they're done.
- **Notes.** Three panes like Apple Notes: folders, #tags, pinned notes and Recently Deleted, with checklists, bullets, headings and bold in plain text.
- **Fitness.** Weight with a trend chart, body fat, DEXA scans, blood reports, diet periods (kcal a day, from and to) and notes, on one timeline.
- **Spending.** Income, spending, net saved and savings rate for the month, Cashew's categories (its pictures or an emoji, its colours and editor), native Cashew-styled budget cards with fluid physics, top merchants, recurring payments, and receipt uploads via Cloudflare R2 direct pre-signed URLs with client-side canvas downscaling (<1200px WebP, automatic iOS HEIC conversion). USD and INR are kept separate, or shown together.
- **Budget.** The [Cashew](https://github.com/jameskokoska/Cashew) app with a small patch ([apps/web/cashew.patch](apps/web/cashew.patch)): accounts in any currency, categories with emoji, budgets, goals, long-term loans, subscriptions and scheduled transactions. Its pages (Home, Transactions, Budgets, Goals, Subscriptions, Scheduled, Loans, All Spending) are tabs along the top like Spending's, with an **Edit data** menu for accounts, budgets, categories, titles and goals. Cashew's own sidebar, clock, startup logo, login and About are gone; it follows the app's colours, language and display settings, and its remaining settings open from **Settings › Budget**. **Preview Demo** on its first screen fills it with sample data. For now it keeps its own data in the browser, separate from Spending ([ADR 0007](docs/adr/0007-cashew-budget.md)).
- **Net Worth.** Bank accounts, credit cards, loans, investments, cash, money you owe or have lent, and statements. Net worth, assets and liabilities over time. Account, routing and loan numbers are encrypted and only shown after you re-enter your password. Exchange rates come from the European Central Bank (Frankfurter, no key).
- **Contacts.** Birthdays and anniversaries coming up, people you haven't been in touch with for 90 days, column filters, and vCard (.vcf) import and export.
- **Travel.** Every place you've been, plan to go or dream of, on a map. Click the map to add a place; countries visited out of 195 and the regions you've covered. Reverse geocoding queries an internal PostgreSQL Geocache first, preventing rate limit errors.
- **Files.** Photos, Videos, Documents and Zips, with folders, previews (including iPhone HEIC photos and videos that seek), hidden files, a Trash and duplicate finding. Every module's uploads land in **Records** (My IDs, Fitness, Net Worth, Spending), so nothing gets lost.
- **My IDs.** Passports, licences, insurance cards and visas, each checked like a security finding: expired is High, expiring within 90 days is Medium. Attach photos or PDFs of each one, and export the list as CSV.
- **Vault.** Zero-knowledge client-encrypted password and secrets manager in Cashew design. Features native WebAuthn Passkeys biometric unlock (Touch ID, Face ID, Windows Hello), 2FA secret management, password strength meters, and client PBKDF2 + AES-256-GCM encryption.
- **Settings.** Cashew's look: an accent colour (Cashew's nine, the 30 earlier two-tone palettes that also paint the sidebar, or your own) that colours the whole app, Material You, light, dark or full black, four icon styles, and sidebar groups you can rename and rearrange. **Formatting** applies everywhere, Budget included: primary currency, number format (or follow the currency, so rupees keep lakh grouping), percentage decimals, first day of the week, and date and time format. **Accessibility & motion**: animations, counting numbers, more text contrast and compact page headers. Also a Control Center, Data & Storage (Google Drive, uploads, cleanup, export and import, audit log), and two admin accounts that share the same data.
- **Everywhere.** Cashew's style across every page: the Metropolis font, a big centred page header that pins as you scroll, a clock in the sidebar, filter pills and a floating add button. To-Do lists, Notes tags, contact relationships, ID types, file folders, trips, loans, investments and cash each take a picture or an emoji and a colour.

## Quick start

If you already have Node.js 20, Git and Docker Desktop:

```
git clone https://github.com/ShivaDevisetty/sarvam-maya-core.git
cd sarvam-maya-core
cp .env.example .env
docker compose up -d
docker exec sarvam-maya-core-app npx prisma migrate deploy
docker exec sarvam-maya-core-app npx prisma db seed
```

Then open **http://localhost:3000** and sign in as `admin@dashboard.local` / `changeme-admin`. New to this? Follow the steps below.

## Installation

This is how to run it on your own computer, for trying it out or developing. To put it online, see [Deploying it online](#deploying-it-online).

### Step 1: Install the tools

| Tool | Why | Get it |
|---|---|---|
| **Git** | Downloads the code | [git-scm.com](https://git-scm.com/), or `winget install Git.Git` |
| **Docker Desktop** | Runs Postgres and the app in containers | [docker.com](https://www.docker.com/products/docker-desktop/) |
| **Node.js 20 or newer** (optional) | Only to run commands outside Docker | [nodejs.org](https://nodejs.org/) |

Open a new terminal and check:

```
git --version
docker --version
```

### Step 2: Download it and add your settings

```
git clone https://github.com/ShivaDevisetty/sarvam-maya-core.git
cd sarvam-maya-core
cp .env.example .env
```

Open `.env` and set at least these two. Each one is any long random value; `openssl rand -base64 32` makes one:

- `NEXTAUTH_SECRET`: signs your sign-in sessions
- `FIELD_ENCRYPTION_KEY`: encrypts the locked banking numbers and the Google Drive connection. **Keep a copy somewhere safe** (such as an encrypted export of your Vault). Without this exact key, those values can't be read again.

Everything else has a sensible default for local use. [.env.example](.env.example) explains every variable.

### Step 3: Start it

```
docker compose up -d
```

The first start builds the image and installs packages, which takes a few minutes. Then create the database tables and the two accounts (only the first time):

```
docker exec sarvam-maya-core-app npx prisma migrate deploy
docker exec sarvam-maya-core-app npx prisma db seed
```

### Step 4: Sign in

Open **http://localhost:3000**:

- Administrator: `admin@dashboard.local` / `changeme-admin`
- Admin_Backup: `backup_admin@dashboard.local` / `changeme-backup`

These placeholder passwords only work on a database on your own machine. Change them in **Settings → Privacy & Security** anyway.

### Step 5 (optional): Demo data

To see every screen with something in it:

```
docker exec sarvam-maya-core-app npm run demo              # add it
docker exec sarvam-maya-core-app npm run demo -- --remove  # take it all out again
```

Every demo row has an id starting `demo_`, so removing it never touches your own records.

### Updating

```
git pull
docker compose up -d --build
docker exec sarvam-maya-core-app npx prisma migrate deploy
```

### Troubleshooting

| Problem | Fix |
|---|---|
| `port is already allocated` on 3000 or 5432 | Another app is using it. Set `APP_HOST_PORT` or `POSTGRES_HOST_PORT` in `.env` (and change `NEXTAUTH_URL` to match), then `docker compose up -d`. |
| Sign-in says "Invalid email or password" with the right password | The seed hasn't run yet: run the `prisma db seed` command in Step 3. |
| "Too many sign-in attempts. Wait 15 minutes" | Five wrong passwords for one email (or 20 from one address) lock sign-in for 15 minutes. Wait, then try again. |
| "FIELD_ENCRYPTION_KEY is missing or not 32 bytes of base64" | Set `FIELD_ENCRYPTION_KEY` in `.env` to the output of `openssl rand -base64 32`, then restart. |
| `npm run demo` fails on Windows outside Docker | Its command is written for a Unix shell. Run it inside the container, as in Step 5. |
| Uploads say "Connect Google Drive first" | That's the online version: connect Drive in **Settings → Data & Storage**. Locally, uploads are saved in `./storage` without Drive. |
| Google Drive worked, then stopped after about a week | The Google OAuth app is still in *Testing*. Set it to **In production** ([deploy guide](docs/deploy.md#2-google-drive-files)), then **Reconnect**. |
| VS Code underlines `url` and `directUrl` in `schema.prisma` | The Prisma extension checks against Prisma 7. This project uses Prisma 5, where both are correct; `npx prisma validate` is the real check. |

## Deploying it online

Production is **Vercel Hobby** (the app) + **Neon** (Postgres) + **Google Drive** (files) + **Native Vault** (passwords). All free for personal use, with no card needed. The full guide is [docs/deploy.md](docs/deploy.md). In short:

1. **Neon:** create a Postgres 16 project in US East and copy the pooled and direct connection strings.
2. **Google Cloud:** enable the Drive API, create an OAuth client (Web application) with the redirect URI `https://<your-app>.vercel.app/api/storage/drive/callback`, and set the consent screen to **In production**.
3. **Vercel:** import this repo with **Root Directory `apps/web`** and add the environment variables listed in [.env.example](.env.example).
4. **Database:** run `npx prisma migrate deploy` and `npx prisma db seed` against Neon from your laptop, with `SEED_ADMIN_PASSWORD` and `SEED_BACKUP_PASSWORD` set (the seed refuses the placeholder passwords on any database that isn't local).
5. **Drive:** sign in and click **Connect Google Drive** in Settings → Data & Storage.

### Use it on your phone

Open your Vercel address on the phone and choose **Add to Home Screen** (Safari: the Share button; Chrome: the ⋮ menu). It then opens full-screen with its own icon, like an app. It still needs an internet connection and a sign-in.

> 📷 Will attach proof later.

## How to use

### Plan your day

1. Open **To-Do** and type a task in the box at the top. "Renew passport next Friday" gets a date; a `!` marks it important.
2. **Today** shows what's due and what's overdue; **Scheduled** shows everything with a date, grouped by week and month.
3. Add events in **Calendar** (click an empty slot) and switch the holiday layers on the left.

### Track money

1. In **Spending**, add expenses and income, set a budget per category, and use **Scan receipt** to read a total from a photo.
2. In **Net Worth**, add your accounts, cards, loans, investments and cash. Each record can have statements attached; they're kept in Files › Records › Net Worth.
3. Switch between **$ USD**, **₹ INR** and **Both** at the top. Amounts are never mixed: each currency keeps its own totals unless you ask for one converted figure.

### Keep documents safe

1. Add each ID to **My IDs** with its issue and expiry dates. The tiles at the top tell you what has expired and what's expiring within 90 days.
2. Attach a photo or PDF of each one. It goes to Files › Records › My IDs.
3. Everything else goes in **Files**: drop it on the right shelf, or into a folder inside it.

### Look after yourself

1. In **Fitness**, log your weight (and body fat if you have it), upload DEXA scans and blood reports, and start a diet with its daily calories.
2. The chart shows the trend for the last month, three months, year, or all of it, with diet periods shaded.

### Back it up and take it with you

1. **Unified Offline JSON Backup:** [`/api/export`](/api/export) downloads all user transactions, budgets, categories, accounts, and encrypted zero-knowledge vault blobs as a single JSON file (`family-backup-YYYY-MM-DD.json`).
2. **Settings → Data & Storage → Export** downloads everything as one zip: money and dated tasks as CSV (each currency with its own subtotal), notes as Markdown, and every record as JSON. Tick **Include the files** for the files too.
3. **Import** reads an export back and adds only what's missing.
3. There's no automatic database backup yet, so export now and then and keep the zip somewhere safe.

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
  P -- "receipt uploads" --> R2[(Cloudflare R2<br/>direct pre-signed PUT)]
  P -- "file uploads go straight<br/>to Drive (any size)" --> G[(Google Drive<br/>sarvam-maya-core folder)]
  V -- "downloads stream back,<br/>Range for videos" --> G
  C[Vercel cron, daily] --> V
  P -- "WebAuthn / Passkeys<br/>biometric unlock" --> W[Local Secure Hardware<br/>Touch ID / Face ID / Hello]
```

- **One Next.js app** (App Router, TypeScript, Tailwind) serves the pages and the API. Every API route checks that you're signed in as an admin before it touches the database.
- **Records live in Postgres** (Neon in production), through Prisma. Each record belongs to a data owner; the backup admin works on the main admin's data.
- **Receipts live in Cloudflare R2** via direct pre-signed PUT uploads after client-side HTML5 canvas downscaling (<1200px WebP, dynamic HEIC conversion).
- **Files live in your Google Drive**, in a folder the app creates and is the only one allowed to see (the `drive.file` permission). The browser sends files straight to Drive, because a Vercel function only accepts 4.5 MB per request; downloads stream back through the app, so videos can seek.
- **Zero-knowledge vault storage** keeps encrypted secret blobs in Postgres, with client-side WebCrypto AES-256-GCM decryption and native WebAuthn Passkeys hardware authentication.
- **Timed work** is a daily cron that empties old Trash and clears old sign-in attempts.
- **Locally**, Docker Compose runs Postgres and the app, and files are saved in `./storage` until you connect Drive.

## Privacy and security

| What | Where it's kept | Who can see it |
|---|---|---|
| Your records (tasks, notes, money, fitness, contacts, trips, IDs) | Your Neon database | Only the two admin accounts |
| Locked banking numbers, the Google Drive connection | The same database, encrypted with AES-256-GCM (`FIELD_ENCRYPTION_KEY`) | Shown only after you re-enter your password; the Drive token is never sent to the page |
| Files and photos | Your Google Drive, in the app's own folder | You, and the app through its `drive.file` permission |
| Passwords & Vault items | Native zero-knowledge Postgres blobs (AES-256-GCM); decrypted in browser | Decrypted only by client with master password or WebAuthn Passkey |

What leaves the app, and where to:

| Feature | What's sent | To |
|---|---|---|
| Travel | A place name, once when you save it (cached in PostgreSQL Geocache) | OpenStreetMap Nominatim (map tiles load in your browser) |
| Receipts | Downscaled receipt photos (<1200px WebP) | Cloudflare R2 direct pre-signed URL |
| Net Worth currency | Nothing personal: a request for the day's rates | Frankfurter (ECB rates) |
| Calendar holidays | The year | Nager.Date and Google's public holiday calendar |
| Receipt scan, HEIC photos | Nothing: both run in your browser | — |

Sign-in is rate-limited (5 wrong passwords per email or 20 per address within 15 minutes), session cookies are Secure on https, and there's no public sign-up.

## Limitations

- **Two accounts, one set of data.** There's no sharing with friends yet; it's on the list.
- **Online only.** The phone app needs a connection and a sign-in; there's no offline mode.
- **No automatic database backup yet.** It comes back when the app is finished ([launch checklist](docs/launch-checklist.md)). Until then, use Settings → Export; Neon also keeps a short restore history.
- **No reminders or notifications yet.** Due dates show in the app, but nothing pings your phone.
- **Free-tier limits.** Imports are at most 4.5 MB (an export without files), a long job such as an export with files gets 5 minutes, the cron runs once a day, and Neon takes a moment to wake up after a quiet spell.
- **Files aren't encrypted by the app.** They're as private as your Google account. Locked banking numbers are encrypted; documents and photos are not.
- **Everything is entered by hand.** There are no bank, fitness-tracker or calendar connections, on purpose.

## FAQ

**Does it cost anything?**
No. Vercel Hobby, Neon's free plan, Google Drive and the native Vault cost nothing for personal, non-commercial use, and none of them asks for a card.

**Can anyone find it on the internet?**
They can reach the sign-in page if they know the address, but nothing else. There's no sign-up, and every page and API route needs one of the two admin accounts.

**Where are my files, really?**
In your own Google Drive, in a folder called `sarvam-maya-core`, with `Files` and `Banking` inside. You can see them in Drive, but leave them there: the app keeps track of each file by its Drive id.

**What happens if I lose `FIELD_ENCRYPTION_KEY`?**
The locked banking numbers and the Drive connection can't be read any more. Everything else is fine, and Drive can be connected again. Keep your master encryption key stored in the native Vault (/vault) or in an encrypted JSON backup.

**How does the Vault protect my secrets?**
It uses a zero-knowledge architecture: encrypted ciphertext blobs are stored in the database, but decryption happens strictly in your browser using WebCrypto (PBKDF2 + AES-256-GCM). The server never sees the master password or raw secrets. You can unlock with your master password or hardware biometrics via WebAuthn Passkeys (Touch ID, Face ID, Windows Hello).

**Can I go back to self-hosting?**
Yes. The local setup (Docker Compose with files in `./storage`) is the same code. [ADR 0005](docs/adr/0005-hosted-on-vercel-neon-drive.md) records what changed when it moved from its home server to hosted services.

**Is there a phone app?**
Yes. You can install the web app immediately as a PWA ("Add to Home Screen" on iOS and Android) for full-screen standalone usage with camera and offline caching support. Additionally, a dedicated native Flutter mobile app (Flutter 3.24+) lives in `apps/mobile/`.

## Flutter mobile app

A dedicated native mobile application for iOS and Android modernized to work on Flutter 3.24+. It features Home, To-Do, Spending, Net Worth, and Appearance in Cashew's style with Material You tokens, responsive layout, and clean test coverage.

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
                              # buddy, identity, vcard, taskdates, fitness, notes, categories, cashew, looks, display,
                              # sidebar, palettes, colors
npm run check:storage-api     # against a running app: sign-in refusals, cron secret, settings, export
npm run audit:ui              # accessibility and performance, in headless Chrome
```

**Pipelines** (ADR 0009): the **DEV pipeline** ([`.github/workflows/dev.yml`](.github/workflows/dev.yml)) runs on every push to `feat/sarvam-maya-core` and on pull requests, in stages. Web **Checks** (type-check, Prisma validation, the colour and palette checks, no secrets tracked, Docker config) then **Build & test** (a fresh database built from every migration and seeded, a production build, a smoke test of every page and API as both admins, the Data & Storage checks), and **Flutter** (analyze, widget tests, web build) when `apps/mobile/` changes. The **PROD pipeline** ([`.github/workflows/prod.yml`](.github/workflows/prod.yml)) migrates Neon and deploys the live site, by hand from `main`; it is stopped (disabled) for now.

Rules for changing things are in [CLAUDE.md](CLAUDE.md) (it applies to people as well as AI assistants), the design system is in [DESIGN.md](DESIGN.md), and lasting decisions are in [docs/adr/](docs/adr/).

```
apps/web/                       the app (Next.js)
  prisma/                  schema, migrations, seed and demo data
  src/app/(dashboard)/     one folder per module page
  src/app/api/             API routes, one folder per module; cron/daily
  src/lib/                 auth, storage (Google Drive), uploads, encryption, module logic and checks
  src/components/          the interface, by module
  src/theme/               the colour scheme (Cashew's style, made from one accent) and the palettes
  public/cashew/           Money → Budget: Cashew's web build, made from cashew.patch
  scripts/                 checks and the UI audit
  vercel.json              region and the daily cron
apps/mobile/  the Flutter design prototype (web, Android, iPhone)
docs/                      index: docs/README.md
  deploy.md                Vercel, Neon, Google Drive, secrets
  data-storage.md          files, Drive, trash, export and import
  ai-reference.md          module-by-module notes and runbooks
  adr/                     architecture decisions
  screenshots/             screenshots (to be refreshed)
.github/workflows/         DEV and PROD pipelines and their stages (ADR 0009)
docker-compose.yml         local development: Postgres and the app
```

## Licence

This is a private project. There is no open-source licence, so all rights are reserved: the code is mine, and nobody else may copy, change or share it without asking.

**If I ever make the repository public,** the plan was the [MIT licence](https://choosealicense.com/licenses/mit/), but Money → Budget is [Cashew](https://github.com/jameskokoska/Cashew), which is GPL-3.0, so the app as a whole would have to be released under the [GPL-3.0](https://choosealicense.com/licenses/gpl-3.0/), or Cashew taken out first ([ADR 0007](docs/adr/0007-cashew-budget.md)). Before that, the seed data needs going through, since it holds personal details.

It's built on open-source work, used under their own licences: [Next.js](https://github.com/vercel/next.js), [React](https://github.com/facebook/react), [Prisma](https://github.com/prisma/prisma), [NextAuth](https://github.com/nextauthjs/next-auth), [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss), [Framer Motion](https://github.com/motiondivision/motion), [Leaflet](https://github.com/Leaflet/Leaflet), [Tesseract.js](https://github.com/naptha/tesseract.js), [heic-to](https://github.com/hoppergee/heic-to) (LGPL-3.0), [chrono-node](https://github.com/wanasit/chrono), [fflate](https://github.com/101arrowz/fflate), [sharp](https://github.com/lovell/sharp), [lucide](https://github.com/lucide-icons/lucide) and [world-countries](https://github.com/mledoze/countries) (ODbL), [Cashew](https://github.com/jameskokoska/Cashew) (GPL-3.0, Money → Budget with a small patch, and the style of the whole app), Cashew's category pictures by [Freepik](https://www.flaticon.com/authors/freepik) and its sign-in picture by [pch.vector](https://www.freepik.com/author/pch-vector), Google's [Material icons](https://github.com/marella/material-design-icons) and [Material Color Utilities](https://github.com/material-foundation/material-color-utilities) (Apache-2.0), the [Metropolis](https://github.com/dw5/Metropolis) font (public domain), and for the Flutter prototype [Flutter](https://github.com/flutter/flutter), [flutter_animate](https://github.com/gskinner/flutter_animate) and [fl_chart](https://github.com/imaNNeo/fl_chart). **Settings → Credits** in the app lists every library and reference repo with what it's used for, and [docs/icon-sources.md](docs/icon-sources.md) covers the icon sets.
