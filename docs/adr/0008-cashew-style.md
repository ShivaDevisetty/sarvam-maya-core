# 0008. The whole app uses Cashew's style

- Status: accepted; its colours superseded by [0024](0024-vertix-look.md) (Vertix); its fonts, layouts, icons and page header still apply
- Date: 2026-10-24

## Context

The owner asked to replace the macOS Sequoia look (two-tone palettes, an orange sidebar pill, liquid glass, Avenir Next,
Lucide line icons) with [Cashew](https://github.com/jameskokoska/Cashew)'s style everywhere, in the web app and the
Flutter client: its colours, font, icons, sidebar and category editor. Files and Net Worth's Personal Digital Wallets
keep the old look. Budget is Cashew itself (ADR 0007); its look follows the app.

## Decision

Rebuild the theme on Cashew's own rules (`lib/colors.dart`), in four phases with a push after each:

1. **Foundations.**
   - **Colours:** one accent colour seeds a Material 3 scheme with `@material/material-color-utilities`
     (`Scheme.light/dark`, the code behind Flutter 3.19's `ColorScheme.fromSeed`, which Cashew is built with). Cashew's
     own mixes come on top: card, input and divider colours, button and phone-bar colours, and "Material You" and
     "full black" backgrounds.
   - **Saved per account:** `User.accentColor` (null = Cashew's default, #1B447A) and the colour style in `User.palette`
     (`standard`, `material-you`, `material-you-black`). The column kept its name, so no migration was needed, and old
     palette ids read as `standard`.
   - **Font:** Metropolis (public domain), one of Cashew's fonts, self-hosted through `next/font/local`; it replaced
     Inter on 2026-10-25 so the app and Budget share one font. Cashew's default font, Avenir LT Std, is a paid Linotype font.
   - **Icons:** Material Icons Round, Cashew's icon set, are now the default style. They come from Google's SVGs
     (Apache-2.0), generated once into `materialIcons.ts`. Lucide stays as the "Line" style.
   - **Shell:** Cashew's sidebar, a bottom navigation bar on phones (Home, Spending, Budget, More), a sign-in page in
     the style of Cashew's first screen, and its Appearance settings.
2. **Module pages** move to Cashew's patterns (titles, cards, list rows, buttons, sheets).
3. **Categories and sidebar groups.**
   - **Category editor:** Cashew's editor with its category icons. These are the Freepik/Flaticon pictures already
     shipped in `public/cashew/assets/assets/categories`, so no copies are made. (Since ADR 0019 they live in
     `public/category-icons/`; Cashew's build itself was removed on 2026-11-19.)
   - **Sidebar groups:** editable, saved per account in the existing `User.preferences` JSON (`sidebar` key), so no
     migration.
4. **Flutter client:** the same style, with Material 3 `fromSeed`, bundled Metropolis and `Icons.*_rounded`.

## Alternatives considered

- **Keep the 30 palettes and change only the shapes:** the owner chose Cashew's one-accent colour system.
- **Approximate Material 3 colours with `color-mix()`:** the colours would not match Cashew's.
- **Avenir LT Std, the exact Cashew font:** it isn't licensed for re-use on a public site.

## Consequences

- **No exceptions (2026-10-25):** Files and the wallet showcase first kept the old look in `.legacy-theme`; at the
  owner's request they now follow Cashew's style like every module, and `.legacy-theme` is gone. Every page also
  got Cashew's page header (`PageHeader`) and the sidebar Cashew's clock (`SidebarClock`), and the modules use
  Cashew's building blocks: `Segmented` tab selectors, chip-style `FilterPills`, arrowed `Amount`s and the `Fab` add
  button. Things listed in the modules get Cashew's pictures or emojis (`LookBadge`), saved in one table, `ItemLook`
  (keyed by record id or group name, scoped to the data owner), rather than an icon column on each model. Bank
  accounts and cards keep their card pictures; calendar events keep their own icon and colour fields. The Flutter app
  follows the same pass: `PageFrame` (the page header), the sidebar clock, `Segmented`, `Amount`, `Fab`, and a picture
  and colour per To-Do list (in memory, like the rest of the prototype).
- **Purple:** Cashew's accent picker includes indigo, deep purple and purple, so the no-purple rule now applies only
  to colour literals outside `src/theme/`. `check:colors` is unchanged.
- **Muted text:** it uses Cashew's "increase text contrast" shade (black 70% / white 65%), because Cashew's normal
  grey (#888) fails WCAG AA. `check:palettes` checks every accent, style and mode.
- **Buttons:** `bg-accent` buttons and links render as Cashew's secondaryContainer pill through one CSS rule, so
  module code keeps using `bg-accent` and `text-on-accent`.
- **Old palettes:** `User.palette` still defaults to `cyprus-sand` in the database; the app reads it as `standard`.
  Drop or rename the column only together with the next schema change.
- **Palette colours (2026-10-25):** at the owner's request the 30 old palettes came back as named swatches
  (`PALETTE_ACCENTS`, drawn as split circles). Each one seeds Cashew's scheme from one colour of the pair and paints
  the sidebar in the palette's old sidebar colours (`sidebarVars`); the accent alone says which palette is picked, so
  nothing new is stored. The sidebar keeps the old palettes' contrast rule (3:1), which some pairs only just meet.
- **Own colour code and search words (2026-11-07):** the style stays, but no code is ported from Cashew any more
  (ADR 0007's hybrid). `src/theme/palettes.ts`, `applyPalette.ts`, `apps/mobile/lib/theme/palettes.dart` and
  `tokens.dart` now use Material Color Utilities' tonal-spot scheme roles directly: page `surface`, cards
  `surfaceContainerLowest` (light) or `surfaceContainer` (dark), fields `surfaceContainerLow`, borders
  `surfaceContainerHigh`, muted text `onSurfaceVariant`, tonal buttons `secondaryContainer` (standard) or
  `primaryContainer` (Material You), and the phone bar `surfaceContainer` with a `secondaryContainer` pill.
  "Standard" uses grey neutral palettes, "Material You" the accent's; "full black" keeps the dark page black.
  Cashew's pastel mixes, its grey-accent scheme and its fixed shades are gone, so colours shifted a little (the dark
  page is #131313 rather than black in "standard"). The accent presets, category colours and income/expense colours
  are new HCT picks; saved colours still work. The category search words (`lib/cashewIconList.ts`,
  `apps/mobile/lib/data/cashew_icons.dart`) were written for this app from the picture names. The Flutter sign-in
  shows the app's stag logo instead of Cashew's pch.vector picture. The muted-text and Purple notes above describe
  the earlier code; `check:palettes` still checks every accent, style and mode for WCAG AA.
