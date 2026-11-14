# 0018. Modular Home and a resizable sidebar

- Status: accepted
- Date: 2026-11-14

## Context

Home was a fixed set of cards, and the laptop sidebar a fixed 268 px panel (the redesign had dropped its fold). The
owner asked for a Home made of widgets they can move, resize, hide and add back, including a stack of account cards, a
month of transaction days, a circle of favourite contacts and upcoming birthdays, and for a sidebar that folds to an
icon rail and can be dragged to any width. A preview was approved first.

## Decision

- **Home's widgets** (`lib/homeLayout.ts`, `components/home/HomeBento.tsx`, `widgets.tsx`): 17 widgets, one per card,
  each reading its module's own route. The layout is an ordered list (`{ id, w: 1|2|3, h: 1|2, visible }`) in
  `User.preferences.home`, not coordinates: cards flow through 3 columns on wide laptops, 2 on smaller ones and 1 on
  phones, with dense packing, so every size fits every screen and nothing overlaps. The owner chose this over free x/y
  placement, which needed a new library. Customize shows a drag handle (laptops), up and down arrows (everywhere), a
  size picker (1×1, 2×1, 1×2, 2×2, full width) and hide; Add widget brings hidden ones back; Reset returns to the
  default. `GET/PUT/DELETE /api/preferences/home` (admin only, like Home) saves it, cleaned by `toHomeLayout`; the page
  renders the saved layout on the server, so nothing moves on load.
- **Your circle** shows contacts pinned with a new `Contact.pinned` column (migration `contact_pinned`, a plain added
  column with a default; the Contacts page has a pin button). Quick actions: view, log a split (Net Worth › Owed &
  Lent), call, message or email.
- **The sidebar's width** (`components/sidebar/sidebarSize.ts`): dragged from 200 to 320 px (default 240), folded to a
  72 px icon rail by the arrow button or Ctrl+B (not while typing), and snapping to the rail when let go below 140 px.
  The rail shows a name tooltip on hover or focus. Saved in `User.preferences.sidebarSize` through
  `PATCH /api/preferences/sidebar/size` (every account, since members have the sidebar too) and rendered at that width
  by the server.
- Colours come from the scheme tokens, not the spec's hex values, so palettes and dark mode keep working.
- The Flutter app keeps its Home for now; the saved layout is there for it to follow later.

## Alternatives considered

- Free x/y grid (react-grid-layout): a new dependency and a separate order for phones.
- localStorage for the sidebar width: the server already reads the preferences for the layout, so it renders the
  saved width directly.

## Consequences

- Each widget fetches what it needs; widgets asking for the same address share one request. A Home with every widget
  shown makes about 15 small requests, against the 7 before.
- The sidebar folds and unfolds at once. Animating its width re-lays out the whole page on every frame, and folding
  is often done with Ctrl+B (the motion review). Dragging follows the pointer.
- `check:homelayout` and the sidebar check cover the layout rules; the smoke tests cover the routes and the pin.
