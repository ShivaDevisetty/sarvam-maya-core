# Icon sources and licenses

The app renders every icon through `<AppIcon name="..." />` (`apps/web/src/components/icons/`). The user picks a style in Settings > Appearance > Icons. Any name a style doesn't cover falls back to the default Rounded (Material Icons Round) icon, and so does any asset that fails to load.

Licenses were checked on 2026-09-28 from each repository's `LICENSE` file and the GitHub API. Re-check them before adding more assets.

## Shipped

| Source | URL | License | What is used | Where | Attribution |
|---|---|---|---|---|---|
| Material Icons, Round (`@material-design-icons/svg` 0.14.15, Google) | https://github.com/marella/material-design-icons | Apache-2.0 | 106 SVGs, generated once into `materialIcons.ts` (no package installed); the set Cashew uses (Flutter `Icons.*_rounded`), ADR 0008 | `apps/web/src/components/icons/materialIcons.ts`, "Cashew" style: the default, and the fallback for every other style | Not required |
| Lucide (`lucide-react`, already a dependency) | https://github.com/lucide-icons/lucide | ISC | Line icons | "Line" style; components that import it directly | Not required |
| realvjy/3dicons | https://github.com/realvjy/3dicons | CC0-1.0 | 41 "color" / "dynamic" PNGs from the project's CDN, resized to 96px WebP (115 KB total) | `apps/web/public/icons/3d/`, "3D Colorful" style | Not required (public domain); credited here anyway |
| nikkieke/rive_animated_icons | https://github.com/nikkieke/rive_animated_icons | MIT | `assets/icon-set.riv` (95 KB, unmodified) | `apps/web/public/icons/rive/icon-set.riv`, "Rive Animated" style | MIT notice: Copyright (c) 2024 Nikki Eke |
| Rive web runtime (`@rive-app/canvas-lite`, pinned 2.43.1) | https://github.com/rive-app/rive-wasm | MIT | JS runtime plus `rive.wasm`, self-hosted | `apps/web/public/icons/rive/rive.wasm` | MIT notice in the package |

`rive.wasm` is copied from `node_modules/@rive-app/canvas-lite/`, so the runtime never loads it from a CDN (no CDN at runtime). **If you upgrade `@rive-app/canvas-lite`, copy the new `rive.wasm` over this one.** The version is pinned for that reason.

## Investigated, not shipped

| Source | License | Why not |
|---|---|---|
| realvjy/3dicons-figma | MIT | A Figma plugin. It's a design tool, not a runtime asset. |
| spemer/lottie-animations-json | MIT | Only 5 animations (tab bar, FAB, favourite heart, pagination), none of them app icons. A "Lottie" style would have animated one icon, so it isn't offered. |
| useAnimations/react-useanimations | None declared (GitHub: NOASSERTION) | License unclear, so not shipped. |
| mingcute-design/mingcute-animation | None | No license means no permission to redistribute. |
| noahelhadedy/free-icon-resources | None declared | A curated list of links, not assets. Useful as a reference when looking for more sets; check each linked set's own license. |

## Not in this system

Real bank or company logos. The icon system represents concepts (`bank`, `upi`, `ach`), never an institution. Account logos the user uploads go through the Files module (`ExpenseAccount.logoFileId`).
