# 0007. Money → Budget is the real Cashew app

- Status: superseded by 0019
- Date: 2026-10-25

## Context

The owner wanted [Cashew](https://github.com/jameskokoska/Cashew) (a Flutter budgeting app, GPL-3.0) under Money as
**Budget**, exactly as Cashew is: its look and fonts, every option (accounts, categories, titles, budgets, goals,
long-term loans, subscriptions, scheduled transactions, emojis, currencies, all settings), with sample data, and
not connected to the rest of this app for now. A first attempt that rebuilt Cashew's budgets in this app's own style
was rejected and set aside (`git stash list`: "Budget module rebuilt from Cashew in this app's style").

## Decision

Serve Cashew's own web build from `apps/web/public/cashew/` and show it full-page at `/budget` in an iframe
(`apps/web/src/app/(dashboard)/budget/page.tsx`). Cashew commit 9cfbe50 (version 5.4.3+416) is built with **Flutter
3.19.6** (the version its lock file targets; newer Flutter can't resolve its packages without changing them), using
Cashew's own release flags plus a base href:

```
flutter build web --release --web-renderer canvaskit --no-tree-shake-icons --base-href /cashew/
```

Sample data comes from Cashew itself: its first screen's **Preview Demo** button (`generatePreviewData`).
`apps/web/public/cashew/SOURCE.md` records the commit and build; `apps/web/public/cashew/LICENSE` is Cashew's GPL-3.0 text.

## Alternatives considered

- Rebuild Cashew's features in this app's style (Next.js + Postgres, sharing Spending's data): tried first; not what
  the owner wanted.
- Port Cashew's Dart into the Flutter prototype: still a rewrite of the screens, not Cashew as it is.
- Host Cashew as its own Vercel site: a second public address outside the app's sign-in; rejected.

## Consequences

- **Separate data, per browser.** Cashew keeps its data in the browser (its web database, sqlite in IndexedDB),
  not in Neon, and has no link to Spending. A laptop and a phone each have their own copy. Cashew's Export/Import
  (Settings) moves data between them by hand.
- **Cashew's cloud features don't work here:** Google sign-in, cloud sync and Google Drive backup point at Cashew's own
  Firebase project and Google client, which only accept Cashew's own domains. Changing that means changing Cashew.
- **Size:** about 67 MB of static files (28 MB are Material Symbols icon fonts kept because Cashew lets you pick any
  icon; 19 MB is the canvaskit renderer). Vercel serves them as static files; each deployment stores them once.
- **Who can load it:** the page is behind the app's sign-in, but files under `public/` are not, so `/cashew/index.html`
  opens without signing in. It is only the empty app shell: data lives in each visitor's own browser.
- **Licence:** this ships GPL-3.0 code to the browser. Since 2026-11-07 (below) Budget is kept as a separate GPL-3.0
  program: the Budget page carries its notice and source links, and the rest of the app holds no Cashew code. The
  README's Licence section says so.
- **Rebuilding:** never edit `public/cashew` by hand. Rebuild with the command above in a Cashew checkout using
  `D:\dev\flutter-3.19.6` and replace the folder. Adapting Cashew to this app (shared data, styling) is a later,
  separate decision.
- **Patched and styled (2026-10-25):** at the owner's request Budget follows the app. `apps/web/public/cashew-source/cashew.patch` removes
  Google login (which can't work here), Settings and About from Cashew's menus, moves About's licences and Delete all
  data into Cashew's Settings, and opens Settings for `?page=settings`; the app's Settings › Budget links there and
  Settings › Credits carries Cashew's credits and licence notice. Before Budget loads, `CashewFrame.tsx` writes the
  account's accent, colour style, theme, font (Metropolis) and language into Cashew's saved settings in this site's
  localStorage (`flutter.userSettings`), so changing them inside Cashew lasts only until Budget opens again.
- **Settings moved into the app (2026-10-25):** at the owner's request, Cashew's settings that make sense app-wide
  live in the app's Settings and apply on every page: number format (plus "Follow the currency", the app's old lakh
  grouping, as the default), short numbers, percentage decimals, first day of the week, the 12/24-hour clock and date
  format, text contrast, animations, number count-up and compact headers (`lib/display.ts`,
  `User.preferences.display`). Budget receives them on every load. The patch removes those, Cashew's theme and
  language, and the settings that don't work on the web (notifications, biometric lock, email and notification
  transactions, home-screen widgets) from Cashew's Settings. Budget-only settings stay there: home page sections,
  transactions, accounts (including the primary currency, which is an account in Cashew's database), budgets, goals,
  titles, icon style, number pad, bill splitter, activity log, CSV import/export, backups, licences and Delete all data.
- **Budget tabs (2026-10-25):** the Budget page shows Cashew's pages as tabs across the top, like Spending's
  (`CashewFrame.tsx`), with an Edit data menu. Cashew opens with `?embedded=1`, which the patch reads to hide its own
  sidebar (and its clock) and bottom bar while keeping the wide layout, and to swap pages by same-origin
  `postMessage` both ways. The startup logo is gone. Opening `/cashew/` directly still shows Cashew as it was.
- **Native apps:** Cashew can also be built as an Android app (needs Android Studio and the Android SDK) or an iPhone
  app (needs a Mac); not done yet.
- **More pages (2026-10-26):** the owner asked for Cashew's More pages back, so the Budget tabs now also carry Cashew's Settings, About, Backup, Activity Log and more, plus a Dummy Data reset, and Subscriptions, Scheduled and Loans have native full-width lists on the app's data. A merge of Spending and Net Worth into Cashew-style native pages was built on 2026-10-25 and undone on 2026-10-26 at the owner's request, so this decision stands.
- **Core tabs only (2026-11-14):** at the owner's request Budget keeps 9 core views as tabs (Home, Transactions,
  Budgets, All Spending, Subscriptions, Scheduled, Goals, Loans, Accounts) under the shared page header ("Budget",
  Money › Budget, "Budgets, goals and loans."), with the tabs as on Spending. More, Settings, Notifications, Backup, About,
  Categories, Edit Titles and Edit Budgets (once in the Edit Data menu) open in Settings › Budget tools (`components/settings/BudgetToolsPanel.tsx`), in the same
  frame, below Credits; "Activity Log" there opens More, where Cashew keeps it. Cashew's page numbers come from its
  `navigationFramework.dart` at 9cfbe50: page 6 is Notifications, which the old tab list had called "Activity Log".
  Guide & FAQ and Feedback became Settings sections (Feedback moved as-is: it sends nothing yet). Removed: Calendar
  (the main Calendar shows bills and renewals), the Edit Data menu, Dummy Data and Cashew Pro (no route, seed, gate or
  test used them, and Dummy Data's reset deleted every IndexedDB database on the site). `/budget?open=settings`,
  `?tab=categories` and `?tab=edit-titles` redirect to their Budget tools screens. Cashew's build and patch are
  unchanged.
- **Notice line removed (2026-11-14):** the owner asked for the GPL notice under Budget (Cashew, its licence, our patch,
  the source commit, how it's built) to be removed, after being told the licence asks that its notice and a way to get
  the source stay reachable. The files themselves are still served (`/cashew/LICENSE`, `/cashew/SOURCE.md`,
  `/cashew-source/cashew.patch`) and Cashew's own About screen is in Settings › About (Budget tools until 2026-11-18), but no page links to them
  any more. This changes the next point's "always visible" notice.
- **Sample data (2026-11-14):** the Budget header has a Load sample data / Clear sample data pill (and a "Sample data
  active" badge). The patch adds `lib/database/dashboardSample.dart`, built from Cashew's own `generatePreviewData`:
  everything it makes is tagged `MethodAdded.preview`; it never writes the owner's account "0" (Cashew's original
  overwrote it as a USD "Bank"), puts the samples in a "Sample Bank" (the main account's currency), Euros and Bitcoin
  account, adds three loans, and keeps its state in its own "dashboardSample" setting (not "previewDemo", whose banner
  runs the original delete). Clear removes the tagged transactions and the sample accounts, budgets and goal only; it
  doesn't reset the main account or onboarding. The page asks with `{"cashewSample": "load" | "clear"}` and Cashew answers
  `"busy" | "on" | "off"`. All of it stays in the browser; the earlier sample CSV and its Settings link are gone.
- **Wide screens (2026-11-14):** Budget's screens looked like a narrow phone column on laptops because Cashew's
  `getHorizontalPaddingConstrained` leaves room for its own sidebar ((width − 500) / 3 each side), which the embedded
  Budget hides. The patch gives embedded frames wider than 700px 16px gutters with content centred at up to 1280px;
  phones keep Cashew's padding, and Home and All Spending keep Cashew's two columns. Deeper per-tab layouts (KPI strips,
  ledger tables, card grids) would mean rewriting Cashew's screens or native views on a data bridge; the owner chose
  this small step first.
- **Home on wide screens (2026-11-15):** with the wider content, Home's budget row and goals/loans row (sideways lists of
  fixed 500px and 400px cards, unclipped) ran their last card off the frame and the goals row under the right-hand
  transactions pane. On wide screens these rows are now grids (`lib/widgets/fittedCardGrid.dart`): each card is as wide
  as lets whole cards fill the column (budgets 320–500px, goals and loans 280–400px) and further cards wrap onto the
  next line. Phones keep Cashew's carousels. The Budget page itself no longer scrolls around the frame on laptops, so a
  scroll inside Budget can't slide its top under the sticky header.
- **A separate GPL-3.0 program (2026-11-07):** the owner chose a hybrid over removing Cashew or putting the whole app
  under the GPL. Budget stays Cashew's build in its frame, talking to the dashboard only through this site's
  localStorage and same-origin `postMessage`, so it is a program separate from the dashboard. The
  Budget page shows a notice with links to Cashew's repository, the licence (`/cashew/LICENSE`), the exact commit, our
  patch (moved to `apps/web/public/cashew-source/cashew.patch` and served at `/cashew-source/cashew.patch`) and
  `SOURCE.md`, which must stay current with every rebuild. The code that had been ported from Cashew into the app
  (the colour mixes and the category search words) was rewritten; see ADR 0008. The Freepik category pictures stay,
  with attribution, for now.
