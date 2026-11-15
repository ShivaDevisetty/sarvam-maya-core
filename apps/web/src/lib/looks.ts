// Cashew-style pictures for things listed in the modules (ItemLook): a Cashew picture or an emoji, and a colour.
// No "@/" imports: the API validates with it and looks.check.ts runs it under plain ts-node.
import { isCategoryIcon, suggestCashewIcon } from "./cashewIcons";
import { CATEGORY_COLORS, isHexColor } from "../theme/palettes";

// What a look can belong to, and what its key is: a group's name or a record's id.
export const LOOK_KINDS = {
  "task-list": "name", // To-Do lists
  "note-tag": "name", // Notes tags
  "contact-relationship": "name", // Contacts: Family, Friend, …
  "id-type": "name", // My IDs: Passport, Driving licence, …
  "file-folder": "name", // Files: "PHOTO/Holidays"
  trip: "id",
  loan: "id", // Net Worth (bank accounts and cards are drawn as cards instead)
  investment: "id",
  cash: "id",
} as const;
export type LookKind = keyof typeof LOOK_KINDS;
export type Look = { icon: string; color: string };

export const isLookKind = (value: unknown): value is LookKind => typeof value === "string" && Object.hasOwn(LOOK_KINDS, value);

// The body of PUT /api/looks, or an error message.
export function parseLook(body: unknown): { kind: LookKind; key: string; icon: string; color: string } | { error: string } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (!isLookKind(b.kind)) return { error: "Unknown kind" };
  const key = typeof b.key === "string" ? b.key.trim() : "";
  if (!key || key.length > 200) return { error: "Key must be 1–200 characters" };
  if (typeof b.icon !== "string" || !isCategoryIcon(b.icon)) return { error: "Pick a category picture or one emoji" };
  if (!isHexColor(b.color)) return { error: "Colour must be #RRGGBB" };
  return { kind: b.kind, key, icon: b.icon, color: b.color.toUpperCase() };
}

// The look shown until one is picked: a picture that fits the name (Cashew's suggestion), else the kind's own, and a
// colour that stays the same for the same name.
const KIND_ICON: Record<LookKind, string> = {
  "task-list": "clipboard", "note-tag": "sticky-notes", "contact-relationship": "heart", "id-type": "user", "file-folder": "folder",
  trip: "plane", loan: "loan", investment: "investment", cash: "money",
};
export function defaultLook(kind: LookKind, name: string): Look {
  let hash = 0;
  for (const char of name.toLowerCase()) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return { icon: suggestCashewIcon(name) ?? KIND_ICON[kind], color: CATEGORY_COLORS[hash % CATEGORY_COLORS.length] };
}
