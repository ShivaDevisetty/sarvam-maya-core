// Smart Merchant Auto-Categorization Rule Engine
// Evaluates descriptions/merchants against predefined and custom user rules to auto-assign categories.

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

const STORAGE_KEY = "maya_custom_category_rules";

/**
 * Loads rules from localStorage combined with default rules.
 */
export function getCategoryRules(): CategoryRule[] {
  if (typeof window === "undefined") return DEFAULT_CATEGORY_RULES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CATEGORY_RULES;
    const custom: CategoryRule[] = JSON.parse(raw);
    return [...custom, ...DEFAULT_CATEGORY_RULES];
  } catch {
    return DEFAULT_CATEGORY_RULES;
  }
}

/**
 * Saves custom user rules to localStorage.
 */
export function saveCustomCategoryRules(rules: CategoryRule[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rules));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Adds a new custom rule to localStorage.
 */
export function addCustomCategoryRule(pattern: string, targetCategory: string): CategoryRule {
  const newRule: CategoryRule = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    pattern: pattern.trim(),
    targetCategory: targetCategory.trim(),
  };

  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const existing: CategoryRule[] = raw ? JSON.parse(raw) : [];
      saveCustomCategoryRules([newRule, ...existing]);
    } catch {
      // fallback
    }
  }

  return newRule;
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

  const activeRules = rules ?? getCategoryRules();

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

