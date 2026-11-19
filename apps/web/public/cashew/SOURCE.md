# Cashew, with a small patch

This folder is the web build of [Cashew](https://github.com/jameskokoska/Cashew) by James Kokoska, version
5.4.3+416, commit [9cfbe50](https://github.com/jameskokoska/Cashew/tree/9cfbe50c16d95429891d44faf5f2c77a3abdb93b), licensed under the GNU
General Public License v3 (LICENSE in this folder), modified by this project on 2026-10-25, 2026-11-14 and 2026-11-18. The changes are in
`apps/web/public/cashew-source/cashew.patch`: Google login, Settings and About are removed from Cashew's menus, About's licences and
"Delete all data" move into Cashew's Settings, `?page=settings` opens Settings, and the settings the app now owns
(theme, language, formatting, animations, contrast, header height) or that don't work on the web (notifications,
biometric lock, email and notification transactions, widgets) are removed from Cashew's Settings. With `?embedded=1`
(the dashboard's Budget page) Cashew shows no sidebar, clock or bottom bar, keeps its wide layout on wide screens, and
switches pages through same-origin `postMessage` (`{"cashewPage": n}`) from the dashboard's Budget tabs, and since 2026-11-18 opens its Settings or Transaction Activity Log on
`{"cashewOpen": "settings" | "activity"}` (the dashboard's Settings › Settings and Activity Log sections); the startup
screen has no Cashew logo. Since 2026-11-14 `lib/database/dashboardSample.dart` (from Cashew's `generatePreviewData`) loads and
clears sample data when the dashboard asks (`{"cashewSample": "load" | "clear"}`, answered `"busy" | "on" | "off"`): it never
writes the main account "0", and clearing removes only what it tagged `MethodAdded.preview` and the sample accounts. Embedded and wider than 700px,
`getHorizontalPaddingConstrained` gives 16px gutters and centres content at up to 1280px instead of Cashew's sidebar-sized
margins, so Budget's screens use a laptop's width; phones keep Cashew's own padding. Since 2026-11-15 Home's budget and
goals/loans rows are grids on wide screens (`lib/widgets/fittedCardGrid.dart`), with cards sized so whole cards fit the
column, instead of fixed-width sideways lists that ran past it. The complete corresponding source is
that commit of the repository above with that patch applied. The patch is served with the app at
`/cashew-source/cashew.patch`, next to this file and the licence (`/cashew/LICENSE`). The Budget page linked to all three until
2026-11-14, when the owner had that notice line removed (docs/adr/0007-cashew-budget.md).

Budget is a separate program: the dashboard shows it in a frame and passes it settings through this site's
localStorage and `postMessage`; no Cashew code is compiled into the dashboard, and the dashboard's own code is not
under the GPL (docs/adr/0007-cashew-budget.md).

Built on Windows with Flutter 3.19.6 (Dart 3.3.4), Cashew's own release flags plus a base href, and since 2026-11-18
without Cashew's `--no-tree-shake-icons`: Flutter keeps only the icons the code uses, which cuts the icon fonts from
about 29 MB to about 115 KB (every icon in Cashew is a constant, so none is lost):

    git apply <path to>/apps/web/public/cashew-source/cashew.patch   # from the root of a Cashew checkout at 9cfbe50
    cd budget
    flutter pub get
    flutter build web --release --web-renderer canvaskit --base-href /cashew/

and copied from budget/build/web. Shown in the app at /budget (apps/web/src/app/(dashboard)/budget/page.tsx);
see docs/adr/0007-cashew-budget.md. Don't edit these files by hand: rebuild and replace the folder, keeping this
file current.

One change to the built `index.html` (2026-11-17, kept in the 2026-11-18 build): the Firebase script block is removed. It only set up Cashew's Google
login, which the patch above already takes out, and loaded Google's SDK in the browser for nothing.
