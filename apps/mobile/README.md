# sarvam-maya-core: Flutter client

One app for a laptop browser, Android and iPhone. It signs in to the live site with a real account: Home, Spending and
Net Worth read live data through `lib/services/api_client.dart`, with sample data until they load, and To-Do and
Appearance stay on the device. See [ADR 0006](../../docs/adr/0006-flutter-client.md).

It uses Sarvix's style, like the web app ([ADR 0008](../../docs/adr/0008-cashew-style.md)): Material 3 colours from one accent
colour, Metropolis, Material rounded icons and Sarvix's category pictures.

Screens: sign-in, Home (drifting gradient, info bar), To-Do (tap or swipe to complete, drag to reorder), Spending
(count-up stats, drawn-in line chart, category donut, budget bars, Sarvix's categories with their editor), Net Worth
(wallets fan out their cards on hover or tap) and Appearance (accent colour, Material You, full black, light/dark/system,
and the sidebar's order). Wide screens get Sarvix's sidebar; phones get its navigation bar.

## Run

Flutter 3.47 / Dart 3.13 (the pipeline uses 3.47.8).

```sh
flutter pub get
flutter run -d chrome      # web
flutter analyze
flutter test
flutter build web          # output in build/web
```

Android needs Android Studio (`flutter doctor`); iPhone builds need a Mac. iPhones use the web app installed from Safari
(Share › Add to Home Screen, ADR 0015) instead.

The app talks to the live site. To point a build at another deployment (a test one):
`flutter run --dart-define=API_BASE_URL=https://<deployment>.vercel.app`.

Signing in: a wrong password, a rate limit or no connection says why and stays on the sign-in screen; "Look around with
sample data" opens the app without an account. Android's back button returns to Home before it leaves the app, and
phones find Sign out at the end of Appearance (wide screens: the sidebar).

## Layout

- `lib/theme/`: Sarvix's colour scheme (`palettes.dart`, the same values as `apps/web/src/theme/palettes.ts`), tokens
  (`AppColors`, `Motion`, `Radii`), theme (Metropolis, fields, buttons, navigation bar)
- `lib/widgets/common.dart`: `SurfaceCard`, `Glass` (a solid floating layer), `CountUp`, `Tiles`, Sarvix's `PageFrame` (centred title, pinned bar, optional `Fab`), `Segmented`, `Amount`, the `.enter(i)` entrance
- `lib/widgets/category.dart`: `CategoryTile` and Sarvix's category editor sheet
- `lib/shell/app_shell.dart`: Sarvix's sidebar (with its clock) and navigation bar
- `lib/screens/`: one file per screen
- `lib/services/api_client.dart`: sign-in and live data; `lib/models/`: its records
- `lib/data/sample.dart`: sample data; `lib/data/category_icons.dart`: Sarvix's category pictures and search words
- `assets/`: the category pictures (by Freepik, from Flaticon), the Brand Kit V3.2 logo and wordmarks, and Metropolis 400, 500 and 600
  (version 11.000 from github.com/dw5/Metropolis, the web's version; public domain, its licence in `assets/fonts/`)

The eye button on Home, Spending and Net Worth hides every amount and is remembered on the device (`amountsHidden` in
`lib/widgets/common.dart`). Show amounts through `money()`, so they hide with the rest.

Screens use `context.colors` tokens only, never raw colours, so every accent, Material You and dark mode work.
