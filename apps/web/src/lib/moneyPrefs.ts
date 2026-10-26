// Pure data and validation for Settings › Money (User.preferences.money)
// No "@/" imports: moneyPreferences.check.ts runs it under plain ts-node.

export type CurrencyRateSetting = {
  mode: "auto" | "fixed";
  rate: number;
  updatedAt?: string;
};

export const HOME_SECTIONS_ALL = [
  { id: "accounts", label: "Accounts" },
  { id: "budgets", label: "Budgets" },
  { id: "goals", label: "Goals" },
  { id: "overdueUpcoming", label: "Upcoming & Overdue" },
  { id: "loans", label: "Loans (Owed & Lent)" },
  { id: "spendingSummary", label: "Spending Summary" },
  { id: "spendingGraph", label: "Spending Line Graph" },
  { id: "pieChart", label: "Category Pie Chart" },
  { id: "heatMap", label: "Spending Heat Map" },
  { id: "transactions", label: "Recent Transactions" },
] as const;

export type HomeSectionId = (typeof HOME_SECTIONS_ALL)[number]["id"];

export type MoneyPrefs = {
  primaryCurrency: string;
  rates: Record<string, CurrencyRateSetting>;
  homeSections: HomeSectionId[];
  homeHidden: HomeSectionId[];
  defaultAccountId: string | null;
  upcomingDays: number;
};

export const DEFAULT_MONEY_PREFS: MoneyPrefs = {
  primaryCurrency: "USD",
  rates: {
    USD: { mode: "auto", rate: 1 },
    INR: { mode: "auto", rate: 84.0 },
    EUR: { mode: "auto", rate: 0.92 },
    GBP: { mode: "auto", rate: 0.79 },
  },
  homeSections: [
    "accounts",
    "budgets",
    "goals",
    "overdueUpcoming",
    "loans",
    "spendingSummary",
    "spendingGraph",
    "pieChart",
    "heatMap",
    "transactions",
  ],
  homeHidden: [],
  defaultAccountId: null,
  upcomingDays: 7,
};

export function toMoneyPrefs(raw: unknown, current: MoneyPrefs = DEFAULT_MONEY_PREFS): MoneyPrefs {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return current;
  const obj = raw as Record<string, unknown>;

  const primaryCurrency =
    typeof obj.primaryCurrency === "string" && obj.primaryCurrency.trim().length >= 3
      ? obj.primaryCurrency.trim().toUpperCase()
      : current.primaryCurrency;

  const rates: Record<string, CurrencyRateSetting> = { ...current.rates };
  if (obj.rates && typeof obj.rates === "object" && !Array.isArray(obj.rates)) {
    for (const [code, entry] of Object.entries(obj.rates as Record<string, unknown>)) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const e = entry as Record<string, unknown>;
      const upper = code.toUpperCase();
      const mode = e.mode === "fixed" ? "fixed" : "auto";
      const rate =
        typeof e.rate === "number" && e.rate > 0 && Number.isFinite(e.rate)
          ? e.rate
          : rates[upper]?.rate ?? 1;
      const updatedAt = typeof e.updatedAt === "string" ? e.updatedAt : rates[upper]?.updatedAt;
      rates[upper] = { mode, rate, ...(updatedAt ? { updatedAt } : {}) };
    }
  }

  const validSectionIds = new Set(HOME_SECTIONS_ALL.map((s) => s.id));
  let homeSections: HomeSectionId[] = current.homeSections;
  if (Array.isArray(obj.homeSections)) {
    const cleaned = obj.homeSections.filter((s): s is HomeSectionId => typeof s === "string" && validSectionIds.has(s as HomeSectionId));
    if (cleaned.length > 0) {
      homeSections = Array.from(new Set(cleaned));
    }
  }

  let homeHidden: HomeSectionId[] = current.homeHidden;
  if (Array.isArray(obj.homeHidden)) {
    homeHidden = Array.from(
      new Set(
        obj.homeHidden.filter((s): s is HomeSectionId => typeof s === "string" && validSectionIds.has(s as HomeSectionId))
      )
    );
  }

  const defaultAccountId =
    typeof obj.defaultAccountId === "string"
      ? obj.defaultAccountId
      : obj.defaultAccountId === null
      ? null
      : current.defaultAccountId;

  const upcomingDays =
    typeof obj.upcomingDays === "number" && obj.upcomingDays >= 1 && obj.upcomingDays <= 90
      ? Math.round(obj.upcomingDays)
      : current.upcomingDays;

  return {
    primaryCurrency,
    rates,
    homeSections,
    homeHidden,
    defaultAccountId,
    upcomingDays,
  };
}
