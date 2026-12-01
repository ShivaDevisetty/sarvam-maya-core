import { cleanMerchantName } from "./brandLogos";
import { merchantKey } from "./categoryRules";

// What the statement import remembers for an account, on every device (users.preferences.cashflowImport, so no table):
//   rules      a merchant's category, chosen by hand in an import. The newest wins; 200 at most, the oldest go first.
//   templates  how one bank's file is read, found again by its header row: columns, money-out sign, date order, and the
//              account it goes to. 20 at most. Header names only, never a row of the statement.
// Relative imports only (check:importprefs).
export type MerchantRule = { merchant: string; categoryId: string };
export type ImportTemplate = {
  headers: string[];
  map: { date: string; description: string; amount: string; credit: string; category: string };
  dateOrder: "DMY" | "MDY"; moneyOut: "negative" | "positive"; accountId: string;
};
export type ImportPreferences = { rules: MerchantRule[]; templates: ImportTemplate[] };
export const MAX_RULES = 200, MAX_TEMPLATES = 20;

// One merchant however the bank writes it, and however it's typed: "UPI/ZOMATO/88213" and "Zomato" are both "zomato".
export const ruleKey = (text: string) => merchantKey(cleanMerchantName(text) || text);

const object = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max;

export function isRule(value: unknown): value is MerchantRule {
  const { merchant, categoryId } = object(value);
  return text(merchant, 80) && !!merchant && merchant === merchantKey(merchant) && text(categoryId, 64) && !!categoryId;
}

export function isTemplate(value: unknown): value is ImportTemplate {
  const { headers, map, dateOrder, moneyOut, accountId } = object(value);
  const columns = object(map);
  if (!Array.isArray(headers) || !headers.length || headers.length > 60 || !headers.every((h) => text(h, 120))) return false;
  const named = (key: string, needed: boolean) => text(columns[key], 120) && (columns[key] ? headers.includes(columns[key]) : !needed);
  return named("date", true) && named("description", true) && named("amount", true) && named("credit", false) && named("category", false)
    && (dateOrder === "DMY" || dateOrder === "MDY") && (moneyOut === "negative" || moneyOut === "positive") && text(accountId, 64) && !!accountId;
}

export const signature = (headers: string[]) => headers.map((h) => h.trim().toLowerCase()).join("\u001f");
export const templateFor = (templates: ImportTemplate[], headers: string[]) => templates.find((t) => signature(t.headers) === signature(headers)) ?? null;

export function readImport(preferences: unknown): ImportPreferences {
  const saved = object(object(preferences).cashflowImport);
  return {
    rules: (Array.isArray(saved.rules) ? saved.rules.filter(isRule) : []).slice(0, MAX_RULES),
    templates: (Array.isArray(saved.templates) ? saved.templates.filter(isTemplate) : []).slice(0, MAX_TEMPLATES),
  };
}

// Newest first, one per merchant and one per header row; everything else in the preferences stays as it is.
export function withImport(preferences: unknown, add: { rules?: MerchantRule[]; template?: ImportTemplate }): Record<string, unknown> {
  const { rules, templates } = readImport(preferences);
  const fresh = new Map((add.rules ?? []).map((rule) => [rule.merchant, rule]));
  return {
    ...object(preferences),
    cashflowImport: {
      rules: [...fresh.values(), ...rules.filter((rule) => !fresh.has(rule.merchant))].slice(0, MAX_RULES),
      templates: (add.template ? [add.template, ...templates.filter((t) => signature(t.headers) !== signature(add.template!.headers))] : templates).slice(0, MAX_TEMPLATES),
    },
  };
}

export function withoutImport(preferences: unknown, remove: { merchant?: string | null; template?: string | null }): Record<string, unknown> {
  const { rules, templates } = readImport(preferences);
  return { ...object(preferences), cashflowImport: { rules: rules.filter((r) => r.merchant !== remove.merchant), templates: templates.filter((t) => signature(t.headers) !== remove.template) } };
}
