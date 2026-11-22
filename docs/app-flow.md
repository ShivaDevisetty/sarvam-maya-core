# Application flow

How a person moves through Sarvix Core on the web and the phone: which routes each account reaches, what every screen shows while loading, empty, failed or refused, and how sessions end and recover. It describes the code as of 22 Nov 2026; the code paths are the source when they disagree. Product scope is in [prd.md](prd.md), what proves each flow in [test-plan.md](test-plan.md), and who can reach which API in [security.md](security.md#attack-surface).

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

## Open decisions

- **Wealth for members.** On the web `/wealth` is the admin's (it isn't in `MEMBER_ROUTES`); the phone shows members a Wealth screen built from their own Budget accounts (`/api/expenses/accounts`, which members may read). No data crosses accounts, but the two apps disagree on what a member sees under that name. The owner decides which is right.
