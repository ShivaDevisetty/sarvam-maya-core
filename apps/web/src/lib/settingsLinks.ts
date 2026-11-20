// Old Settings links that still exist in bookmarks and history: Budget tools (?section=budget-tools&page=<screen>, until
// 2026-11-18) and Cashew's own Settings, Activity Log and Backup sections (until 2026-11-19). Each opens what replaced
// it: Notifications and About became the app's own sections, everything else is in More. No `@/` imports:
// moreActions.check.ts runs this under plain ts-node.
const GONE = new Set(["cashew-settings", "activity", "backup"]);
const BUDGET_TOOLS = new Map<string, string>([["about", "about"], ["notifications", "notifications"]]);

// The section to open instead, or null when the link isn't an old one.
export function replacedSection(section: string | null, page: string | null): string | null {
  if (section && GONE.has(section)) return "more";
  if (section === "budget-tools") return BUDGET_TOOLS.get(page ?? "") ?? "more";
  return null;
}
