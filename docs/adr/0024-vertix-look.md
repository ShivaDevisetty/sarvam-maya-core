# 0024. Vertix replaces Cashew's look

- Status: accepted; amended 2026-11-20: Metropolis is the only text font (headings and body), and the design system is called Sarvix throughout the app's code, comments and docs (`theme/sarvix.css`, `data-palette="sarvix"`). Credits and licence notices keep naming their sources. Colours, depth and motion superseded by 0029 (2026-12-04).
- Date: 2026-11-20

## Context

The owner supplied "Dashboard v14" (Vertix), a finance dashboard design (`D:\UI's\Dashboard v14.zip`), and approved a preview of Home in its exact look. A first build offered it as Style 2 beside Cashew's look (ADR 0008); the owner then chose to have only Vertix, for every account. Vertix uses Inter, grey neutrals, flat white cards, solid black buttons and pills, one of five accents for highlights, and more motion than the app allows today.

## Decision

Vertix is the app's only look. `schemeVars(accent, mode)` in `theme/palettes.ts` fills the same CSS variables the Material scheme did, from Vertix's neutrals and one of its five accents (orange, blue, green, violet, rose); `theme/vertix.css` adds its type, shapes and depth, keyed off `data-palette="vertix"` on `<html>`. Type stays Cashew's Montserrat with Metropolis headings (the owner's choice over v14's Inter), shown no heavier than semibold as v14 does. Cashew's Material colours (Material You, full black, the nine accents and a custom one, the 30 two-colour palettes) and `@material/material-color-utilities` are gone from the web app. Cashew's fonts, layouts, Material rounded icons and page header stay (ADR 0008 for those).

- Colours are v14's, with the few that fail WCAG AA nudged until they pass (`check:palettes`): grey text #8C8C8C → #6B6B6B, orange #EF6537 → #EA5F30, blue #3D6EF5 → #3566E8. Accent-coloured text is darkened (lightened in dark mode) to 4.5:1. Income and expense keep the app's readable greens and reds.
- Main buttons (`bg-accent` buttons, which draw `--btn-bg`) are v14's solid black, white in dark mode; the accent is for highlights, toggles and selections.
- `User.palette` stays as a column but only `vertix` is accepted; whatever was saved before is ignored. A saved accent that isn't one of the five shows as orange.
- It ships in releases: 1 and 2 together (2026-11-20), the colours, cards, buttons, page titles and pop-ups, and v14's pill top bar (the sidebar's groups as tabs) over a round rail of every page in place of the sidebar, with the phone bar as a floating pill; the sidebar width setting and its API go; 3, v14's Home overview on live data; 4, module by module, v14's tables and tiles, and its motion (reduced motion and Animations off still stop it).

## Alternatives considered

- Two styles, each account choosing (built first): the owner wants one look.
- Only Home in v14's look: Home would look like a different app from Cashflow, Fitness and Settings.
- v14's exact colours: its grey text (3.3:1) and white on its orange (3:1) are hard to read.

## Consequences

- Anyone who used Material You or a two-colour palette now sees Vertix with orange until they pick one of the five accents.
- The Flutter app doesn't read the colour style and keeps Cashew's colours.
- CLAUDE.md's motion setting (3/10) stays until release 4 brings v14's motion with its own rule.
- `check:tokens` doesn't count `src/theme/`, where v14's raw values live (`vertix.css`, `palettes.ts`).
