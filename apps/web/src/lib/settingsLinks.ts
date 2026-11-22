// Old Settings links that still exist in bookmarks and history, each opening what replaced it: Budget tools
// (?section=budget-tools&page=<screen>, until 2026-11-18), the old embedded budget app's Settings, Activity Log and Backup sections (ADR 0019) and
// More (until 2026-11-20, now Modules › Cashflow), and Preferences (now Region & formats). No `@/` imports:
// moreActions.check.ts runs this under plain ts-node.
export type MovedSection = { section: string; module?: string };

const CASHFLOW: MovedSection = { section: "modules", module: "cashflow" };
const GONE = new Set(["cashew-settings", "activity", "more"]);
const BUDGET_TOOLS = new Map<string, string>([["about", "about"], ["notifications", "notifications"]]);

// The section (and module page) to open instead, or null when the link isn't an old one.
export function replacedSection(section: string | null, page: string | null): MovedSection | null {
  if (section && GONE.has(section)) return CASHFLOW;
  if (section === "backup") return { section: "data" };
  if (section === "preferences") return { section: "region" };
  if (section === "budget-tools") {
    const moved = BUDGET_TOOLS.get(page ?? "");
    return moved ? { section: moved } : CASHFLOW;
  }
  return null;
}
