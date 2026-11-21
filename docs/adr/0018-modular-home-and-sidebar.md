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
  default. `GET/PUT/DELETE /api/preferences/home` (every signed-in account, its own layout) saves it, cleaned by `toHomeLayout`; the page
  renders the saved layout on the server, so nothing moves on load.
- **Your circle** shows contacts pinned with a new `Contact.pinned` column (migration `contact_pinned`, a plain added
  column with a default; the Contacts page has a pin button). Quick actions: view, log a split (Net Worth › Owed &
  Lent), call, message or email.
- **The sidebar's width** (removed 2026-11-20: Vertix's round rail and top bar replaced the sidebar on laptops, ADR 0024; what follows is history) (`components/sidebar/sidebarSize.ts`): dragged from 200 to 320 px (default 240), folded to a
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
- The sidebar folds and unfolds with a 200 ms width transition (off with reduced motion, and while dragging, which
  follows the pointer). The motion review flagged it: width is a layout property, so the page is laid out again on
  every frame, and the change also runs from Ctrl+B. The owner chose to keep it.
- Unsaved layout and width changes are sent with `keepalive` when the page is hidden or closed, so a change made just
  before closing isn't lost.
- Members have Home too (2026-11-14): `/dashboard` is in `MEMBER_ROUTES`, their layout offers only the widgets their
  data allows (Spending, Fitness, Journey; `widgetAllowed`), and `/api/preferences/home` takes every signed-in account,
  always under its own id. Members still start in Spending.
- `check:homelayout` and the sidebar check cover the layout rules; the smoke tests cover the routes and the pin.
