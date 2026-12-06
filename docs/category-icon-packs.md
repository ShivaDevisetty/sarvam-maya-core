# Category icon packs

The pictures beside categories and accounts (Cashflow, budgets, charts, To-Do lists; `components/expenses/Chip.tsx`
on the web, `widgets/category.dart` in Flutter) can come from an artwork pack, drawn on one of six background shapes.
Interface icons (buttons, navigation, Settings) are a separate system: Solar, in the account's icon style (ADR 0030, `docs/icon-sources.md`).

## Where it lives

- `apps/web/src/lib/categoryLook.ts`: the six shapes, the pack manifest (`CATEGORY_PACKS`) and how a picture's file is
  picked; checked by `npm run check:categorylook`.
- `User.preferences.categoryIcons = { pack, shape }`, through `GET/PATCH /api/preferences/category-icons` (admin, like
  the display settings; a member sees the defaults). The web reads it on the server (no flash); Flutter loads it at
  sign-in and when the app comes back (`ApiClient.categoryShape`).
- Shapes: CSS in `apps/web/src/theme/sarvix.css` (`data-cat-shape` on the app frame); Flutter draws the same six with
  built-in shapes. Nothing chosen keeps today's tiles: rounded squares, and circles in lists and badges.

## Packs installed (28 Nov 2026)

| Pack | Style | Source and licence | Covers |
|---|---|---|---|
| Classic (the default) | Flat illustration | The app's own pictures: Freepik, from Flaticon (attribution) | every category |
| Fluent Flat, Fluent Color, Fluent High Contrast, Fluent 3D | Flat, Gradient, Black filled, Dimensional | [Fluent Emoji](https://github.com/microsoft/fluentui-emoji), Microsoft, MIT | 146 of 277 |
| Noto | Cartoon | [Noto Emoji](https://github.com/googlefonts/noto-emoji) 2D SVGs, Google, Apache-2.0 (`2D/svg/LICENSE`) | 146 of 277 |
| Twemoji | Flat | [Twemoji](https://github.com/jdecked/twemoji), Twitter and contributors, CC-BY 4.0 (credited in Settings › Credits) | 146 of 277 |

`apps/web/scripts/make-category-packs.mjs` builds them: it matches each category picture to an emoji by exact name or
keyword (plus a list checked by eye, and a deny list of wrong matches), downloads the files, refuses any SVG with script
or outside links, and writes `public/category-packs/`, the Flutter app's `assets/category-packs/` and
`src/lib/categoryPacks.json`. A category with no match keeps its Classic picture in every pack. Licence texts ship in
`public/category-packs/licences/`. Noto's 3D images are left out: they carry no licence of their own. On the phone,
Fluent Color is raster (its SVGs shade with filters flutter_svg doesn't draw), and High Contrast is recoloured for dark
mode on both web and phone.

The five Flaticon packs from the owner's links stay listed as waiting for download: Flaticon and Freepik need the
owner's own signed-in account, and their terms don't allow automated downloading.

| Pack id | Link | Style family |
|---|---|---|
| `flaticon-grocery` | https://www.flaticon.com/packs/grocery | Lineal Color |
| `flaticon-grocery-2` | https://www.flaticon.com/packs/grocery-2 | Outline |
| `flaticon-travel-app-icons-2` | https://www.flaticon.com/packs/travel-app-icons-2 | Lineal Color |
| `flaticon-transportation-icon-set` | https://www.flaticon.com/packs/transportation-icon-set | Flat |
| `flaticon-finance-266` | https://www.flaticon.com/packs/finance-266 | Flat |

## Installing a pack

1. On the pack's page, signed in, check the author, the licence (free with attribution, or premium) and whether SVG
   is offered on your plan. Download it.
2. Put the files in `apps/web/public/category-packs/<pack id>/` (and, for the phone, `apps/mobile/assets/category-packs/
   <pack id>/` plus a line in `pubspec.yaml`; the Flutter side of packs is built when the first one is installed).
3. In `CATEGORY_PACKS`, fill in `author`, `licence`, `attribution`, `format`, `version`, set `status` to `installed`
   or `partial`, and map category picture names (`lib/categoryIconList.ts`) to file names in `files`. Map a file only
   to a category it really shows; a category without a match keeps the app's own picture.
4. Add the pack to `apps/web/src/data/credits.json` with its attribution, then `node scripts/credits.mjs --write`.
5. `npm run check:categorylook` and `check:credits`, then the usual review and CI.

The pack you choose loads only its own files, one small image per tile on screen (lazy-loaded), so installing more
packs doesn't make pages heavier.
