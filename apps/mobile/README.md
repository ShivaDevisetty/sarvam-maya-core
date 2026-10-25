# sarvam-maya-core: Flutter client (design prototype)

One app for a laptop browser, Android and iPhone. For now it runs on sample data with no server and no real sign-in
(any email and password work). See [ADR 0006](../../docs/adr/0006-flutter-client.md).

Screens: sign-in, Home (drifting gradient, glass info bar), To-Do (tap or swipe to complete, drag to reorder), Spending
(count-up stats, drawn-in line chart, category donut, budget bars), Net Worth (wallets fan out their cards on hover or
tap) and Appearance (3 palettes, light/dark/system). Wide screens get the sidebar; phones get a bottom bar.

## Run

Flutter stable 3.47 / Dart 3.13.

```sh
flutter pub get
flutter run -d chrome      # web
flutter analyze
flutter test
flutter build web          # output in build/web
```

Android needs Android Studio (`flutter doctor`); iPhone builds need a Mac.

## Layout

- `lib/theme/`: palettes (same values as `apps/web/src/theme/palettes.ts`), tokens (`AppColors`, `Motion`, `Radii`), theme
- `lib/widgets/common.dart`: `SurfaceCard`, `Glass`, `CountUp`, `Tiles`, `PageHeader`, the `.enter(i)` entrance
- `lib/shell/app_shell.dart`: sidebar and bottom bar with the orange pill
- `lib/screens/`: one file per screen
- `lib/data/sample.dart`: all sample data

Screens use `context.colors` tokens only, never raw colours, so every palette and dark mode work.
