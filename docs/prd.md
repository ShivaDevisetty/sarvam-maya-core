# Sarvix Core: product scope

One private dashboard for the owner's life admin: calendar, to-dos, notes, fitness, budget, net worth, travel, files, IDs and passwords. It runs on free services only, and nothing in it is shared with anyone who hasn't been given an account. How it's built is in `CLAUDE.md`, the ADRs (`docs/adr/`) and `docs/ai-reference.md`.

## Who uses it

| Who | How many | What they can open |
|---|---|---|
| The admin (the owner) | 1, the seeded account | Every module, Settings, and the invites and accounts of everyone else |
| Members (family, friends) | Up to 14, by invite only (ADR 0010) | Cashflow, Fitness, My Journey and their own Account, each with only their own data (`MEMBER_ROUTES`, `lib/admins.ts`) |

Each account keeps its files in its own Google Drive (ADR 0011). On phones the app is installed from the browser (ADR 0015); the Flutter client remains a companion app with approved active development alongside the installed web app.

The app is a free prototype: every account is on Free, with everything it does, and nothing is limited or charged for. A paid plan (Plus) is an idea with no contents, price or date; Membership says so and takes no payment. Web Settings stays the admin's. A member's own controls are on Account, a grouped list like Settings with each row its own page: profile, region and formats, appearance (ADR 0028), password, storage, Help & Support, Membership, Planned Features and About & Legal.

## Modules

| Module | Route | For | What it does |
|---|---|---|---|
| Home | `/dashboard` | Admin | The day's summary: net worth, this month's spending, tasks due and the next renewal (its detail opens as a sheet), what's due this week, and people to get back in touch with. `/dashboard?video=1` plays a video of the owner's choice full screen |
| To-Do | `/tasks` | Admin | Tasks with dates, lists and smart views (deadlines are tasks with a date) |
| Calendar | `/calendar` | Admin | Events in month (shaded by how busy each day is), week, day and list views, with a day panel, the other modules' dates and US and India holidays; a private link shows Sarvix's dates in Google Calendar and on iPhones, one way (ADR 0022) |
| Notes | `/notes` | Admin | Notes with tags, pins, checklists and a 30-day Recently Deleted |
| Cashflow (was Budget) | `/budget` | Everyone | Transactions, categories, budgets (weekly, monthly or custom; several categories; history), all spending, subscriptions, scheduled bills, savings goals, loans and money owed and lent, and accounts; statement import, receipt OCR, bill alerts. `/expenses` (Spending) redirects here (ADR 0019) |
| Wealth (was Net Worth) | `/banking` | Admin | Accounts, cards and investments entered by hand, or counted live from Cashflow accounts switched to "Include in Wealth"; loans open in Cashflow › Loans; account numbers sealed (ADR 0021) |
| Fitness | `/fitness` | Everyone | Weigh-ins, DEXA scans, blood reports, diets and notes on one timeline |
| My Journey | `/profile/journey` | Everyone | Life milestones, on a timeline and an illustrated map |
| Travel | `/trips` | Admin | Places dreamed of, planned and visited, on a map |
| Files | `/files` | Admin (members upload through their modules) | Photos, videos, documents and ZIPs from the account's own Drive |
| My IDs | `/identity` | Admin | Passports, licences and other IDs, ranked by how soon they expire |
| Vault | `/vault` | Admin | Passwords sealed in the browser under a master password (ADR 0014) |
| Settings | `/settings` | Admin | Preferences, appearance, accounts and invites, storage, credits; More holds Help & Support (guides, answers, What's New, bug and feature reports), Membership and Planned Features, which members have on Account |

## What success looks like

- Every module above works on a phone, installed from the browser, and on a laptop.
- No account can see or change another account's records (`docs/security.md`).
- It costs nothing to run: Vercel Hobby, Neon free, Google Drive, GitHub Actions (CLAUDE.md, Target platform).
- A release never loses data: reviewed, tested, a Neon restore point first, and a backup restored every month (`docs/deploy.md`).

## Out of scope

Not in this product unless this page changes first:

- Paid services, or keys that cost money. Free tiers only, called from the server (`docs/free-resources.md`).
- Connections to banks, permanently: no bank sync, account linking or automatic UPI sync, now, later or as a placeholder. Wealth and Cashflow are entered by hand or imported from a statement file.
- Moving money, permanently: payment methods are labels on a record. A future Sarvix membership's own billing would be a separate thing.
- Generative AI in the app, permanently: no language models, assistants, chatbots, AI advice or support, and no AI provider or key. Reading text on the device (receipt and ID scanning with Tesseract), fixed rules and calculations are allowed. The tools the app is built with aren't part of this.
- A screen for each future idea. Planned Features lists them in one page, with no dates, routes, switches or tables of their own; what works today is never listed there (`check:content`).
- Records shared between accounts. Every account works on its own data; `users.dataOwnerId` stays unused and CI fails if anything sets it.
- More than one admin, or more than 15 accounts (ADR 0010).
- New Flutter features beyond those approved: Quick Expense and its Android launcher shortcut (28 Nov 2026, ADR 0026), and Safe until payday, pay schedules, statement reconciliation, the reading pages and the layout and accessibility fixes (1 Dec 2026). The client is a companion app with approved active development; the installed web app remains the iPhone path (ADR 0015).
- An AI chatbot (removed, ADR 0003), Penpot (ADR 0002) and Vaultwarden (replaced by the native Vault, ADR 0012).

Planned for later: Vault release 2 (moving the older server-sealed entries to browser sealing, ADR 0014) and animated space backgrounds. The rest of the deferred work is in `docs/launch-checklist.md`.
