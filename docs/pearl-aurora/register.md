# Pearl Aurora: coverage register (118 decisions)

Status on the feature branch, 118 entries (ADR 0029). The owner approved all 118: 113 Implement, P01 and P05 with
a placeholder part, P03 and P04 as UI placeholders, M14 with modification. This register says what exists now, so the
remaining work stays visible; nothing here is deferred by decision except where it says "Placeholder (decision)" or
the owner's conditions apply (O20 Rive).

- Built (branch): 34
- In the app: 31
- Partly: 25
- Not built yet: 16
- Reference only: 7
- Needs a device: 3
- Placeholder (decision): 2

| ID | Capability | Status | Evidence or what's left |
|---|---|---|---|
| P01 | Sign-in | Built (branch) | Pearl sign-in; Google/Apple buttons disabled and labelled; email/password unchanged |
| P02 | Dashboard | Partly | Home restyled through Pearl tokens; layout unchanged |
| P03 | Pricing | Placeholder (decision) | Membership: monthly/yearly example prices; no billing |
| P04 | Paywall | Placeholder (decision) | Simulated upgrade: Plan, Review, Done; no card field, nothing charged |
| P05 | Landing page | Built (branch) | Public landing page at /; 'Request an invite' disabled; no sign-up endpoint |
| P06 | Micro-interactions (7) | Partly | Numbers count up and duo icons draw in (existing); haptic on Quick Expense save (new). Not yet: saved-item flight, hold to peek, shared element, rare celebration |
| P07 | UX laws (17) | Partly | Applied in the new navigation: Hick (grouped areas), Fitts (44 px), Jakob (familiar tabs and drawer) |
| P08 | Validation (squint, 5-second, delete tests; visual regression) | Partly | CI screenshots and axe a11y e2e; squint, five-second and delete tests exist in the preview only |
| P09 | Design tools (11) | Built (branch) | All 11 tools evaluated with licences (preview register); none added as a dependency |
| P10 | References first | Built (branch) | References registry and licences in the preview |
| P11 | Design extraction | In the app | sarvix-reference-design skill; its fixtures now read Pearl tokens |
| P12 | Design memory and tokens | Built (branch) | One token source per platform, tied by check:palettes and check:motion; untangle-audit skill |
| P13 | Graphics in code | Partly | Existing code-drawn graphics (Journey map, charts); no new ones |
| NAV | Navigation model | Built (branch) | lib/destinations.ts; tabs, Menu grid, drawer, palette from one list; check:destinations |
| M01 | Exaggeration | In the app | Vault PIN shake |
| M02 | Origin awareness | Partly | Sheets and menus; popover origin per component |
| M03 | Staggering | In the app | Cards rise 45 ms apart on page load |
| M04 | Squash & stretch | Not built yet | Allowed by ADR 0029 (within 4%); not applied yet |
| M05 | Rubber banding | Partly | Platform overscroll (iOS bounce, Android stretch) |
| M06 | Doherty threshold | Partly | Press states; Doherty spinner pattern exists in places |
| M07 | Anticipation | Not built yet |  |
| M08 | Fitts’s law | Built (branch) | 44 px targets on all new controls |
| M09 | Slow in, slow out | Built (branch) | EASE_OUT and Motion.ease tokens |
| M10 | Hick’s law | Built (branch) | Five Cashflow areas; grouped drawer |
| M11 | Follow-through | Not built yet | Allowed for rare moments; not applied yet |
| M12 | Arcs | Not built yet |  |
| M13 | Von Restorff effect | Partly | Overdue and due-soon badges |
| M14 | Timing | Built (branch) | DUR tokens on web and Flutter, check:motion; device benchmark pending |
| M15 | Interruptible motion | Partly | Sheets follow the finger; SPRING token defined, not yet wired to drawers |
| M16 | Secondary action | Not built yet |  |
| M17 | Solid drawing | Built (branch) | One shadow system (Pearl two-layer depth) |
| M18 | Frequency of use | Built (branch) | No stagger on Menu or area switches; tabs switch instantly |
| M19 | Peak–end rule | Not built yet | SPRING_CELEBRATE defined; no celebration yet |
| I01 | Modal / dialog | In the app |  |
| I02 | Bottom sheet | In the app |  |
| I03 | Toast / snackbar | In the app |  |
| I04 | Popover | In the app |  |
| I05 | Drawer | Built (branch) | Shortcuts drawer (web and Flutter) |
| I06 | Full-screen workflow | In the app | Quick add, Quick Expense |
| I07 | Tooltip | In the app | Rail tooltips |
| I08 | Inline validation | In the app |  |
| I09 | Banner | In the app |  |
| I10 | Dropdown menu | In the app |  |
| I11 | Context menu | Not built yet | No right-click or long-press menu yet |
| I12 | Action sheet | Partly | Bottom sheets with actions in places |
| I13 | Skeleton loader | In the app |  |
| I14 | Empty state | In the app |  |
| I15 | Error state | In the app |  |
| I16 | Progress indicator | In the app |  |
| I17 | Stepper / wizard | Built (branch) | Simulated upgrade steps; existing quick-add steps |
| I18 | Search command palette | In the app | Command palette, now reading the destination list |
| I19 | Expandable panel | In the app | ExpandableCard |
| I20 | Notification center | In the app |  |
| O01 | Interactive motion playground | Reference only | In the preview (artifact); not shipped in the app by design |
| O02 | Flutter animation examples | Reference only | Preview code examples |
| O03 | Next.js/React interaction examples | Reference only | Preview code examples |
| O04 | Spring physics and velocity | Partly | SPRING tokens; Sheet drag uses velocity |
| O05 | Animation state machine | Not built yet |  |
| O06 | Component showcase | Reference only | Preview component showcase |
| O07 | Visual design token schema | Built (branch) | NEUTRALS, ACCENTS, DUR exported and checked |
| O08 | Token synchronization | Built (branch) | check:palettes and check:motion compare web and Flutter |
| O09 | Visual regression | Partly | CI screenshots each run; no pixel diff yet |
| O10 | Performance profiling | Needs a device | Flutter DevTools on a phone |
| O11 | Accessibility automation | In the app | axe on every page in CI |
| O12 | Memory and lifecycle detection | Needs a device | Repeated open/close memory plateau on a phone |
| O13 | FlutterTemplates visual gallery | Reference only | FlutterTemplates: per-template licences unread |
| O14 | Architecture and flow diagrams | Reference only | Preview diagrams |
| O15 | Dependency and licence inventory | Built (branch) | Credits + preview licence registry |
| O16 | Hero / shared element | Not built yet |  |
| O17 | Icon morphing | Not built yet |  |
| O18 | Animated SVG | In the app | Duo icons draw in |
| O19 | Lottie | Not built yet | Approved (original animations); not added yet |
| O20 | Rive | Not built yet | Conditional: licence, security, binary size and performance checks first |
| O21 | Predictive back (Android) | Built (branch) | Android 14 predictive back enabled; device check pending |
| O22 | Drag and drop | Partly | Home layout editing |
| O23 | Swipe reveal | Partly | To-Do swipe to complete |
| O24 | Pull to refresh | In the app | Flutter pull to refresh |
| O25 | Long press | Not built yet |  |
| O26 | Text selection | Partly |  |
| O27 | Animated reordering | Not built yet |  |
| O28 | Animated insertion/removal | Partly |  |
| O29 | Optimistic UI with rollback | Built (branch) | Favorites put back on refusal (web, Flutter); calendar save existing |
| O30 | Adaptive refresh rate | Needs a device | Platform default; 120 Hz needs a device |
| O31 | High contrast | In the app | High contrast setting, now with Pearl outlines |
| O32 | Offline transitions | In the app | LiveStatus offline/retry |
| O33 | Responsive transitions | Partly |  |
| O34 | Mouse and trackpad | In the app | Hover gating, rail tips |
| O35 | Keyboard-aware motion | In the app | Sheets lift with the keyboard |
| O36 | Scroll-linked motion | In the app | PageHeader pins a bar as the title scrolls away |
| O37 | Shared animation progress | Not built yet |  |
| O38 | Low-performance adaptation | Not built yet |  |
| U01 | Merge original ZIPs, prompts, links | Built (branch) | Kits unpacked, preview, memory |
| U02 | Pearl Aurora across actual Flutter pages | Built (branch) | Pearl through the tokens on every web and Flutter page |
| U03 | Six-screen approved interaction | Partly |  |
| U04 | Five bottom tabs and retention | Built (branch) | Five tabs; Flutter keeps tab pages alive |
| U05 | Menu opens full-screen grid | Built (branch) | Full-screen Menu grid |
| U06 | Eight modules, role-aware | Built (branch) | Role-filtered everywhere; server still refuses |
| U07 | Left drawer: Search, Favorites, Recent, Account | Built (branch) | Search, Favorites, Recent, Account |
| U08 | Right contextual panel | Built (branch) | Existing detail panels kept (kit: preserve, no redraw) |
| U09 | Full Settings experience | In the app |  |
| U10 | Motion & gestures | Partly | Predictive back, drawer swipe, sheet drag; more motion items above |
| U11 | All 20 overlay/interaction patterns | Partly | 18 of 20 patterns in the app |
| U12 | FlutterTemplates UI sources | Reference only | Licence first |
| U13 | Smooth native-feeling performance | Partly | Static wash, no blur; device profiling pending |
| U14 | Light/dark, a11y, localization, RTL | Partly | Light/dark, high contrast, reduced motion; RTL not supported yet |
| U15 | Integration-ready code and links | Built (branch) |  |
| U16 | Master and reusable prompts | Built (branch) | Prompts in docs/pearl-aurora |
| U17 | Safe production delivery | In the app | PROD-only pipeline, no DEV |
| U18 | Cross-platform parity | Built (branch) | Same tokens, navigation and placeholders on web and Flutter |
| U19 | Notifications, recent items, favorites | Built (branch) | Favorites and recents per account |
| U20 | Search keyboard and command palette | In the app |  |
| U21 | Settings subpages and membership | Built (branch) | Membership with the pricing preview |
| U22 | Shortcut drawer account/profile | Built (branch) | View account in the drawer |
| U23 | Overlay dismissal / unsaved changes | Partly | Sheets close on Esc, drag, outside tap; unsaved-changes guard not everywhere |
| U24 | Source assets / brand use | Built (branch) | Brand Kit V3.2 (trademark clearance pending) |
| U25 | Device / screenshot acceptance | Partly | CI screenshots; device acceptance pending |
| U26 | Persistent skill discovery | Built (branch) | Memory + untangle-audit skill |
| U27 | Release/production process | In the app | Stops at the release approval gate |
