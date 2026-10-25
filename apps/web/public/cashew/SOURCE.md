# Cashew, unchanged

This folder is the web build of [Cashew](https://github.com/jameskokoska/Cashew) by James Kokoska, version
5.4.3+416, commit [9cfbe50](https://github.com/jameskokoska/Cashew/tree/9cfbe50c16d95429891d44faf5f2c77a3abdb93b), licensed under the GNU
General Public License v3 (LICENSE in this folder). Nothing in Cashew was changed. The complete corresponding source is
that commit of the repository above.

Built on Windows with Flutter 3.19.6 (Dart 3.3.4), Cashew's own release flags plus a base href:

    cd budget
    flutter pub get
    flutter build web --release --web-renderer canvaskit --no-tree-shake-icons --base-href /cashew/

and copied from budget/build/web. Shown in the app at /budget (apps/web/src/app/(dashboard)/budget/page.tsx);
see docs/adr/0007-cashew-budget.md. Don't edit these files by hand: rebuild and replace the folder.
