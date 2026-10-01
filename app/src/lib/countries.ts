import countries from "world-countries";

// Country facts from the mledoze/countries dataset (npm world-countries, ODbL), the data REST Countries was built on.
// Bundled, so it works with the Pi offline and never calls an API (REST Countries itself now needs a key).
// Server only: the JSON is ~1.4 MB, so pages get just the few facts they show.

export type CountryFacts = { code: string; name: string; capital: string | null; region: string; subregion: string | null; currencies: string[]; languages: string[]; area: number };

const byCode = new Map(countries.map((c) => [c.cca2, c]));
const byName = new Map(countries.flatMap((c) => [c.name.common, c.name.official, ...c.altSpellings].map((n) => [n.toLowerCase(), c] as const)));

export const COUNTRY_TOTAL = 195; // the usual count: 193 UN members + the two observer states

export function findCountryCode(nameOrCode: string | null | undefined): string | null {
  if (!nameOrCode) return null;
  const text = nameOrCode.trim();
  if (/^[A-Za-z]{2}$/.test(text) && byCode.has(text.toUpperCase())) return text.toUpperCase();
  return byName.get(text.toLowerCase())?.cca2 ?? null;
}

export function countryFacts(code: string | null | undefined): CountryFacts | null {
  const c = code ? byCode.get(code.toUpperCase()) : undefined;
  if (!c) return null;
  return {
    code: c.cca2,
    name: c.name.common,
    capital: c.capital[0] ?? null,
    region: c.region,
    subregion: c.subregion || null,
    currencies: Object.entries(c.currencies ?? {}).map(([iso, cur]) => `${cur.name} (${iso})`),
    languages: Object.values(c.languages ?? {}),
    area: c.area,
  };
}

// cca2 -> the flag SVG file name in world-countries/data (named by cca3)
export const flagFile = (code: string) => byCode.get(code.toUpperCase())?.cca3.toLowerCase() ?? null;
