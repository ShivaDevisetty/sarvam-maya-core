// Smart Merchant Auto-Categorization Rule Engine
// Evaluates descriptions/merchants against predefined and custom user rules to auto-assign categories.

import { cleanMerchantName } from "./brandLogos";

export interface CategoryRule {
  id: string;
  pattern: string; // case-insensitive regex or pipe-separated keywords
  targetCategory: string; // Name of category to match (e.g. "Transport", "Groceries")
  isRegex?: boolean;
}

export const DEFAULT_CATEGORY_RULES: CategoryRule[] = [
  {
    id: "rule-transport",
    pattern: "uber|lyft|ola|grab|transit|subway|metro|train|amtrak|flight|airline|delta|united|indigo|gas|fuel|shell|chevron|bp",
    targetCategory: "Transport",
  },
  {
    id: "rule-groceries",
    pattern: "whole foods|trader joe|costco|kroger|safeway|aldi|supermarket|grocery|groceries|instacart|blinkit|zepto|bigbasket|walmart|target",
    targetCategory: "Groceries",
  },
  {
    id: "rule-dining",
    pattern: "starbucks|chipotle|mcdonald|burger king|subway|domino|pizza|doordash|uber eats|swiggy|zomato|cafe|coffee|restaurant|diner|bistro|bakery",
    targetCategory: "Dining",
  },
  {
    id: "rule-cloud-software",
    pattern: "aws|amazon web services|google cloud|gcp|azure|vercel|github|digitalocean|cloudflare|openai|anthropic|supabase|heroku|aws|datadog|figma",
    targetCategory: "Software",
  },
  {
    id: "rule-entertainment",
    pattern: "netflix|spotify|apple\\.com|hulu|disney|youtube|amazon prime|hbo|max|audible|playstation|steam|nintendo|cinema|movie|theatre",
    targetCategory: "Entertainment",
  },
  {
    id: "rule-utilities",
    pattern: "electric|water|energy|power|internet|broadband|comcast|verizon|at&t|t-mobile|jio|airtel|utility|gas bill",
    targetCategory: "Utilities",
  },
  {
    id: "rule-health",
    pattern: "gym|fitness|equinox|planet fitness|gnc|pharmacy|cvs|walgreens|doctor|hospital|clinic|dental|optometry",
    targetCategory: "Health",
  },
  {
    id: "rule-salary-income",
    pattern: "payroll|salary|direct dep|wages|employer|bonus|dividend",
    targetCategory: "Income",
  },
];

// The signed-in account's own rules, by merchant (lib/importPreferences.ts): loaded once a page needs them
// (loadAccountRules in expensesClient), and used before the built-in ones.
let accountRules = new Map<string, string>();
export const setAccountRules = (rules: { merchant: string; categoryId: string }[]) => { accountRules = new Map(rules.map((rule) => [rule.merchant, rule.categoryId])); };
export const accountRuleFor = (text: string) => accountRules.get(ruleKey(text));

// One merchant however the bank writes it, and however it's typed: "UPI/ZOMATO/88213", "UPI-ZOMATO-ZOMATO@BANK-1-FOOD" and
// "Zomato" are all "zomato". In a line that starts with its payment rail the merchant is the first part that isn't the
// bank's own word for the channel or a reference. A part that might be either ("CULT360", "TXN123") gives no key at all:
// no rule is better than one that files other merchants, and a later part (the payer's bank, a remark) never stands in.
const RAIL = /^\s*(UPI|IMPS|NEFT|RTGS|ACH|POS|BIL|INB)\s*[-/:]/i;
const CHANNEL = /^(cr|dr|d|c|p2a|p2m|onl|inb|mb|nb|tpt|mmt|bpay|bbps|upi|imps|neft|rtgs|ach|pos|bil|ref|refund|payment|txn|self)$/i;
const isName = (word: string) => /^[^\d*]*\p{L}{3}[^\d*]*$/u.test(word) && !/^x+$/i.test(word);
export function ruleKey(text: string): string {
  if (!RAIL.test(text)) return merchantKey(cleanMerchantName(text) || text);
  for (const part of text.split(/[-/:]/).slice(1).map((piece) => piece.split("@")[0].trim())) {
    if (!part || CHANNEL.test(part)) continue;
    if (part.split(/\s+/).some(isName)) return merchantKey(cleanMerchantName(part) || part);
    const digits = (part.match(/\d/g) ?? []).length, letters = (part.match(/\p{L}/gu) ?? []).length;
    const reference = letters < 3 ? digits > 0 || letters === 0 : digits >= 6 || /[x*]{2,}/i.test(part);
    if (!reference) return "";
  }
  return "";
}

// Other names a rule's category goes by in people's lists.
const CATEGORY_ALIASES: Record<string, string[]> = { dining: ["food"], transport: ["transit"] };

// "UPI/ZOMATO/88213" and "upi zomato 4471" are one merchant: letters only, the first two real words.
export function merchantKey(text: string) {
  return text.toLowerCase().replace(/[^a-z\s]+/g, " ").split(/\s+/).filter((word) => word.length > 2).slice(0, 2).join(" ");
}

// What each merchant has been filed under, from the account's own transactions: the most used category wins.
export function learnMerchantCategories(history: { text: string; categoryId: string }[]) {
  const counts = new Map<string, Map<string, number>>();
  for (const { text, categoryId } of history) {
    const key = merchantKey(text);
    if (!key) continue;
    const seen = counts.get(key) ?? new Map<string, number>();
    seen.set(categoryId, (seen.get(categoryId) ?? 0) + 1);
    counts.set(key, seen);
  }
  return new Map([...counts].map(([key, seen]) => [key, [...seen].sort((a, b) => b[1] - a[1])[0][0]]));
}

/**
 * Matches a transaction description / merchant string against rules to find a corresponding category ID.
 */
export function matchCategoryRule(
  text: string,
  categories: { id: string; name: string }[],
  rules?: CategoryRule[]
): { categoryId: string; categoryName: string; rule: CategoryRule } | null {
  if (!text || !categories.length) return null;
  const input = text.trim();
  if (!input) return null;

  const own = rules ? undefined : categories.find((c) => c.id === accountRuleFor(input));
  if (own) return { categoryId: own.id, categoryName: own.name, rule: { id: "own", pattern: "", targetCategory: own.name } };
  const activeRules = rules ?? DEFAULT_CATEGORY_RULES;

  for (const rule of activeRules) {
    let matches = false;
    try {
      const regex = new RegExp(`\\b(${rule.pattern})\\b`, "i");
      matches = regex.test(input);
    } catch {
      // Fallback to substring matching if regex syntax error
      const parts = rule.pattern.toLowerCase().split("|").map((p) => p.trim()).filter(Boolean);
      matches = parts.some((p) => input.toLowerCase().includes(p));
    }

    if (matches) {
      // Find matching category in the user's category list (exact or case-insensitive partial)
      const targetLower = rule.targetCategory.toLowerCase();
      const cat =
        categories.find((c) => c.name.toLowerCase() === targetLower) ||
        categories.find((c) => c.name.toLowerCase().includes(targetLower) || targetLower.includes(c.name.toLowerCase())) ||
        categories.find((c) => CATEGORY_ALIASES[targetLower]?.some((alias) => c.name.toLowerCase().includes(alias)));

      if (cat) {
        return {
          categoryId: cat.id,
          categoryName: cat.name,
          rule,
        };
      }
    }
  }

  return null;
}

