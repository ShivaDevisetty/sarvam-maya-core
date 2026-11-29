// Regional presets (B2): payment-method labels, payment apps and bill names to suggest, chosen by the account's
// currency (an INR account gets India's, a CAD account Canada's, anything else the generic set). Suggestions only:
// the user can type any method, and existing records and custom labels never change. No @/ imports: check:presets
// runs this under plain ts-node.
import data from "../data/regionalPresets.json";

export type Region = { code: string; name: string; currency: string | null; dateOrder: "DMY" | "MDY" | null; methods: string[]; apps: Record<string, string[]>; bills: string[] };

export const PRESETS_VERSION: number = data.version;
export const REGIONS = data.regions as Region[];
const OTHER = REGIONS.find((region) => region.code === "OTHER")!;

export function regionFor(currency: string | null | undefined): Region {
  return REGIONS.find((region) => region.currency !== null && region.currency === currency) ?? OTHER;
}

// The payment apps to offer for a method in that region ("UPI" in India: Google Pay, PhonePe...); none for most.
export function appsFor(currency: string | null | undefined, method: string | null | undefined): string[] {
  return method ? regionFor(currency).apps[method] ?? [] : [];
}
