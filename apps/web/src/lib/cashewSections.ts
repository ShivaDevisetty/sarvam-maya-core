// Settings › More, Settings, Activity Log and Backup: Cashew's own screens, one Settings section each since 2026-11-18
// (before that, the pills of one "Budget tools" section; About became the app's own screen the same day). What each
// section asks Cashew to show: a page number from its navigationFramework.dart at commit 9cfbe50 (3 More, 8 Backup),
// or a screen our patch opens on `{"cashewOpen": ...}`. No `@/` imports: cashewSettings.check.ts runs this under ts-node.

export const CASHEW_SECTIONS = ["more", "cashew-settings", "activity", "backup"] as const;
export type CashewSection = (typeof CASHEW_SECTIONS)[number];
export type CashewTarget = number | "settings" | "activity";

export const isCashewSection = (id: string): id is CashewSection => (CASHEW_SECTIONS as readonly string[]).includes(id);

const TARGETS: Record<CashewSection, CashewTarget> = { more: 3, "cashew-settings": "settings", activity: "activity", backup: 8 };
export const cashewTarget = (section: CashewSection): CashewTarget => TARGETS[section];

// An old Budget tools link (?section=budget-tools&page=<screen>) opens the section that screen became: its Notifications
// and About pills became the app's own Settings › Notifications and About; anything else, or no page, opens More.
const OLD_PAGES = new Map<string, string>([
  ["about", "about"], ["more", "more"], ["settings", "cashew-settings"], ["activity", "activity"], ["backup", "backup"], ["notifications", "notifications"],
]);
export const sectionForOldBudgetTools = (page: string | null): string => OLD_PAGES.get(page ?? "") ?? "more";
