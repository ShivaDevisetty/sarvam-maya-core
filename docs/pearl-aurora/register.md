# Pearl Aurora: coverage register (118 decisions)

Status on the feature branch, 118 entries (ADR 0029). The owner approved all 118: 113 Implement, P01 and P05 with
a placeholder part, P03 and P04 as UI placeholders, M14 with modification. This register says what exists now, so the
remaining work stays visible; nothing here is deferred by decision except where it says "Placeholder (decision)" or
the owner's conditions apply (O20 Rive).

- Built (branch): 70
- In the app: 32
- Reference only: 8
- Needs a device: 5
- Placeholder (decision): 2
- Partly: 1

| ID | Capability | Status | Evidence or what's left |
|---|---|---|---|
| P01 | Sign-in | Built (branch) | Pearl sign-in; Google/Apple buttons disabled and labelled; email/password unchanged |
| P02 | Dashboard | Built (branch) | Home checked against the seven dashboard fixes (docs/pearl-aurora/ux-laws.md): inner corners nest (rounded-inner); no gradient, emoji, useless badge, nested card or loop |
| P03 | Pricing | Placeholder (decision) | Membership: monthly/yearly example prices; no billing |
| P04 | Paywall | Placeholder (decision) | Simulated upgrade: Plan, Review, Done; no card field, nothing charged |
| P05 | Landing page | Built (branch) | Public landing page at /; 'Request an invite' disabled; no sign-up endpoint |
| P06 | Micro-interactions (7) | Built (branch) | All seven: numbers roll (CountUp), icons react (star, Menu morph), show where it went (flight to Cashflow), hold to peek (Menu tiles, web and phone), cards that open (View Transitions; Flutter grows from the tile), taps you can feel (save, switches, refresh), a party for a goal reached (Lottie) |
| P07 | UX laws (17) | Built (branch) | Home and Settings checked against the 7 laws and 10 rules (ux-laws.md); 44px targets fixed; the ten rules kept in DESIGN.md §5 |
| P08 | Validation (squint, 5-second, delete tests; visual regression) | Partly | Squint and delete tests done on CI screenshots (validation.md; Cashflow's button and Home's subtitle fixed); visual regression in CI. The five-second test needs three people who haven't seen the app |
| P09 | Design tools (11) | Built (branch) | All 11 tools evaluated with licences (preview register); none added as a dependency |
| P10 | References first | Built (branch) | References registry and licences in the preview |
| P11 | Design extraction | In the app | sarvix-reference-design skill; its fixtures now read Pearl tokens |
| P12 | Design memory and tokens | Built (branch) | One token source per platform, tied by check:palettes and check:motion; untangle-audit skill |
| P13 | Graphics in code | Built (branch) | Original goal-reached animation drawn in code (scripts/make-goal-lottie.py); existing code-drawn charts and Journey map |
| NAV | Navigation model | Built (branch) | lib/destinations.ts; tabs, Menu grid, drawer, palette from one list; check:destinations |
| M01 | Exaggeration | In the app | Vault PIN shake |
| M02 | Origin awareness | Built (branch) | Popovers grow from their trigger (top bar menus, Buddy fixed to bottom right); sheets from the bottom |
| M03 | Staggering | In the app | Cards rise 45 ms apart on page load |
| M04 | Squash & stretch | Built (branch) | Press scale 0.97 on web (.sx-press) and Flutter (PressScale); star squash within 4% |
| M05 | Rubber banding | Built (branch) | Sheets give 8% when pulled up and spring back; native overscroll kept |
| M06 | Doherty threshold | Built (branch) | Pending labels on saves (Saving…), the save button's state; Doherty rule in DESIGN.md |
| M07 | Anticipation | Built (branch) | The celebration badge winds up 6% before the animation (rare moment only) |
| M08 | Fitts’s law | Built (branch) | 44 px targets on all new controls |
| M09 | Slow in, slow out | Built (branch) | EASE_OUT and Motion.ease tokens |
| M10 | Hick’s law | Built (branch) | Five Cashflow areas; grouped drawer |
| M11 | Follow-through | Built (branch) | The celebration's words follow the animation by 60 ms |
| M12 | Arcs | Built (branch) | A confirmed Quick Add save flies to Cashflow on a curved path (not in forms) |
| M13 | Von Restorff effect | Built (branch) | One emphasis per screen checked by the squint test; the accent tile on Home |
| M14 | Timing | Built (branch) | DUR tokens on web and Flutter, check:motion; device benchmark pending |
| M15 | Interruptible motion | Built (branch) | Sheets, drawers and the Menu grid turn round from where they are (framer-motion, the overlay states); critically damped SPRING everywhere |
| M16 | Secondary action | Built (branch) | A ring spreads from the star as it's confirmed; a haptic on a confirmed save |
| M17 | Solid drawing | Built (branch) | One shadow system (Pearl two-layer depth) |
| M18 | Frequency of use | Built (branch) | No stagger on Menu or area switches; tabs switch instantly |
| M19 | Peak–end rule | Built (branch) | A goal reached celebrates once, only when seen short of it before (check:motionstate) |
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
| I11 | Context menu | Built (branch) | Right-click, the Menu key or a long press on a Menu tile opens its actions (web); long press (phone) |
| I12 | Action sheet | Built (branch) | The peek is an action sheet on both platforms |
| I13 | Skeleton loader | In the app |  |
| I14 | Empty state | In the app |  |
| I15 | Error state | In the app |  |
| I16 | Progress indicator | In the app |  |
| I17 | Stepper / wizard | Built (branch) | Simulated upgrade steps; existing quick-add steps |
| I18 | Search command palette | In the app | Command palette, now reading the destination list |
| I19 | Expandable panel | In the app | ExpandableCard |
| I20 | Notification center | In the app |  |
| O01 | Interactive motion playground | Reference only | Kept in the Pearl preview artifact: the kit asks for an isolated showcase, and a prototype with only a production site would ship a playground to every account |
| O02 | Flutter animation examples | Reference only | Reference for developers, not a feature: the app's own Flutter code (motion_state.dart, celebration.dart, GrowFrom) now carries the patterns, and docs/pearl-aurora/README.md has the prompts |
| O03 | Next.js/React interaction examples | Reference only | Reference for developers, not a feature: lib/motion.ts, lib/motionState.ts, Sheet.tsx and MenuGrid.tsx are the working examples |
| O04 | Spring physics and velocity | Built (branch) | Sheet flicks keep the finger's velocity; SPRING tokens wired to every spring |
| O05 | Animation state machine | Built (branch) | Explicit opening/open/closing states for sheets (lib/motionState.ts, motion_state.dart) |
| O06 | Component showcase | Reference only | Same reason as O01: no showcase page on a production-only site; the preview artifact holds it |
| O07 | Visual design token schema | Built (branch) | NEUTRALS, ACCENTS, DUR exported and checked |
| O08 | Token synchronization | Built (branch) | check:palettes and check:motion compare web and Flutter |
| O09 | Visual regression | Built (branch) | e2e/visual.spec.ts: five date-independent screens at two widths, 1% tolerance, baselines from CI's Chromium |
| O10 | Performance profiling | Needs a device | Flutter DevTools on a phone |
| O11 | Accessibility automation | In the app | axe on every page in CI |
| O12 | Memory and lifecycle detection | Needs a device | Repeated open/close memory plateau on a phone |
| O13 | FlutterTemplates visual gallery | Reference only | FlutterTemplates' per-template licences aren't confirmed (some are paid); the owner allowed licensed use only, so nothing was copied |
| O14 | Architecture and flow diagrams | Reference only | Architecture and flow diagrams live in the preview and ADR 0029; they document the app rather than being part of it |
| O15 | Dependency and licence inventory | Built (branch) | Credits + preview licence registry |
| O16 | Hero / shared element | Built (branch) | Web: a Menu tile grows into its page (View Transitions). Flutter: a module grows from its tile and leaves with the standard fade, since Back returns to the tab (approved adaptation, 5 Dec 2026) |
| O17 | Icon morphing | Built (branch) | The Menu mark morphs into a close mark (web SVG, Flutter AnimatedSwitcher); still under reduced motion |
| O18 | Animated SVG | In the app | The Files controls (bin lid, download arrow) and the module tiles; the icons' draw-in retired with Two-colour (ADR 0030) |
| O19 | Lottie | Built (branch) | lottie-web 5.13.0 (light, no eval) and lottie 3.8.2: one original animation, recoloured to the accent |
| O20 | Rive | Reference only | Assessed, not adopted (rive-assessment.md): needs a native SDK (rive_native) and a hosted editor; Lottie and code cover every use. Adoption needs the owner's approval of the native SDK |
| O21 | Predictive back (Android) | Built (branch) | Android 14 predictive back enabled; device check pending |
| O22 | Drag and drop | Built (branch) | Home layout and Favorites reorder by drag (web and phone) |
| O23 | Swipe reveal | Built (branch) | To-Do swipe to complete; swipe a favorite away (phone) |
| O24 | Pull to refresh | In the app | Flutter pull to refresh |
| O25 | Long press | Built (branch) | Long press peeks; a tap still opens; the same actions are on the page |
| O26 | Text selection | In the app | Native selection kept: user-select is off only on the press-and-hold tiles |
| O27 | Animated reordering | Built (branch) | Favorites: only the order is sent and merged on the server; arrows for keyboard and one pointer |
| O28 | Animated insertion/removal | Built (branch) | Home cards and favorites glide into place; removals report failure |
| O29 | Optimistic UI with rollback | Built (branch) | Favorites put back on refusal (web, Flutter); calendar save existing |
| O30 | Adaptive refresh rate | Needs a device | Platform default; 120 Hz needs a device |
| O31 | High contrast | In the app | High contrast setting, now with Pearl outlines |
| O32 | Offline transitions | In the app | LiveStatus offline/retry |
| O33 | Responsive transitions | Built (branch) | Home cards glide when the grid changes columns; sheets switch between phone and centred card |
| O34 | Mouse and trackpad | In the app | Hover gating, rail tips |
| O35 | Keyboard-aware motion | In the app | Sheets lift with the keyboard |
| O36 | Scroll-linked motion | In the app | PageHeader pins a bar as the title scrolls away |
| O37 | Shared animation progress | Built (branch) | One value drives the sheet and its backdrop (web); one controller drives the clip and fade (Flutter) |
| O38 | Low-performance adaptation | Built (branch) | Frame times measured; a slow device drops decoration only (lib/perfMode.ts, PerfMonitor) |
| U01 | Merge original ZIPs, prompts, links | Built (branch) | Kits unpacked, preview, memory |
| U02 | Pearl Aurora across actual Flutter pages | Built (branch) | Pearl through the tokens on every web and Flutter page |
| U03 | Six-screen approved interaction | Built (branch) | The six approved screens (Home, Notes, Cashflow, Vault, Menu grid, drawer) on web and phone |
| U04 | Five bottom tabs and retention | Built (branch) | Five tabs; Flutter keeps tab pages alive |
| U05 | Menu opens full-screen grid | Built (branch) | Full-screen Menu grid |
| U06 | Eight modules, role-aware | Built (branch) | Role-filtered everywhere; server still refuses |
| U07 | Left drawer: Search, Favorites, Recent, Account | Built (branch) | Search, Favorites, Recent, Account |
| U08 | Right contextual panel | Built (branch) | Existing detail panels kept (kit: preserve, no redraw) |
| U09 | Full Settings experience | In the app |  |
| U10 | Motion & gestures | Built (branch) | Predictive back, edge swipes, sheet drag, long press, drag to reorder, swipe away, motion items above |
| U11 | All 20 overlay/interaction patterns | Built (branch) | All 20 overlay and interaction patterns, with the context menu and action sheet added |
| U12 | FlutterTemplates UI sources | Reference only | Same as O13: reference only until each template's licence is confirmed |
| U13 | Smooth native-feeling performance | Needs a device | Static wash, no blur, slow-device adaptation, CI vitals; profiling on phones still needed (T23, R07, R08) |
| U14 | Light/dark, a11y, localization, RTL | Built (branch) | Light/dark, high contrast, reduced motion, 200% text; right to left on the web (Region & Formats, check:rtl). The phone follows its own language direction |
| U15 | Integration-ready code and links | Built (branch) |  |
| U16 | Master and reusable prompts | Built (branch) | Prompts in docs/pearl-aurora |
| U17 | Safe production delivery | In the app | PROD-only pipeline, no DEV |
| U18 | Cross-platform parity | Built (branch) | Same tokens, navigation and placeholders on web and Flutter |
| U19 | Notifications, recent items, favorites | Built (branch) | Favorites and recents per account |
| U20 | Search keyboard and command palette | In the app |  |
| U21 | Settings subpages and membership | Built (branch) | Membership with the pricing preview |
| U22 | Shortcut drawer account/profile | Built (branch) | View account in the drawer |
| U23 | Overlay dismissal / unsaved changes | Built (branch) | Form sheets ask before discarding changes and warn before leaving the page; Quick Expense asks on Back |
| U24 | Source assets / brand use | Built (branch) | Brand Kit V3.2 (trademark clearance pending) |
| U25 | Device / screenshot acceptance | Needs a device | CI screenshots and visual baselines; device acceptance (R04, R05) by hand |
| U26 | Persistent skill discovery | Built (branch) | Memory + untangle-audit skill |
| U27 | Release/production process | In the app | Stops at the release approval gate |
