# Architecture

> Status: Active · Last verified: 2026-11-28 against `main` at `cb6c8bb` (live on production) · Applies to: web, installed web app, Flutter, server

How Sarvix Core is put together, in plain words first and then part by part. Module details are in [ai-reference.md](ai-reference.md), who reaches which screen in [app-flow.md](app-flow.md), the data model in [data-storage.md](data-storage.md) and the [Prisma schema](../apps/web/prisma/schema.prisma), threats and routes in [security.md](security.md), hosting in [deploy.md](deploy.md), and every lasting choice in the [decision index](README.md#decisions).

## The mental model

Sarvix Core is one person's dashboard (notes, tasks, money, health, documents, passwords) that up to 14 invited people can also use for their own money and fitness. It is one Next.js app on Vercel. The web pages, the same pages installed on a phone's Home Screen, and the Flutter phone app all talk to the same server routes, which are the only way to the data.

- **Where data lives.** Records are rows in one Postgres database on Neon. Files (photos, documents, receipts) live in each account's own Google Drive, never on the server. Passwords live in the Vault, sealed before they are stored.
- **Creating a record.** A page sends JSON to a route under `/api/<module>`. The route checks who is asking and their role, checks the input, writes the row for the data owner and answers. Nothing is written by the page itself.
- **Web, installed app and Flutter share data** because they share the routes: a change made on one shows on the others at their next load. There is no separate phone database and no offline copy.
- **Permissions.** One admin owns almost everything. Members reach Home, Cashflow, Fitness, their journey and their account (`MEMBER_ROUTES`), and only their own rows. Every route checks the role on the server; pages leave out what a member can't open.
- **What the Vault protects.** Newer entries are sealed in the browser with a key only the master password, the recovery key, a passkey or the device PIN can open; the server stores them sealed. Older entries are still sealed with the server's key until the owner runs the move (ADR 0014), so the Vault is not yet zero-knowledge.
- **What backups guarantee.** Every day an encrypted dump of the database goes to the admin's Drive, and every month a CI job restores the newest one into a throwaway Postgres and checks it. Files in Drive are Google's to keep; the app doesn't back them up.
- **How a change reaches production.** Only through the PROD workflow, by hand from `main`: review records, checks, a full build and browser tests against a throwaway database, a staged build, a Neon restore point, migrations, then promotion. Pushing code changes nothing live.
- **Diagnosing an issue.** Settings › System Telemetry holds the error log; Monitor checks the site, Neon and the crons every 6 hours; CI's Web stages reproduces a branch with screenshots. Nothing runs locally.
- **Recovering safely.** Roll back a release by promoting the previous deployment; restore data from the Neon restore point PROD made before migrating, or from a backup ([deploy.md §3c](deploy.md#3c-roll-back-and-change-the-encryption-key), [§5](deploy.md#5-database-backup)).

```mermaid
flowchart LR
  subgraph Clients
    W[Web browser<br/>laptop and phone]
    P[Installed web app<br/>Home Screen]
    F[Flutter app<br/>Android]
  end
  subgraph Vercel["Vercel (Hobby)"]
    N[Next.js pages<br/>app/(dashboard)]
    A[API routes<br/>app/api/*]
    C[Daily cron<br/>/api/cron/daily-runner]
  end
  DB[(Neon Postgres<br/>via Prisma)]
  D[(Each account's<br/>Google Drive)]
  R[(Cloudflare R2<br/>old Fitness files, read-only)]
  W --> N
  P --> N
  W --> A
  P --> A
  F --> A
  N --> A
  A --> DB
  A --> D
  A --> R
  W -. uploads straight to .-> D
  C --> DB
```

## The parts

| Part | What it does | Where |
|---|---|---|
| Pages | Server-rendered React (App Router), one folder per module; the layout reads the account, its role and preferences on the server | `apps/web/src/app/(dashboard)/`, `app/(dashboard)/layout.tsx` |
| API | Route handlers, each checking the session and role before any database access | `apps/web/src/app/api/<module>/route.ts` |
| Sign-in and roles | NextAuth v4, a 30-day JWT; every request re-reads role, status and `sessionVersion`. `isAdmin`, `isAuthorizedUser`, `memberCanOpen`, `dataOwnerOf` | `src/lib/auth.ts`, `src/lib/admins.ts` (ADR 0010, 0013) |
| Database | Prisma 5 on Neon: pooled `DATABASE_URL` for queries, direct `DIRECT_URL` for migrations | `src/lib/prisma.ts`, `prisma/schema.prisma`, `prisma/migrations/` |
| Files | Browser → the account's Drive (resumable upload), then the route records it; downloads stream back | `src/lib/storage/backends.ts`, `googleDrive.ts`, `src/lib/uploadClient.ts` (ADR 0011) |
| Vault | Browser-side sealing (`lib/vault/crypto.ts`), older entries sealed on the server (`lib/fieldCrypto.ts`), device PIN | `/vault`, `/api/vault/*` (ADR 0012, 0014, 0025) |
| Secrets the app holds | Drive tokens and locked Banking fields, encrypted with `FIELD_ENCRYPTION_KEY`, never sent to pages | `src/lib/fieldCrypto.ts` (ADR 0004) |
| Money | Cashflow owns accounts, transactions, budgets, goals, subscriptions and loans; Wealth, Home and Calendar read from it | `/budget` (Cashflow), `/wealth`, `src/lib/financeMath.ts`, `planningCore.ts` (ADR 0019, 0020, 0021) |
| Preferences | Account fields on `User`, UI choices in `User.preferences` (one JSON key per feature: display, home, sidebar, categoryIcons) | `src/lib/preferences.ts`, `/api/settings`, `/api/preferences/*` |
| Notifications | In-app bell; Web Push with VAPID keys; reminders sent by the daily cron and a GitHub schedule | `src/lib/pushServer.ts`, `src/lib/cron.ts`, `.github/workflows/reminders.yml` |
| Installed web app | Manifest, service worker, offline page, iPhone splash screens | `src/app/manifest.ts`, `public/sw.js` (ADR 0015) |
| Flutter app | Native screens for Home, To-Do, My Journey, Cashflow, Wealth, My IDs, Files and Settings; other modules open the web page. Signs in to the live site and keeps the session cookie in the phone's secure store | `apps/mobile/lib/` (ADR 0006) |
| Design system | Sarvix tokens and five accents; interface icons Solar in six styles (ADR 0030); category pictures from a chosen pack on one of six shapes | `src/theme/`, `src/components/icons/`, `src/lib/categoryLook.ts`, [DESIGN.md](../DESIGN.md) (ADR 0024) |

## Requests and trust

Every client is untrusted; the API route is the boundary. The role comes from the server, never from the page.

```mermaid
sequenceDiagram
  participant C as Page or Flutter app
  participant R as API route
  participant S as lib/auth.ts
  participant DB as Neon (Prisma)
  C->>R: request + session cookie
  R->>S: getServerSession()
  S->>DB: re-read role, status, sessionVersion
  alt no session, inactive or revoked
    R-->>C: 401
  else wrong role for this route
    R-->>C: 401 / 403
  else allowed
    R->>R: validate the body (parse* helpers, zod)
    R->>DB: query scoped to dataOwnerOf(user)
    R-->>C: JSON, or { error } with a status
  end
```

## Releases

```mermaid
flowchart LR
  B[feat/sarvam-maya-core] -->|push| H[pre-push hook<br/>check:all]
  B -->|by hand| WS[Web stages<br/>Checks, Build & test,<br/>screenshots]
  B -->|fast-forward| M[main]
  M -->|by hand, confirm=deploy| G[PROD Guard<br/>reviews, safe migrations]
  G --> K[Checks] --> T[Build & test<br/>throwaway Postgres,<br/>browser tests, smoke]
  T --> SB[Staged build]
  SB --> RP[Neon restore point]
  RP --> MG[prisma migrate deploy]
  MG --> PR[Promote on Vercel]
```

Scheduled jobs: daily database backup (`backup.yml`), monthly restore test (`restore-test.yml`), Monitor every 6 hours (`monitor.yml`), reminders (`reminders.yml`). The DEV pipeline (`dev.yml`) is disabled since 7 Nov 2026; PROD's own gates replace it ([deploy.md §3a](deploy.md)).

## Limits and known gaps

- **Free tiers.** 4.5 MB per request or response and 300 s per function on Vercel Hobby; Neon pauses when idle, so the first request after a pause is slower ([deploy.md §7](deploy.md)).
- **Nothing runs locally**, by design: tests needing a database or browser run in CI.
- **The Vault is not yet zero-knowledge** until release 2b of ADR 0014 (see `docs/pending.md`, section B).
- **The CSP allows inline styles** (Framer Motion and Next set them); inline scripts need the page load's nonce (`lib/csp.ts`).
- **Members' Wealth** differs between web and phone (open decision in [app-flow.md](app-flow.md#open-decisions)).
- **Category packs cover about half the categories**; the rest keep their Classic picture ([category-icon-packs.md](category-icon-packs.md)).
