// The order /api/logos tries logo sources in (ADR 0016), and what it accepts back. Each source is asked only for a
// brand's public domain or icon name from lib/brandLogos.ts, never for anything a person typed or imported.
// No "@/" imports: brandLogos.check.ts runs this under plain ts-node.

// 1 Logo.dev (only with the server's key), 2 theSVG, 3 Simple Icons, 4 CompanyEnrich, 5 Google's high-res favicon.
// The icon libraries (2, 3) go by short name, so they're asked only about brands on the list (`slug` given); for any
// other domain a short name could belong to someone else (swift.com is not the Swift language).
export function logoCandidates(domain: string, slug: string | null, token?: string | null): string[] {
  const d = encodeURIComponent(domain);
  return [
    ...(token ? [`https://img.logo.dev/${d}?token=${encodeURIComponent(token)}&size=128&format=png&fallback=404`] : []),
    ...(slug ? [`https://thesvg.org/icons/${encodeURIComponent(slug)}/default.svg`, `https://cdn.simpleicons.org/${encodeURIComponent(slug)}`] : []),
    `https://api.companyenrich.com/logo/${d}`,
    `https://www.google.com/s2/favicons?domain=${d}&sz=128`,
  ];
}

// Which source a candidate address belongs to, for the route's X-Logo-Source header (lets anyone check, in the
// browser's network panel, whether Logo.dev and its key are in use).
export function logoSource(url: string): "logo.dev" | "thesvg" | "simpleicons" | "companyenrich" | "google" | null {
  const host = (() => { try { return new URL(url).hostname; } catch { return ""; } })();
  return host === "img.logo.dev" ? "logo.dev" : host === "thesvg.org" ? "thesvg" : host === "cdn.simpleicons.org" ? "simpleicons"
    : host === "api.companyenrich.com" ? "companyenrich" : host === "www.google.com" ? "google" : null;
}

// Where a logo may come from, after any redirect (Google's favicons redirect to gstatic.com).
const HOSTS = new Set(["img.logo.dev", "thesvg.org", "cdn.simpleicons.org", "api.companyenrich.com", "www.google.com"]);
export function isAllowedLogoHost(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && (HOSTS.has(hostname) || hostname === "gstatic.com" || hostname.endsWith(".gstatic.com"));
  } catch {
    return false;
  }
}

// A PNG's width from its header (bytes 16 to 19), or null when it isn't a PNG.
export function pngWidth(bytes: Uint8Array): number | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || sig.some((b, i) => bytes[i] !== b)) return null;
  return ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0;
}

export const MAX_LOGO_BYTES = 256 * 1024;

// Whether an answer is a usable logo: a PNG, JPEG, WebP or SVG of sane size. Google answers a brand it doesn't know
// with a generic 16px globe, which counts as no logo, so the next source (or the letter) is used instead.
export function acceptLogo(type: string, bytes: Uint8Array, url: string): "image/png" | "image/jpeg" | "image/webp" | "image/svg+xml" | null {
  const mime = type.split(";")[0].trim().toLowerCase();
  if (!["image/png", "image/jpeg", "image/webp", "image/svg+xml"].includes(mime)) return null;
  if (bytes.length < 64 || bytes.length > MAX_LOGO_BYTES) return null;
  if (mime === "image/svg+xml" && !/<svg[\s>]/i.test(new TextDecoder().decode(bytes.slice(0, 2048)))) return null;
  if (/google\.com|gstatic\.com/.test(new URL(url).hostname)) {
    const width = pngWidth(bytes);
    if (width !== null && width <= 16) return null;
  }
  return mime as "image/png" | "image/jpeg" | "image/webp" | "image/svg+xml";
}
