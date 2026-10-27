import { en } from "chrono-node";

// Zero-API Natural Language Expense & Currency Conversion Parser
// 100% self-contained in TypeScript, offline, zero external AI APIs or keys.

export type CashewCategory =
  | "Food & Dining"
  | "Groceries"
  | "Transportation"
  | "Utilities"
  | "Entertainment"
  | "General";

export interface ParsedExpense {
  type: "EXPENSE";
  amount: number | null;
  currency: "USD" | "INR" | string;
  currencySymbol: string;
  date: Date;
  dateLabel: string;
  dateYmd: string;
  category: CashewCategory;
  categoryIcon: string;
  categoryColor: string;
  merchant: string;
  description: string;
  raw: string;
  confidence: number;
}

export interface ParsedCurrencyConvert {
  type: "CURRENCY_CONVERT";
  amount: number;
  from: string;
  to: string;
  raw: string;
}

export type ParseResult = ParsedExpense | ParsedCurrencyConvert;

export const CASHEW_DEFAULT_CATEGORIES: {
  name: CashewCategory;
  icon: string;
  color: string;
  keywords: string[];
}[] = [
  {
    name: "Food & Dining",
    icon: "cutlery",
    color: "#ff6b2c",
    keywords: [
      "food", "dining", "dinner", "lunch", "breakfast", "brunch", "coffee", "cafe", "starbucks",
      "chipotle", "mcdonalds", "mcdonald's", "subway", "restaurant", "pizza", "burger", "sushi",
      "tacos", "taco", "bakery", "takeout", "bar", "pub", "drinks", "snack", "sandwich",
      "panera", "dunkin", "wendy's", "dominos", "kfc", "shake shack", "eat", "eating", "tea"
    ],
  },
  {
    name: "Groceries",
    icon: "shopping-cart",
    color: "#00b37e",
    keywords: [
      "groceries", "grocery", "supermarket", "market", "walmart", "target", "costco",
      "trader joe's", "trader joes", "whole foods", "kroger", "safeway", "aldi", "kirana",
      "produce", "milk", "bread", "eggs", "vegetables", "fruits", "instacart", "sprouts", "heb"
    ],
  },
  {
    name: "Transportation",
    icon: "car",
    color: "#2b8fff",
    keywords: [
      "uber", "lyft", "taxi", "cab", "gas", "fuel", "petrol", "diesel", "shell", "chevron",
      "parking", "toll", "metro", "subway", "bus", "train", "transit", "flight", "airline",
      "fare", "commute", "exxon", "bp", "speedway", "transport", "transportation"
    ],
  },
  {
    name: "Utilities",
    icon: "lightning-bolt",
    color: "#ffa416",
    keywords: [
      "electric", "electricity", "power", "water", "gas bill", "utility", "utilities",
      "internet", "wifi", "broadband", "at&t", "verizon", "t-mobile", "phone bill",
      "sewer", "trash", "comcast", "xfinity", "spectrum", "recharge", "mobile bill"
    ],
  },
  {
    name: "Entertainment",
    icon: "popcorn",
    color: "#ff3d8b",
    keywords: [
      "netflix", "spotify", "hulu", "disney", "movie", "cinema", "theatre", "steam",
      "playstation", "xbox", "game", "games", "concert", "ticket", "tickets", "hbo",
      "apple tv", "youtube premium", "club", "amc", "regal", "show", "entertainment"
    ],
  },
  {
    name: "General",
    icon: "shopping",
    color: "#5b6b7f",
    keywords: [
      "shopping", "amazon", "ebay", "clothes", "clothing", "shoes", "pharmacy", "cvs",
      "walgreens", "supplies", "general", "misc", "miscellaneous", "stuff", "item", "store"
    ],
  },
];

const SYMBOL_TO_CODE: Record<string, string> = {
  "$": "USD",
  "₹": "INR",
  "€": "EUR",
  "£": "GBP",
  "¥": "JPY",
  "c$": "CAD",
  "a$": "AUD",
};

export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Capitalize names cleanly
function titleCase(str: string): string {
  if (!str) return "";
  return str
    .split(/\s+/)
    .map((w) => (w.length ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ""))
    .join(" ")
    .trim();
}

/**
 * Checks for currency conversion intent.
 * Examples:
 *   "convert 100 EUR to USD"
 *   "100 EUR to USD"
 *   "convert $50 to INR"
 *   "5000 INR into USD"
 *   "100 EUR -> USD"
 */
export function tryParseCurrencyConvert(text: string): ParsedCurrencyConvert | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // 1. "convert 100 EUR to USD" or "100 EUR to USD" or "100 EUR -> USD"
  const m1 = trimmed.match(/^(?:convert|exchange)?\s*([0-9]+(?:\.[0-9]+)?)\s*([a-zA-Z]{3})\s*(?:to|in|into|->)\s*([a-zA-Z]{3})$/i);
  if (m1) {
    return {
      type: "CURRENCY_CONVERT",
      amount: parseFloat(m1[1]),
      from: m1[2].toUpperCase(),
      to: m1[3].toUpperCase(),
      raw: text,
    };
  }

  // 2. "convert $50 to INR" or "$50 in EUR" or "₹500 to USD"
  const m2 = trimmed.match(/^(?:convert|exchange)?\s*([$₹€£¥])\s*([0-9]+(?:\.[0-9]+)?)\s*(?:to|in|into|->)\s*([a-zA-Z]{3})$/i);
  if (m2) {
    return {
      type: "CURRENCY_CONVERT",
      amount: parseFloat(m2[2]),
      from: SYMBOL_TO_CODE[m2[1]] || "USD",
      to: m2[3].toUpperCase(),
      raw: text,
    };
  }

  return null;
}

/**
 * Zero-API Natural Language Expense Parser
 * Extracts amount, date, category, and merchant.
 */
export function parseExpenseInput(text: string, referenceDate: Date = new Date()): ParseResult {
  const trimmed = text.trim();
  if (!trimmed) {
    const today = new Date(referenceDate);
    const defCat = CASHEW_DEFAULT_CATEGORIES[0];
    return {
      type: "EXPENSE",
      amount: null,
      currency: "USD",
      currencySymbol: "$",
      date: today,
      dateLabel: "Today",
      dateYmd: ymd(today),
      category: defCat.name,
      categoryIcon: defCat.icon,
      categoryColor: defCat.color,
      merchant: "",
      description: "",
      raw: text,
      confidence: 0,
    };
  }

  // Check currency conversion intent first
  const convertHit = tryParseCurrencyConvert(trimmed);
  if (convertHit) return convertHit;

  let confidence = 0.4;
  let remaining = trimmed;

  // 1. Currency & Amount Extraction
  let currency = "USD";
  let currencySymbol = "$";
  let amount: number | null = null;

  // Check currency cues
  if (/₹|\binr\b|\brupees?\b/i.test(remaining)) {
    currency = "INR";
    currencySymbol = "₹";
  } else if (/€|\beur\b|\beuros?\b/i.test(remaining)) {
    currency = "EUR";
    currencySymbol = "€";
  } else if (/£|\bgbp\b|\bpounds?\b/i.test(remaining)) {
    currency = "GBP";
    currencySymbol = "£";
  }

  // Pattern A: Currency symbol directly before amount: $14.50, ₹500, €20
  const symMatch = remaining.match(/([$₹€£])\s*([0-9]+(?:\.[0-9]{1,2})?)/);
  if (symMatch) {
    currencySymbol = symMatch[1];
    currency = SYMBOL_TO_CODE[currencySymbol] || currency;
    amount = parseFloat(symMatch[2]);
    remaining = remaining.replace(symMatch[0], " ");
    confidence += 0.25;
  } else {
    // Pattern B: Amount followed by currency unit: 14.50 USD, 500 inr, 20 dollars, 15 bucks
    const unitMatch = remaining.match(/\b([0-9]+(?:\.[0-9]{1,2})?)\s*(?:usd|dollars?|bucks?|inr|rupees?|eur|euros?|gbp)\b/i);
    if (unitMatch) {
      amount = parseFloat(unitMatch[1]);
      remaining = remaining.replace(unitMatch[0], " ");
      confidence += 0.25;
    } else {
      // Pattern C: Standalone number: 14.50 or 14 (preceded by spent/paid/for, or isolated)
      const numMatch = remaining.match(/(?:spent|paid|cost|for|\b)\s*([0-9]+(?:\.[0-9]{1,2})?)\b/i);
      if (numMatch) {
        amount = parseFloat(numMatch[1]);
        remaining = remaining.replace(numMatch[1], " ");
        confidence += 0.15;
      }
    }
  }

  // 2. Date Extraction
  let date = new Date(referenceDate);
  let dateLabel = "Today";

  if (/\byesterday\b/i.test(remaining)) {
    date = new Date(referenceDate);
    date.setDate(date.getDate() - 1);
    dateLabel = "Yesterday";
    remaining = remaining.replace(/\byesterday\b/i, " ");
    confidence += 0.1;
  } else if (/\btoday\b|\bthis morning\b|\btonight\b/i.test(remaining)) {
    date = new Date(referenceDate);
    dateLabel = "Today";
    remaining = remaining.replace(/\btoday\b|\bthis morning\b|\btonight\b/i, " ");
    confidence += 0.05;
  } else if (/\btomorrow\b/i.test(remaining)) {
    date = new Date(referenceDate);
    date.setDate(date.getDate() + 1);
    dateLabel = "Tomorrow";
    remaining = remaining.replace(/\btomorrow\b/i, " ");
    confidence += 0.05;
  } else {
    // Try chrono-node for relative/explicit date
    const chronoParsed = en.parse(remaining, referenceDate, { forwardDate: false })[0];
    if (chronoParsed && chronoParsed.start) {
      date = chronoParsed.start.date();
      dateLabel = chronoParsed.text;
      remaining = remaining.slice(0, chronoParsed.index) + remaining.slice(chronoParsed.index + chronoParsed.text.length);
      confidence += 0.15;
    }
  }

  // 3. Category Detection
  const lowerFull = trimmed.toLowerCase();
  let matchedCat = CASHEW_DEFAULT_CATEGORIES[5]; // default General
  let maxScore = 0;

  for (const cat of CASHEW_DEFAULT_CATEGORIES) {
    let score = 0;
    for (const kw of cat.keywords) {
      const regex = new RegExp(`\\b${kw.replace("'", "['’]?")}\\b`, "i");
      if (regex.test(lowerFull)) {
        score += kw.length > 5 ? 3 : 2;
      }
    }
    if (score > maxScore) {
      maxScore = score;
      matchedCat = cat;
    }
  }

  if (maxScore > 0) {
    confidence += 0.15;
  }

  // 4. Clean Merchant & Description Extraction
  // Clean punctuation and multiple spaces
  let cleaned = remaining
    .replace(/[^\w\s'&.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Strip common leading action words
  cleaned = cleaned.replace(/^(?:spent|paid|bought|got|expense|purchase|cost|bill)\s+/i, "");

  let merchant = "";
  let detail = "";

  // Pattern 1: "at <Merchant> for <Detail>"
  const atForMatch = cleaned.match(/\bat\s+([^,]+?)(?:\s+for\s+(.+)|$)/i);
  if (atForMatch) {
    merchant = atForMatch[1].trim();
    if (atForMatch[2]) detail = atForMatch[2].trim();
  } else {
    // Pattern 2: "for <Detail> at <Merchant>"
    const forAtMatch = cleaned.match(/\bfor\s+([^,]+?)\s+at\s+([^,]+)/i);
    if (forAtMatch) {
      detail = forAtMatch[1].trim();
      merchant = forAtMatch[2].trim();
    } else {
      // Pattern 3: "from <Merchant>"
      const fromMatch = cleaned.match(/\bfrom\s+([^,]+)/i);
      if (fromMatch) {
        merchant = fromMatch[1].trim();
      } else {
        // Fallback: entire cleaned string is merchant/title
        // Drop leading "at", "for", "on", "in"
        cleaned = cleaned.replace(/^(?:at|for|on|in)\s+/i, "");
        merchant = cleaned;
      }
    }
  }

  merchant = titleCase(merchant);
  detail = titleCase(detail);

  if (!merchant && detail) {
    merchant = detail;
    detail = "";
  }
  if (!merchant) {
    merchant = matchedCat.name;
  }

  const description = detail && detail !== merchant ? `${merchant} - ${detail}` : merchant;

  return {
    type: "EXPENSE",
    amount,
    currency,
    currencySymbol,
    date,
    dateLabel,
    dateYmd: ymd(date),
    category: matchedCat.name,
    categoryIcon: matchedCat.icon,
    categoryColor: matchedCat.color,
    merchant,
    description,
    raw: text,
    confidence: Math.min(1, Math.round(confidence * 100) / 100),
  };
}

