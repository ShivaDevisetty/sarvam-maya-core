# Icon sources and licenses

The app's interface icons are Solar (ADR 0030), named by meaning in one registry for the web and Flutter apps
(`apps/web/src/components/icons/solar.registry.json`) and drawn in the account's style and colour (Settings ›
Appearance › Icons): `<AppIcon name="..." />` on the web, `SarvixIcon(SIcon.x)` in Flutter. `npm run check:icons`
fails on any other icon family.

Licenses were checked on 2026-12-05 from each package's metadata. Re-check them before adding more assets.

## Shipped

| Source | URL | License | What is used | Where | Attribution |
|---|---|---|---|---|---|
| Solar by 480 Design (`@iconify-json/solar` 1.2.16, a dev dependency read at build time) | https://github.com/480-Design/Solar-Icon-Set, https://icon-sets.iconify.design/solar/ | CC BY 4.0 | The icons the registry names, in all six styles (Broken, Line duotone, Linear, Outline, Bold, Bold duotone), copied unchanged by `apps/web/scripts/make-solar-icons.mjs`; drawn in currentColor | `apps/web/public/icons/solar/` (one sprite per style), `apps/mobile/assets/icons/solar/` (one JSON per style) | Required: Credits (`credits.json`, README) and About, "Solar by 480 Design, CC BY 4.0" |

## Not interface icons

Brand logos and wordmarks, launcher icons and splash, category pictures (their own packs: `docs/category-icon-packs.md`),
charts, illustrations and artwork, the animated Files controls, emoji, and controls the browser or OS draws. The web's
are listed with their reasons in `apps/web/scripts/check-icons.mjs`.

## Retired

- **5 Dec 2026 (ADR 0030):** the Two-colour style (Lucide line art, `lucide-react`, `make-duo-icons.mjs`, `duoIcons.ts`,
  the Flutter `DuoIcon`), the Material Icons Round copies (`roundedIcons.ts`) and Material Icons in Flutter's screens.
- **28 Nov 2026:** the Rounded, Line, 3D Colorful and Rive Animated styles and their Settings choice, with
  `public/icons/3d/` (realvjy/3dicons, CC0-1.0), `public/icons/rive/` (nikkieke/rive_animated_icons, MIT, and the Rive
  runtime's `rive.wasm`) and `@rive-app/canvas-lite`.
