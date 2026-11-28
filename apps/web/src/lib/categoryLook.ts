// How category pictures look (Settings › Appearance › Category icons): the artwork pack and the background shape
// behind it. Saved per account in User.preferences.categoryIcons (lib/preferences.ts) and read by the web app and the
// Flutter app (/api/preferences/category-icons). No @/ imports: categoryLook.check.ts runs under plain ts-node.
//
// Interface icons (buttons, navigation, Settings) are a separate system and are always Two-colour (components/icons).

export const CATEGORY_SHAPES = ["none", "circle", "square", "rounded", "squircle", "hexagon"] as const;
export type CategoryShape = (typeof CATEGORY_SHAPES)[number];
export const SHAPE_LABELS: Record<CategoryShape, string> = {
  none: "None", circle: "Circle", square: "Square", rounded: "Rounded square", squircle: "Squircle", hexagon: "Hexagon",
};

// A pack of category artwork from a licensed source (docs/category-icon-packs.md). Only `installed` packs with their
// files in public/category-packs/<id>/ can be chosen; the others are listed so the owner can acquire them.
export type PackStatus = "installed" | "partial" | "manual" | "unavailable";
export type CategoryPack = {
  id: string;
  name: string;
  provider: "Flaticon" | "Freepik";
  family: string; // Outline, Filled, Flat, Gradient, Lineal Color, Hand Drawn, Mixed, Geometric, Decorative, Dimensional, Duotone, ...
  sourceUrl: string;
  author: string;
  licence: string;
  attribution: string;
  format: "svg" | "png";
  version: string;
  status: PackStatus;
  files: Record<string, string>; // category picture name (lib/categoryIconList.ts) -> file name in the pack's folder
};

// Packs listed from the links the owner chose (28 Nov 2026). None is installed yet: Flaticon and Freepik downloads
// need the owner's own signed-in account, and their terms don't allow automated downloading. Author, licence and
// attribution are confirmed on each pack's page at download time; until then they read "to confirm".
const TO_CONFIRM = "to confirm on the pack page at download";
const manual = (id: string, name: string, family: string, sourceUrl: string): CategoryPack => ({
  id, name, provider: "Flaticon", family, sourceUrl, author: TO_CONFIRM, licence: TO_CONFIRM, attribution: TO_CONFIRM,
  format: "svg", version: "0", status: "manual", files: {},
});
export const CATEGORY_PACKS: CategoryPack[] = [
  manual("flaticon-grocery", "Grocery", "Lineal Color", "https://www.flaticon.com/packs/grocery"),
  manual("flaticon-grocery-2", "Grocery (outline)", "Outline", "https://www.flaticon.com/packs/grocery-2"),
  manual("flaticon-travel-app-icons-2", "Travel app icons", "Lineal Color", "https://www.flaticon.com/packs/travel-app-icons-2"),
  manual("flaticon-transportation-icon-set", "Transportation", "Flat", "https://www.flaticon.com/packs/transportation-icon-set"),
  manual("flaticon-finance-266", "Finance", "Flat", "https://www.flaticon.com/packs/finance-266"),
];

export const selectablePacks = (packs: CategoryPack[] = CATEGORY_PACKS) => packs.filter((p) => p.status === "installed" || p.status === "partial");

// Share of the given category names a pack draws (0-100, whole numbers).
export function coverage(pack: CategoryPack, names: readonly string[]) {
  if (!names.length) return 0;
  return Math.round((names.filter((name) => pack.files[name]).length / names.length) * 100);
}

export type CategoryLook = { pack: string | null; shape: CategoryShape | null };
export const DEFAULT_LOOK: CategoryLook = { pack: null, shape: null }; // null: today's pictures and tiles

// Saved values from the database or a request: anything unknown becomes the default, so an old or bad value can't
// break a page. A pack must be one that can be chosen now.
export function toCategoryLook(value: unknown, packs: CategoryPack[] = CATEGORY_PACKS): CategoryLook {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const shape = (CATEGORY_SHAPES as readonly unknown[]).includes(raw.shape) ? (raw.shape as CategoryShape) : null;
  const pack = typeof raw.pack === "string" && selectablePacks(packs).some((p) => p.id === raw.pack) ? raw.pack : null;
  return { pack, shape };
}

// The picture for a category: the chosen pack's file when it has one, else the app's own picture, so a missing
// file never leaves a record without an icon.
export function categoryPictureUrl(name: string, packId: string | null = null, packs: CategoryPack[] = CATEGORY_PACKS) {
  const pack = packId ? selectablePacks(packs).find((p) => p.id === packId) : undefined;
  const file = pack?.files[name];
  if (pack && file) return `/category-packs/${encodeURIComponent(pack.id)}/${encodeURIComponent(file)}`;
  return `/category-icons/${encodeURIComponent(name)}.png`;
}
