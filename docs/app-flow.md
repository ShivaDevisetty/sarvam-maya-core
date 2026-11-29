# Application flow

How a person moves through Sarvix Core on the web and the phone: which routes each account reaches, what every screen shows while loading, empty, failed or refused, and how sessions end and recover. It describes the code as of 22 Nov 2026 (data flows: 28 Nov); the code paths are the source when they disagree. Product scope is in [prd.md](prd.md), what proves each flow in [test-plan.md](test-plan.md), and who can reach which API in [security.md](security.md#attack-surface).

## Who reaches what

| Account | Web pages | Phone modules |
|---|---|---|
| Signed out | `/login`, `/register` (with an invite), `/recover` (with the recovery key) | Sign-in, or Look around with sample data |
| Member | `/dashboard`, `/budget`, `/expenses`, `/cashflow`, `/fitness`, `/profile/journey`, `/account` (`MEMBER_ROUTES`, `apps/web/src/lib/admins.ts`) | Home, My Journey, Cashflow, Wealth, Appearance |
| Admin (one, ADR 0010) | Every page under `app/(dashboard)`: also `/tasks`, `/notes`, `/calendar`, `/files`, `/identity`, `/vault`, `/banking`, `/wealth`, `/trips`, `/deadlines`, `/used-repos`, `/settings`, `/settings/users` | All of the above plus To-Do, My IDs and Files |

- Web: `src/middleware.ts` passes the path to `app/(dashboard)/layout.tsx`, which sends a member to `MEMBER_HOME` from any page outside `memberCanOpen`. Links a member can't open are left out of the HTML (`roleCanOpen`), not hidden. Every API route checks the role again on the server.
- Phone: `apps/mobile/lib/shell/app_shell.dart` shows a module only when the account may open it (`adminOnly`); until the role is known from `/api/auth/session` it shows only what every account may open. Past six modules the phone bar shows five plus More.

## Navigation

- Web: the rail and the top bar (`components/Sidebar.tsx`, `components/TopBar.tsx`), the command palette and Search (ADR 0017), and the module order set in Settings (ADR 0018). Every page opens with `PageHeader`.
- Phone: the navigation bar (a sidebar from 900 px), Android's back returning to Home before it leaves, and a sheet for More.

## What a screen shows

| State | Web | Phone |
|---|---|---|
| Loading | Server-rendered pages; client parts show their own spinners or skeletons | Placeholders in the card's shape, never sample figures (`lib/widgets/live_state.dart`) |
| Empty | Each module's empty state | An empty-state card per screen ("No accounts yet", "Nothing to do"…) |
| Failed | `app/(dashboard)/error.tsx` reports the error (`reportError`) and offers to try again; API failures show the server's message | First load: why (offline, too slow, session ended, site error) with Retry. A failed refresh keeps the last real figures and says when they loaded (`lib/services/live_load.dart`) |
| Refused | A member never sees admin pages or links; an API refusal is 401 or 403 | A 401 is checked with the site: still signed in means "not open to your account", never a sign-out |
| Saving | Forms validate on the server too (each module's `parse*` or zod) | To-Do changes show at once and are undone with the site's reason if refused; a task gone elsewhere reloads the list |

## Sessions

- A sign-in is a 30-day NextAuth JWT (`lib/auth.ts`). Every request re-reads the account's role, whether it is active and its `sessionVersion`, so deactivating an account, "Sign out on every device" or a password reset ends its sessions at once.
- Sign-in is limited to 5 wrong tries per email and 20 per address in 15 minutes (`lib/admins.ts`); a browser that signed in before isn't held by the per-email lock (ADR 0013).
- Phone: the session cookie is kept in the phone's secure store (Keystore, Keychain), restored at launch only after the site confirms it, and cleared on sign-out or when the site says it ended; a network failure never clears it. A kept session opens behind the phone's own unlock, and the app locks again after 5 minutes in the background (`lib/services/app_lock.dart`). The web build keeps nothing between launches.

## Recovery

- Locked out of the admin account: `/recover` with `ADMIN_RECOVERY_KEY` ([deploy.md §8a](deploy.md#8a-locked-out-of-the-admin-account)).
- A member's password: the admin sets one in Settings › Users.
- The Vault: the master password, the recovery key, a passkey or the device PIN (ADR 0014, ADR 0025).
- Data: the daily encrypted backup and its restore ([deploy.md §5](deploy.md#5-database-backup)); a release: [deploy.md §3c](deploy.md#3c-roll-back-and-change-the-encryption-key).

## Data flows

The diagrams below follow the code as of 28 Nov 2026; the paths named are the source when they disagree. The overall
picture and the release pipeline are in [ARCHITECTURE.md](ARCHITECTURE.md). (Mermaid source checked by hand; rendering
not yet checked in GitHub's preview.)

### Sign-in and every request after it

```mermaid
sequenceDiagram
  participant B as Browser or Flutter app
  participant NA as /api/auth (NextAuth)
  participant L as lib/auth.ts
  participant DB as Neon
  B->>NA: email + password
  NA->>L: authorize()
  L->>DB: account, password hash, sign-in attempts
  alt wrong password or locked (5 per email, 20 per address in 15 min)
    NA-->>B: refused, with the reason
  else right
    NA-->>B: session cookie (30-day JWT, sessionVersion inside)
  end
  B->>NA: any later request with the cookie
  NA->>L: jwt callback
  L->>DB: re-read role, status, sessionVersion
  Note over L: inactive, revoked or a new sessionVersion ends the session at once
```

### Web, installed app and Flutter to the database

```mermaid
flowchart LR
  W[Web page] -->|fetch /api/...| R[API route]
  I[Installed web app] -->|same pages, same routes| R
  F[Flutter app] -->|HTTP + session cookie<br/>services/api_client.dart| R
  R -->|getServerSession + role check| G{allowed?}
  G -->|no| X[401 / 403, nothing read]
  G -->|yes| V[validate the body]
  V -->|scoped to dataOwnerOf| P[(Prisma → Neon)]
  P --> R
```

### Files

```mermaid
sequenceDiagram
  participant B as Browser (lib/uploadClient.ts)
  participant U as /api/files/uploads
  participant D as The account's Google Drive
  participant DB as Neon
  B->>U: start (name, size, type)
  U->>U: the same name, size and quota checks as /api/files
  U-->>B: a resumable upload URL in the account's Drive
  B->>D: file bytes, straight to Drive (never through Vercel)
  B->>U: /finish with Drive's file id
  U->>D: read Drive's own name, size, type and the folder set at the start
  U->>DB: files row (owner, Drive id); another owner's or an outside file is refused
  Note over B,DB: modules then claim the file by its id (lib/moduleDocs.ts); downloads stream back through /api/files/[id]
```

### Vault

```mermaid
flowchart LR
  subgraph Browser
    MP[master password, recovery key,<br/>passkey or device PIN] --> K[vault key]
    K --> S[seal / open entries<br/>lib/vault/crypto.ts]
  end
  S -->|sealed values + unlock proof| A[/api/vault/*]
  A --> DB[(Neon: sealed entries only)]
  OLD[(older entries sealed with<br/>FIELD_ENCRYPTION_KEY)] -.->|until the owner runs the move, ADR 0014| A
```

The master password never leaves the browser. Older entries are still sealed on the server until the move runs, so the
Vault isn't zero-knowledge yet (release 2b).

### Backup and recovery

```mermaid
flowchart LR
  N[(Neon production)] -->|daily, backup.yml:<br/>pg_dump, GPG with BACKUP_PASSPHRASE| D[(Admin's Drive:<br/>sarvam-maya-core/Backups)]
  D -->|monthly, restore-test.yml:<br/>restore_reader reads the Drive link| T[(throwaway Postgres in CI)]
  T --> C[row, migration and sealed-field checks]
  P[PROD run] -->|before migrating| RP[(Neon restore point branch)]
```

What it guarantees and what it doesn't: [deploy.md §5](deploy.md#5-database-backup); rolling a release back:
[deploy.md §3c](deploy.md#3c-roll-back-and-change-the-encryption-key).

### Settings across web and phone

```mermaid
flowchart LR
  WS[Web Settings] -->|PATCH /api/settings| U[(User row)]
  WS -->|PATCH /api/preferences/*| PR[(User.preferences:<br/>display, home, sidebar, categoryIcons)]
  FS[Flutter Settings] -->|same routes| U
  FS --> PR
  U -->|read by the dashboard layout on the server| WP[next page load]
  PR --> WP
  U -->|read at sign-in and when the app comes back| FA[Flutter app]
  PR --> FA
```

Account settings and most preferences are the admin's; a member's pages use the defaults. Theme, accent and the
category look sync; the phone-only choices (full black, its sidebar order) stay on the phone.

## Open decisions

- **Wealth for members.** On the web `/wealth` is the admin's (it isn't in `MEMBER_ROUTES`); the phone shows members a Wealth screen built from their own Budget accounts (`/api/expenses/accounts`, which members may read). No data crosses accounts, but the two apps disagree on what a member sees under that name. The owner decides which is right.
