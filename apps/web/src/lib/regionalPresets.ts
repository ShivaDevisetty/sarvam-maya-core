// Regional presets (B2): payment-method labels, payment apps and bill names to suggest. The account holder's country
// (Settings > Region & Formats, typed freely) chooses them; with none set, the account's currency does (a CAD account
// gets Canada's). A country that isn't listed gets the generic set. Suggestions only:
// the user can type any method, and existing records and custom labels never change. No @/ imports: check:presets
// runs this under plain ts-node.
import data from "../data/regionalPresets.json";

export type Region = { code: string; aliases: string[]; name: string; currency: string | null; dateOrder: "DMY" | "MDY" | null; methods: string[]; apps: Record<string, string[]>; bills: string[] };

export const PRESETS_VERSION: number = data.version;
export const REGIONS = data.regions as Region[];
const OTHER = REGIONS.find((region) => region.code === "OTHER")!;

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f.]/g, "").trim().toLowerCase();

export function regionFor(currency: string | null | undefined, country?: string | null): Region {
  const typed = plain(country ?? "");
  if (typed) return REGIONS.find((region) => region.aliases.includes(typed)) ?? OTHER;
  return REGIONS.find((region) => region.currency !== null && region.currency === currency) ?? OTHER;
}

// The payment apps to offer for a method in that region ("UPI" in India: Google Pay, PhonePe...); none for most.
export function appsFor(currency: string | null | undefined, method: string | null | undefined, country?: string | null): string[] {
  return method ? regionFor(currency, country).apps[method] ?? [] : [];
}

// How a payment reference shows in a list: its last four characters, or none of a short one.
export function maskReference(reference: string | null): string | null {
  return reference ? `••••${reference.length >= 8 ? reference.slice(-4) : ""}` : null;
}
