# 0030. Solar icons on every platform, in six styles

- Status: accepted
- Date: 2026-12-05

## Context

Interface icons were Two-colour only from 28 Nov 2026, with no style choice (recorded in CLAUDE.md, DESIGN.md and
docs/icon-sources.md, without an ADR): Lucide's line art with its details in the accent on the web, Material Icons
Round as the fallback, and Flutter's screens on Material Icons with only the navigation in Two-colour. Three icon
families, two generators and two different looks between the apps. The owner approved one icon system for the web,
the installed app and the Flutter app (Android, iPhone): Solar by 480 Design, in all six of its styles, with a choice
of style and colour per account (SARVIX Solar Universal Icon Kit, 5 Dec 2026).

## Decision

Every interface icon is a Solar icon, named by meaning in one registry (`apps/web/src/components/icons/
solar.registry.json`) that both apps are generated from (`apps/web/scripts/make-solar-icons.mjs`, from the pinned
`@iconify-json/solar` 1.2.16, CC BY 4.0). Settings › Appearance offers the six styles (Broken, Line duotone, Linear,
Outline, Bold, Bold duotone) and three colour modes (Colorful, Monochrome, Theme adaptive); the default is Bold duotone
and Colorful. This supersedes the "Two-colour only, no style choice" rule.

- **Web:** `AppIcon` (and the Lucide-named shim `components/icons/lucide.tsx`, generated) draws `<use>` into one SVG
  sprite per style in `public/icons/solar/`, named by content hash. No icon art ships in JavaScript; only the chosen
  style's sprite is fetched, from the app itself, and cached.
- **Flutter:** `SarvixIcon` (`lib/widgets/sarvix_icon.dart`) draws `SIcon` ids from one JSON asset per style
  (`assets/icons/solar/`) with flutter_svg, taking size and colour from the IconTheme like `Icon`.
- **Colour:** icons draw in currentColor, Solar's duotone parts at their own opacity. Places in the app (navigation)
  take their module's hue in Colorful (the category colours, moved to 3:1 against cards and page: `--mod-N` in
  `theme/palettes.ts`, `SarvixIcon.moduleHue`), the accent in Theme adaptive, the text colour in Monochrome. Status
  icons (a warning, a delete, money in and out) keep their meaning colours in every mode.
- **Preferences:** `iconStyle` and `iconColor` in the account's display settings (`User.preferences.display`, `lib/
  display.ts`), so they reach every device: no schema change, the existing routes (`/api/preferences/display` for the
  admin, `/api/account` for a member) and their validators. Look around keeps its own on the phone, apart from any
  account's; signing out forgets the account's.
- **State cues:** a favourite's filled star and the money arrows pin one style (`name@style` in the registry), so a
  state never depends on the chosen style. Arrows along the reading direction mirror in right-to-left text.
- **Not icons:** brand logos and wordmarks, launcher icons and splash, category pictures (their own packs, ADR 0008),
  charts, illustrations and artwork, the animated Files controls, emoji, and controls drawn by the browser or OS.
  `npm run check:icons` lists each web exception with its reason and fails on any other icon family or inline icon.
- **Removed:** `lucide-react`, the Two-colour generator and its outputs (web and Flutter), the Material Icons Round
  copies, `DuoIcon`, and Material Icons in Flutter's screens.

## Consequences

- One look and one vocabulary for both apps; a new screen names an icon id and inherits the style and colour.
- `check:solar` fails on a missing style, an unknown Solar name, a duplicate id or a stale output; `check:icons` on a
  bypass. Adding an icon: a line in the registry, then the generator.
- The default sprite is about 84 KB compressed (Outline, the largest, about 143 KB), fetched once per chosen style;
  the Flutter assets add about 1.5 MB uncompressed to the app. The web's icon JavaScript is gone.
- Icons no longer draw their details in on hover (the Two-colour animation): no icon animates by default.
- Solar's licence (CC BY 4.0) needs its credit: Credits (`credits.json`, README) and About in both apps.
