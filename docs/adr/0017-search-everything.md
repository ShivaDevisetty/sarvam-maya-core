# 0017. Search everything

- Status: accepted
- Date: 2026-11-14

## Context

The search box (Ctrl+K or `/`) only found module names and quick actions. The owner asked for it to find their actual
records across modules, show them grouped with brand and bank logos, and open the exact item, in a Material 3 look
with no Apple ⌘K marks. Up to 15 accounts share the app (ADR 0010), members only see Spending, Fitness and Journey, and
the Vault page shows entry titles only once it's unlocked.

## Decision

- `GET /api/search?q=` (signed-in accounts) searches the account's own records (`dataOwnerOf`) with case-insensitive
  `contains`, five per kind, all queries at once: transactions (description, merchant, notes, tags, amount), Spending
  accounts, Net Worth bank accounts and cards, subscriptions and bills, notes, tasks, Journey milestones, the member's
  own support tickets, contacts, trips, calendar events and Vault entry titles. A typed number also matches amounts.
  `q` is 2 to 60 characters; anything shorter answers `{ groups: [] }`.
- Each group is searched only when the role can open its page (`roleCanOpen`): a member gets Spending, Journey and
  their own tickets. Vault titles come back only while that account's Vault is unlocked, the Vault page's own rule.
  Encrypted columns (account numbers, Vault secrets) and Vault usernames are never searched or returned.
- The palette keeps its instant module and action matches and adds the record groups below them 200 ms after typing
  stops (cancelled when typing continues). Money rows show `MerchantAvatar`, with the logo domain from `brandDomain`
  on the server, so only listed brands are looked up.
- Each result links to its page with `?open=<id>` (plus Spending's `month`, `currency` and `tab`, Net Worth's `tab`,
  To-Do's list, the calendar's `at`, the event's moment, so the browser picks its local day). A result on the page
  that's already open loads it afresh, since pages read these when they load. `SearchTarget` in the dashboard layout
  waits for the row marked `data-search-id`, scrolls to it, rings it and clicks its `data-search-open` control. The Vault uses its existing
  `?item=`, the calendar opens the event itself, a member's ticket opens the support drawer (`support:open`), and
  bills and subscriptions open Home's "Upcoming bills" (Budget is Cashew, with its own data).
- The ⌘K badges are gone from the palette, Home's quick search and the Flutter home screen. Ctrl+K and `/` open the
  search; the Mac's ⌘K still works without being shown.

## Alternatives considered

- Full-text indexes (`tsvector`, `pg_trgm`): faster on big tables, but a migration for tables of a few thousand rows
  per account; `contains` over rows that size is fast enough.
- Per-page "open by id" code in every module: replaced by one data attribute per row and `SearchTarget`.
- Vault titles always searchable, opening the unlock prompt: rejected by the owner, since it would show titles past
  the Vault's lock.

## Consequences

- Cost: each pause in typing (2+ characters, 200 ms) is one function call running up to 14 small `ILIKE '%q%'`
  queries over the account's own rows (no index helps a middle-of-text match; the tables hold a few thousand rows per
  account), a few KB back. That's milliseconds of Neon compute per search, well inside the free plan's monthly
  allowance for up to 15 accounts, and inside Vercel Hobby. A search wakes Neon when it has paused, so that first
  search takes a second or two. Limited per account since Dec 2026 (`lib/rateLimitCore.ts`).
- A row a page doesn't show (filtered out, a paid bill, an event outside the first range shown) can't be highlighted;
  the page still opens and `?open=` is dropped. A repeating event opens at its series' first date.
- `check:search` covers the query rules and result addresses; the smoke tests cover signed-out, member and admin
  scoping.
