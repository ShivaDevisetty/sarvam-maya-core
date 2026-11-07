// The sidebar's groups as each account arranges them (Settings > Preferences > Sidebar), saved in
// User.preferences.sidebar. A layout is a list of sections, each a heading (empty for the top one) and module ids
// from NAV. Anything unknown is dropped, a module listed twice keeps its first place, and a module missing from a
// saved layout (added to the app later) goes right after its neighbour in the app's own group, wherever the account
// put that one (or, first in its group, joins the last section), so the sidebar always shows every module once.
// Relative imports only, so `npm run check:sidebar` can run it.
import { NAV, type NavNode } from "./nav-config";

export type NavLayout = { sections: { label: string; items: string[] }[] };

type NavLink = Extract<NavNode, { route: string }>;
const LINKS = NAV.filter((node): node is NavLink => !node.heading);
const LINK_IDS = new Set(LINKS.map((link) => link.id));
export const MAX_SECTIONS = 12;
export const MAX_LABEL = 30;

// The app's own arrangement (nav-config.ts).
export const DEFAULT_LAYOUT: NavLayout = (() => {
  const sections: NavLayout["sections"] = [{ label: "", items: [] }];
  for (const node of NAV) {
    if (node.heading) sections.push({ label: node.label, items: [] });
    else sections[sections.length - 1].items.push(node.id);
  }
  return { sections };
})();

// A saved or submitted value as a complete layout, or null when it isn't a layout at all.
export function toNavLayout(value: unknown): NavLayout | null {
  const raw = value && typeof value === "object" ? (value as { sections?: unknown }).sections : undefined;
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const seen = new Set<string>();
  const sections = raw.slice(0, MAX_SECTIONS).map((section, index) => {
    const s = section && typeof section === "object" ? (section as { label?: unknown; items?: unknown }) : {};
    const label = index === 0 ? "" : typeof s.label === "string" ? s.label.replace(/\s+/g, " ").trim().slice(0, MAX_LABEL) : "";
    const items: string[] = [];
    for (const id of Array.isArray(s.items) ? s.items : []) {
      if (typeof id === "string" && LINK_IDS.has(id) && !seen.has(id)) { seen.add(id); items.push(id); }
    }
    return { label, items };
  });
  for (const id of LINKS.map((link) => link.id).filter((id) => !seen.has(id))) {
    const group = DEFAULT_LAYOUT.sections.find((s) => s.items.includes(id))!.items;
    const before = group[group.indexOf(id) - 1];
    const home = before ? sections.find((s) => s.items.includes(before)) : undefined;
    if (home) home.items.splice(home.items.indexOf(before) + 1, 0, id);
    else sections[sections.length - 1].items.push(id);
  }
  return { sections };
}

// The sidebar list for a layout: each labelled section's heading, then its modules. Empty sections show nothing.
export function navFromLayout(layout: NavLayout | null): NavNode[] {
  const nodes: NavNode[] = [];
  (layout ?? DEFAULT_LAYOUT).sections.forEach((section, index) => {
    if (!section.items.length) return;
    if (section.label) nodes.push({ id: `h-${index}`, label: section.label, heading: true });
    for (const id of section.items) nodes.push(LINKS.find((link) => link.id === id)!);
  });
  return nodes;
}

export const navLabel = (id: string) => LINKS.find((link) => link.id === id)?.label ?? id;
