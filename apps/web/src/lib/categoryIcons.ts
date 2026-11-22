// Category icons in Sarvix's style (ADR 0008). A category's or account's `icon` is one of:
//   - a category picture name, e.g. "groceries" (categoryIconList.ts);
//   - "emoji:<emoji>", Sarvix's emoji icons;
//   - an older built-in key, e.g. "cart" (lib/expenseIcons.tsx ICON_KEYS), drawn as its closest category picture.
// No React and relative imports only, so the API and `npm run check:categories` can use it.
import { CATEGORY_ICONS } from "./categoryIconList";

// The older built-in icon keys (glyphs drawn by lib/expenseIcons.tsx), still offered for Spending accounts.
export const ICON_KEYS = [
  "cart", "utensils", "coffee", "home", "zap", "wrench", "car", "fuel", "bus", "shopping-bag",
  "shirt", "cpu", "heart", "pill", "dumbbell", "plane", "film", "repeat", "gift", "hand-coins",
  "landmark", "credit-card", "banknote", "piggy-bank", "wallet", "briefcase", "smartphone",
  "paw-print", "graduation-cap", "baby", "star", "book", "trending-up", "more-horizontal",
] as const;

export const CATEGORY_ICON_NAMES: ReadonlySet<string> = new Set(CATEGORY_ICONS.map(([name]) => name));
export const categoryIconUrl = (name: string) => `/category-icons/${encodeURIComponent(name)}.png`;

// The older built-in keys and the category picture each one is shown as. "more-horizontal" has none and stays a glyph.
const LEGACY: Record<string, string> = {
  cart: "shopping-cart", utensils: "cutlery", coffee: "coffee", home: "house", zap: "lightning-bolt", wrench: "gears",
  car: "car", fuel: "fuel", bus: "tram", "shopping-bag": "shopping", shirt: "tshirt", cpu: "desktop-computer",
  heart: "heart", pill: "multivitamin", dumbbell: "weight", plane: "plane", film: "popcorn", repeat: "subscription",
  gift: "gift", "hand-coins": "loan", landmark: "bank", "credit-card": "credit-card", banknote: "money",
  "piggy-bank": "piggy-bank", wallet: "wallet", briefcase: "briefcase", smartphone: "smartphone", "paw-print": "dog",
  "graduation-cap": "graduation", baby: "feeding-bottle", star: "favourite", book: "open-book", "trending-up": "investment",
};

export type CategoryIcon = { kind: "picture"; name: string } | { kind: "emoji"; emoji: string } | { kind: "key"; key: string };

export function parseCategoryIcon(icon: string): CategoryIcon {
  if (icon.startsWith("emoji:")) return { kind: "emoji", emoji: icon.slice(6) };
  if (CATEGORY_ICON_NAMES.has(icon)) return { kind: "picture", name: icon };
  const name = LEGACY[icon];
  return name ? { kind: "picture", name } : { kind: "key", key: icon };
}

// One emoji: at most 16 characters, at least one pictograph or flag letter, and nothing that isn't part of an emoji.
const EMOJI = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Component}|‍|️)+$/u;
const PICTOGRAPH = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
export const isEmoji = (value: string) => [...value].length <= 16 && EMOJI.test(value) && PICTOGRAPH.test(value);

// What the API accepts as an icon: a category picture, an emoji, or one of the older built-in keys.
export function isCategoryIcon(value: string) {
  if (value.startsWith("emoji:")) return isEmoji(value.slice(6));
  return CATEGORY_ICON_NAMES.has(value) || (ICON_KEYS as readonly string[]).includes(value);
}

// Like Sarvix, suggest a picture from the category name: a picture named after one of its words, else one with the
// word in its name, else one tagged with it, else one whose tag starts with a word of 4+ letters. Null when nothing fits.
export function suggestCategoryIcon(text: string): string | null {
  const words = text.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3);
  if (!words.length) return null;
  const singular = (w: string) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w);
  for (const word of words) {
    const hit = CATEGORY_ICONS.find(([name]) => name === word || name === singular(word));
    if (hit) return hit[0];
  }
  for (const word of words) {
    const hit = CATEGORY_ICONS.find(([name]) => name.split("-").includes(word));
    if (hit) return hit[0];
  }
  for (const word of words) {
    const hit = CATEGORY_ICONS.find(([, tags]) => tags.includes(word) || tags.includes(singular(word)));
    if (hit) return hit[0];
  }
  for (const word of words.filter((w) => w.length >= 4)) {
    const hit = CATEGORY_ICONS.find(([, tags]) => tags.some((t) => t.startsWith(word)));
    if (hit) return hit[0];
  }
  return null;
}

// The picker's search: pictures whose name or a tag contains the text (all of them for an empty search).
export function searchCategoryIcons(text: string): string[] {
  const q = text.trim().toLowerCase();
  if (!q) return CATEGORY_ICONS.map(([name]) => name);
  return CATEGORY_ICONS.filter(([name, tags]) => name.includes(q) || tags.some((t) => t.includes(q))).map(([name]) => name);
}
