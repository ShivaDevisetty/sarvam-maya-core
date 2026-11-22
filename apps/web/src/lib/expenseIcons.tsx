// Expenses & Spending icon/color registry. No brand-logo lookup service: an icon and colour are picked
// automatically from the name (a category picture where one fits, see lib/categoryIcons.ts), the user can override
// either, or upload a real logo (stored via the Files module, see ExpenseAccount.logoFileId).
import {
  Baby, Banknote, BookOpen, Briefcase, Bus, Car, Coffee, CreditCard, Cpu, Dumbbell, Film, Fuel, Gift,
  GraduationCap, HandCoins, Heart, Home, Landmark, type LucideIcon, MoreHorizontal, PawPrint, PiggyBank,
  Pill, Plane, Repeat, Shirt, ShoppingBag, ShoppingCart, Smartphone, Star, TrendingUp, Utensils, Wallet,
  Wrench, Zap,
} from "@/components/icons/lucide";

import { CATEGORY_COLORS } from "../theme/palettes";
import { categoryIconUrl, ICON_KEYS, parseCategoryIcon } from "./categoryIcons";

export { ICON_KEYS };
export type IconKey = (typeof ICON_KEYS)[number];

export const ICON_MAP: Record<string, LucideIcon> = {
  cart: ShoppingCart, utensils: Utensils, coffee: Coffee, home: Home, zap: Zap, wrench: Wrench, car: Car,
  fuel: Fuel, bus: Bus, "shopping-bag": ShoppingBag, shirt: Shirt, cpu: Cpu, heart: Heart, pill: Pill,
  dumbbell: Dumbbell, plane: Plane, film: Film, repeat: Repeat, gift: Gift, "hand-coins": HandCoins,
  landmark: Landmark, "credit-card": CreditCard, banknote: Banknote, "piggy-bank": PiggyBank, wallet: Wallet,
  briefcase: Briefcase, smartphone: Smartphone, "paw-print": PawPrint, "graduation-cap": GraduationCap,
  baby: Baby, star: Star, book: BookOpen, "trending-up": TrendingUp, "more-horizontal": MoreHorizontal,
};

// A category or account icon: its category picture, its emoji, or the older glyph.
export function ExpenseIcon({ name, size = 18 }: { name: string; size?: number }) {
  const icon = parseCategoryIcon(name);
  // eslint-disable-next-line @next/next/no-img-element -- small static picture from public/category-icons
  if (icon.kind === "picture") return <img src={categoryIconUrl(icon.name)} alt="" width={size} height={size} loading="lazy" decoding="async" className="shrink-0 object-contain" />;
  if (icon.kind === "emoji") return <span aria-hidden className="leading-none" style={{ fontSize: Math.round(size * 0.9) }}>{icon.emoji}</span>;
  const Icon = ICON_MAP[icon.key] ?? MoreHorizontal;
  return <Icon size={size} />;
}

// Sarvix's category colours (ADR 0008).
export const PALETTE = CATEGORY_COLORS;

const AUTO_ICON_RULES: [RegExp, IconKey][] = [
  [/grocer|market|kirana/i, "cart"],
  [/restaur|dining|dinner|food|eat/i, "utensils"],
  [/coffee|cafe|tea/i, "coffee"],
  [/rent|hous|mortgage/i, "home"],
  [/util|electric|power/i, "zap"],
  [/repair|maint/i, "wrench"],
  [/auto|car|vehicle/i, "car"],
  [/fuel|petrol|diesel/i, "fuel"],
  [/transit|bus|metro|train|parking|toll/i, "bus"],
  [/shop/i, "shopping-bag"],
  [/cloth|apparel/i, "shirt"],
  [/electronic|gadget|tech/i, "cpu"],
  [/health|doctor|medical/i, "heart"],
  [/pharm|medicine/i, "pill"],
  [/fitness|gym|sport/i, "dumbbell"],
  [/travel|flight|trip/i, "plane"],
  [/entertain|movie|game/i, "film"],
  [/subscri|stream|member/i, "repeat"],
  [/gift|donat|charit/i, "gift"],
  [/bank|saving|checking|hdfc|icici|sbi|axis|kotak|chase|wells|citi|boa/i, "landmark"],
  [/credit|amex|visa|master|card/i, "credit-card"],
  [/cash|wallet/i, "banknote"],
  [/invest|stock|mutual|fund/i, "trending-up"],
  [/salary|paycheck|payroll/i, "briefcase"],
  [/phone|mobile|internet|broadband/i, "smartphone"],
  [/pet|dog|cat|vet/i, "paw-print"],
  [/educat|school|college|tuition/i, "graduation-cap"],
  [/child|baby|kid/i, "baby"],
  [/business|freelance|client/i, "star"],
  [/interest|deposit/i, "piggy-bank"],
];

export function autoIcon(name: string): IconKey {
  for (const [pattern, key] of AUTO_ICON_RULES) if (pattern.test(name)) return key;
  return "more-horizontal";
}

// Deterministic so the same name always lands on the same colour.
export function autoColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}
