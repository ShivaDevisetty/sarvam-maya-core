// To-Do's lists ("categories"): the rules for a list's name, and the order lists are shown in. No "@/" imports:
// taskDates.check.ts runs this under plain ts-node.

export const DEFAULT_LIST = "Tasks"; // built in: every task without another list; can't be renamed or deleted
export const MAX_LIST_NAME = 40; // the task editor's limit too

// A list name as typed: control characters out, single-spaced, trimmed, at most 40 whole characters; null when empty.
export function cleanListName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = Array.from(raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim()).slice(0, MAX_LIST_NAME).join("").trim();
  return name || null;
}

// The lists to show: "Tasks" first, then the saved ones in their order, then any name only tasks carry (lists from
// before lists were saved), alphabetically; each once.
export function orderLists(saved: { name: string; position: number }[], fromTasks: string[]): string[] {
  const out = [DEFAULT_LIST];
  for (const l of [...saved].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))) if (!out.includes(l.name)) out.push(l.name);
  for (const n of [...fromTasks].sort((a, b) => a.localeCompare(b))) if (!out.includes(n)) out.push(n);
  return out;
}
