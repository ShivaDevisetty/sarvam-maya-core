# Category icon packs

The pictures beside categories and accounts (Cashflow, budgets, charts, To-Do lists; `components/expenses/Chip.tsx`
on the web, `widgets/category.dart` in Flutter) can come from an artwork pack, drawn on one of six background shapes.
Interface icons (buttons, navigation, Settings) are a separate system and always Two-colour (`docs/icon-sources.md`).

## Where it lives

- `apps/web/src/lib/categoryLook.ts`: the six shapes, the pack manifest (`CATEGORY_PACKS`) and how a picture's file is
  picked; checked by `npm run check:categorylook`.
- `User.preferences.categoryIcons = { pack, shape }`, through `GET/PATCH /api/preferences/category-icons` (admin, like
  the display settings; a member sees the defaults). The web reads it on the server (no flash); Flutter loads it at
  sign-in and when the app comes back (`ApiClient.categoryShape`).
- Shapes: CSS in `apps/web/src/theme/sarvix.css` (`data-cat-shape` on the app frame); Flutter draws the same six with
  built-in shapes. Nothing chosen keeps today's tiles: rounded squares, and circles in lists and badges.

## Status on 28 Nov 2026: no pack installed

Every category still uses the app's own pictures (`public/category-icons/`, 277 PNGs by Freepik from Flaticon,
credited in Settings › Credits). They're the internal fallback, never a pack you choose, and they stay until
replacement packs cover the categories you use.

Packs can't be added automatically: Flaticon and Freepik downloads need your own signed-in account, their terms don't
allow automated downloading, and their watermarked previews aren't usable. So the packs from your links are listed in
the manifest as **waiting for download** (Settings › Appearance › Category icons shows them, not as choices):

| Pack id | Link | Style family |
|---|---|---|
| `flaticon-grocery` | https://www.flaticon.com/packs/grocery | Lineal Color |
| `flaticon-grocery-2` | https://www.flaticon.com/packs/grocery-2 | Outline |
| `flaticon-travel-app-icons-2` | https://www.flaticon.com/packs/travel-app-icons-2 | Lineal Color |
| `flaticon-transportation-icon-set` | https://www.flaticon.com/packs/transportation-icon-set | Flat |
| `flaticon-finance-266` | https://www.flaticon.com/packs/finance-266 | Flat |

Each of these covers one subject (groceries, travel, transport, finance), so on its own none covers the 277 categories.
A pack whose pictures cover part of the list is installed as `partial`; the rest keep the app's own pictures.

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
