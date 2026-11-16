// Home's widgets (ADR 0018): which cards an account shows, in what order and at what size, kept in
// User.preferences.home. A member's Home offers only the widgets marked `member` (Spending, Fitness and Journey, whose
// routes admit members); the rest read admin-only routes. Cards flow in order through the grid (3 columns on wide laptops, 2 on smaller ones, 1 on
// phones), so a layout is an ordered list, never coordinates. No "@/" imports: homeLayout.check.ts runs this under
// plain ts-node.

export const HOME_WIDGETS = [
  { id: "networth", title: "Net worth cards", module: "Wealth" },
  { member: true, id: "txdays", title: "Transaction days", module: "Spending" },
  { member: true, id: "spent", title: "Spent & income", module: "Spending" },
  { id: "tasks", title: "Tasks due", module: "To-Do" },
  { id: "circle", title: "Your circle", module: "Contacts" },
  { id: "birthdays", title: "Birthdays & anniversaries", module: "Contacts" },
  { member: true, id: "chart", title: "Monthly spending", module: "Spending" },
  { id: "upcoming", title: "Upcoming bills", module: "Cashflow" },
  { member: true, id: "recent", title: "Recent transactions", module: "Spending" },
  { member: true, id: "budget", title: "Budgets", module: "Cashflow" },
  { id: "week", title: "This week", module: "To-Do, Budget" },
  { id: "keepintouch", title: "Keep in touch", module: "Contacts" },
  { id: "notes", title: "Pinned notes", module: "Notes" },
  { id: "today", title: "Today", module: "Calendar" },
  { member: true, id: "fitness", title: "Fitness", module: "Fitness" },
  { member: true, id: "journey", title: "Journey milestones", module: "My Journey" },
  { id: "travel", title: "Upcoming travel", module: "Travel" },
] as const;
export type WidgetId = (typeof HOME_WIDGETS)[number]["id"];

// w: 1, 2 or 3 columns (3 = the full width); h: 1 or 2 rows.
export type HomeWidget = { id: WidgetId; w: 1 | 2 | 3; h: 1 | 2; visible: boolean };
export const SIZES = [
  { w: 1, h: 1, label: "1×1" }, { w: 2, h: 1, label: "2×1" }, { w: 1, h: 2, label: "1×2" }, { w: 2, h: 2, label: "2×2" }, { w: 3, h: 1, label: "Full width" },
] as const;
export const sizeLabel = (w: number, h: number) => SIZES.find((s) => s.w === w && s.h === h)?.label ?? `${w}×${h}`;

// The layout an account starts with: the old Home's cards plus the new ones, the rest ready in "Add widget".
const SHOWN: [WidgetId, 1 | 2 | 3, 1 | 2][] = [
  ["networth", 1, 2], ["txdays", 1, 2], ["spent", 1, 1], ["tasks", 1, 1], ["circle", 2, 1], ["birthdays", 1, 1],
  ["chart", 2, 1], ["upcoming", 1, 2], ["recent", 2, 1],
];
const HIDDEN_SIZE: Partial<Record<WidgetId, [1 | 2 | 3, 1 | 2]>> = { keepintouch: [2, 1], week: [1, 1] };
export const DEFAULT_HOME: HomeWidget[] = [
  ...SHOWN.map(([id, w, h]) => ({ id, w, h, visible: true })),
  ...HOME_WIDGETS.filter((x) => !SHOWN.some(([id]) => id === x.id)).map(({ id }) => ({ id, w: HIDDEN_SIZE[id]?.[0] ?? 1, h: HIDDEN_SIZE[id]?.[1] ?? 1, visible: false })),
];

const KNOWN = new Set<string>(HOME_WIDGETS.map((x) => x.id));
const MEMBER_WIDGETS = new Set<string>(HOME_WIDGETS.filter((x) => "member" in x && x.member).map((x) => x.id));
const MEMBER_SHOWN: [WidgetId, 1 | 2 | 3, 1 | 2][] = [["txdays", 1, 2], ["spent", 1, 1], ["budget", 1, 1], ["chart", 2, 1], ["recent", 2, 1]];

// Which widgets a role may have, and the layout it starts with.
export const widgetAllowed = (role: string, id: string) => role !== "MEMBER" || MEMBER_WIDGETS.has(id);
export function defaultHome(role: string): HomeWidget[] {
  if (role !== "MEMBER") return DEFAULT_HOME;
  return [
    ...MEMBER_SHOWN.map(([id, w, h]) => ({ id, w, h, visible: true })),
    ...DEFAULT_HOME.filter((x) => MEMBER_WIDGETS.has(x.id) && !MEMBER_SHOWN.some(([id]) => id === x.id)).map((x) => ({ ...x, visible: false })),
  ];
}

// A saved layout, cleaned: unknown, repeated, malformed or (for a member) admin-only entries dropped, sizes kept to the
// presets, and any widget the list doesn't mention (one added in a later release) appended hidden. null when there's
// nothing usable.
export function toHomeLayout(raw: unknown, role: string): HomeWidget[] | null {
  const list = Array.isArray(raw) ? raw : raw && typeof raw === "object" && Array.isArray((raw as { widgets?: unknown }).widgets) ? (raw as { widgets: unknown[] }).widgets : null;
  if (!list) return null;
  const out: HomeWidget[] = [];
  for (const item of list.slice(0, 60)) {
    if (!item || typeof item !== "object") continue;
    const { id, w, h, visible } = item as Record<string, unknown>;
    if (typeof id !== "string" || !KNOWN.has(id) || !widgetAllowed(role, id) || out.some((x) => x.id === id)) continue;
    const size = SIZES.find((s) => s.w === w && s.h === h) ?? SIZES[0];
    out.push({ id: id as WidgetId, w: size.w, h: size.h, visible: visible !== false });
  }
  if (!out.length) return null;
  for (const x of defaultHome(role)) if (!out.some((y) => y.id === x.id)) out.push({ ...x, visible: false });
  return out;
}

// Edits, each returning a new list.
export function moveWidget(layout: HomeWidget[], id: WidgetId, step: -1 | 1): HomeWidget[] {
  // Up and down among the shown cards; hidden ones keep their place in between.
  const shown = layout.filter((x) => x.visible);
  const at = shown.findIndex((x) => x.id === id);
  const other = shown[at + step];
  if (at < 0 || !other) return layout;
  const next = [...layout];
  const i = next.findIndex((x) => x.id === id), j = next.findIndex((x) => x.id === other.id);
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
// Drop `id` just before (or after) `target`; the same list back when it's already there.
export function placeNear(layout: HomeWidget[], id: WidgetId, target: WidgetId, after = false): HomeWidget[] {
  if (id === target) return layout;
  const moving = layout.find((x) => x.id === id);
  if (!moving) return layout;
  const rest = layout.filter((x) => x.id !== id);
  const at = rest.findIndex((x) => x.id === target);
  if (at < 0) return layout;
  const next = [...rest.slice(0, at + (after ? 1 : 0)), moving, ...rest.slice(at + (after ? 1 : 0))];
  return next.every((x, i) => x.id === layout[i].id) ? layout : next;
}
export const resizeWidget = (layout: HomeWidget[], id: WidgetId, w: 1 | 2 | 3, h: 1 | 2): HomeWidget[] =>
  SIZES.some((s) => s.w === w && s.h === h) ? layout.map((x) => (x.id === id ? { ...x, w, h } : x)) : layout;
export const showWidget = (layout: HomeWidget[], id: WidgetId, visible: boolean): HomeWidget[] => {
  // A card added back goes to the end of the shown ones.
  const target = layout.find((x) => x.id === id);
  if (!target) return layout;
  const rest = layout.filter((x) => x.id !== id);
  return visible ? [...rest.filter((x) => x.visible), { ...target, visible: true }, ...rest.filter((x) => !x.visible)] : layout.map((x) => (x.id === id ? { ...x, visible: false } : x));
};
