# Untangle audit: navigation, modules and tokens (2026-12-04)

Run with the `untangle-audit` skill before the Pearl Aurora work (ADR 0029). The audit was read-only; the fixes marked
**Pearl** are part of that approved work, and the rest are candidates that need the owner's go-ahead.

## Decision log

### F1. One destination list for every navigation surface (Pearl)

`lib/destinations.ts` holds each destination once: its id, label, route, icon, its place (primary tab, module, account)
and its Cashflow area. The rail, phone tabs, Menu grid, left drawer and the command palette's "Go to" list all read it.
Access stays with `MEMBER_ROUTES` through `roleCanOpen`. Flutter keeps its own list, but `check:destinations` fails when
its labels or order differ from the web's.

- `components/sidebar/nav-config.ts:10` NAV lists the 11 rail links with labels, routes and icons.
- `lib/mobileNav.ts:6-8` lists the same primary pages twice more (`PRIMARY_IDS` and `PRIMARY_ROUTES`) and the eight
  modules (`DRAWER_IDS`); only the ids are checked against nav-config (`mobileNav.check.ts`).
- `components/palette/CommandPalette.tsx:136-145` keeps its own nine `navItem` entries with their own labels, routes
  and lucide icons, so a renamed or new module needs a separate edit here.
- `components/settings/ModulesPanel.tsx:19` names the same modules with a different id vocabulary (`cashflow`, `wealth`,
  `todo`, `ids`, `travel` against `budget`, `banking`, `tasks`, `identity`, `trips`).
- `apps/mobile/lib/shell/phone_navigation.dart:11-12` copies the labels (`kPrimary`, `kDrawer`) with nothing tying them
  to the web.

### F2. Pearl tokens through the existing token sources only (Pearl)

The Pearl palette replaces Sarvix's in `theme/palettes.ts` (accents, neutrals and the contrast helpers that already
exist) and in `palettes.dart`; `theme/sarvix.css` becomes the Pearl shape and depth sheet. No second token file.
`check:palettes` grows to compare the Flutter neutrals as well as the accents.

- `theme/palettes.ts:52` ACCENTS and `apps/mobile/lib/theme/palettes.dart:12` are tied by `check:palettes`. Good.
- The neutrals in `schemeVars` (`palettes.ts:65`) and Flutter's AppColors (`tokens.dart`) have no check, so they can drift.
- `palettes.dart:20` still keeps `paletteAccents` "the same as the web app's PALETTE_ACCENTS", which no longer exists
  on the web, and `ColourStyle` (standard, Material You) has no web counterpart. Kept: Flutter tests use them. Noted
  as drift; Pearl's Flutter Appearance shows only what the web has.

### F3. Motion tokens in one place per platform, checked against each other (Pearl)

The M14 values go into `lib/motion.ts` (durations, curves, springs, as numbers and CSS variables) and into Flutter's
`Motion` class. `check:motion` compares them.

- `lib/motion.ts` holds Framer variants only (250, 200, 180, 150 ms), while `theme/sarvix.css` and `globals.css` set
  their own transition times.
- `apps/mobile/lib/theme/tokens.dart:189` Motion: fast 180, medium 320, expand 220, slow 600, chart 900, stagger 60.
  Nothing ties the two.

### F4. Private routes derive from the destination list (candidate)

- `lib/pwa.ts:56` PRIVATE_PREFIXES must contain every private page, or the service worker may cache it. A new module
  needs a manual edit here. `check:pwa` could assert that every destination route is covered.

### F5. Unused code (candidates; verify each before removal)

knip (report only) lists 4 unused files, 67 unused exports, 24 unused types, one unused dependency
(`@tesseract.js-data/eng`) and one unused dev dependency (`vercel`). Most exports are kept for `*.check.ts` scripts.
The ones relevant here:

- `components/layout/PageHeader.tsx` is a second PageHeader beside `components/ui/PageHeader.tsx`, the one CLAUDE.md
  names. Candidate for removal after a usage check.
- `lib/mobileNav.ts` exports `PRIMARY_ROUTES`, `onRoute` and `SWIPE` that nothing outside the file uses; F1 replaces
  them.
- `components/ui/IconChip.tsx`, `components/ui/CurrencySelect.tsx` and `lib/imageProcessing.ts`: unused files.

### Not findings

- `lib/admins.ts:26` MEMBER_ROUTES duplicates routes on purpose: it is the access authority and stays independent.
- `lib/searchCore.ts:19` lists search scopes, which are record kinds, not pages.
- `lib/moduleFolders.ts` lists Drive folders.
- `lib/homeLayout.ts` lists Home widgets.

## What the Pearl work changes

F1, F2 and F3, each with its check. F4 and F5 wait for the owner.
