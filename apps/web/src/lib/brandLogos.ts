// Brand logos for merchants, banks and subscriptions (ADR 0016). Only names on this list get a logo, and only the
// brand's public web address ever leaves the app: /api/logos fetches it from Logo.dev with the server's token. Any other
// name (a local shop, a person, an employer) shows a letter monogram and is never sent anywhere.
// No "@/" imports: brandLogos.check.ts runs this under plain ts-node.

// Lower-case names and short forms → the brand's domain. Very generic words (wise, cred, vi, ee, bob) are left out,
// so "Wise cafe" doesn't wear a bank's logo; the full names cover them.
export const BRAND_DOMAINS: Record<string, string> = {
  // Streaming, software and subscriptions
  netflix: "netflix.com", spotify: "spotify.com", "youtube premium": "youtube.com", youtube: "youtube.com",
  "prime video": "primevideo.com", "amazon prime": "amazon.com", hotstar: "hotstar.com", "disney+": "disneyplus.com",
  "disney plus": "disneyplus.com", hulu: "hulu.com", "hbo max": "max.com", "apple music": "apple.com", icloud: "icloud.com",
  apple: "apple.com", "google one": "one.google.com", "google workspace": "workspace.google.com", google: "google.com",
  microsoft: "microsoft.com", "office 365": "microsoft.com", xbox: "xbox.com", playstation: "playstation.com",
  adobe: "adobe.com", canva: "canva.com", notion: "notion.so", figma: "figma.com", github: "github.com",
  dropbox: "dropbox.com", zoom: "zoom.us", slack: "slack.com", openai: "openai.com", chatgpt: "openai.com",
  anthropic: "anthropic.com", claude: "anthropic.com", aws: "aws.amazon.com", "amazon web services": "aws.amazon.com",
  vercel: "vercel.com", "google cloud": "cloud.google.com", linkedin: "linkedin.com", audible: "audible.com",
  "jiocinema": "jiocinema.com", sonyliv: "sonyliv.com", zee5: "zee5.com", "apple tv": "tv.apple.com",
  // Shopping and food
  amazon: "amazon.com", flipkart: "flipkart.com", myntra: "myntra.com", ajio: "ajio.com", meesho: "meesho.com",
  nykaa: "nykaa.com", walmart: "walmart.com", target: "target.com", costco: "costco.com", ikea: "ikea.com",
  "best buy": "bestbuy.com", ebay: "ebay.com", etsy: "etsy.com", tesco: "tesco.com", sainsbury: "sainsburys.co.uk",
  asda: "asda.com", "marks & spencer": "marksandspencer.com", "m&s": "marksandspencer.com", decathlon: "decathlon.com",
  "reliance digital": "reliancedigital.in", "reliance fresh": "relianceretail.com", dmart: "dmart.in", bigbasket: "bigbasket.com",
  swiggy: "swiggy.com", zomato: "zomato.com", blinkit: "blinkit.com", zepto: "zeptonow.com", instamart: "swiggy.com",
  "uber eats": "ubereats.com", doordash: "doordash.com", deliveroo: "deliveroo.co.uk", starbucks: "starbucks.com",
  mcdonalds: "mcdonalds.com", "mcdonald's": "mcdonalds.com", kfc: "kfc.com", "domino's": "dominos.com", dominos: "dominos.com",
  "pizza hut": "pizzahut.com", subway: "subway.com", "burger king": "burgerking.com", "dunkin": "dunkindonuts.com",
  // Travel and transport
  uber: "uber.com", ola: "olacabs.com", rapido: "rapido.bike", lyft: "lyft.com", irctc: "irctc.co.in",
  indigo: "goindigo.in", "air india": "airindia.com", vistara: "airvistara.com", emirates: "emirates.com",
  "british airways": "britishairways.com", "united airlines": "united.com", "delta air lines": "delta.com", makemytrip: "makemytrip.com",
  goibibo: "goibibo.com", "booking.com": "booking.com", airbnb: "airbnb.com", expedia: "expedia.com", redbus: "redbus.in",
  tfl: "tfl.gov.uk", shell: "shell.com", "indian oil": "iocl.com", "hp petrol": "hindustanpetroleum.com", "bharat petroleum": "bharatpetroleum.in",
  // Phone, internet and utilities
  jio: "jio.com", airtel: "airtel.in", "vodafone idea": "myvi.in", bsnl: "bsnl.co.in", "act fibernet": "actcorp.in",
  "tata play": "tataplay.com", verizon: "verizon.com", "t-mobile": "t-mobile.com", "at&t": "att.com", comcast: "xfinity.com",
  xfinity: "xfinity.com", vodafone: "vodafone.com", "o2 uk": "o2.co.uk", "british gas": "britishgas.co.uk", tsspdcl: "tssouthernpower.com",
  // Banks, cards and payments (India)
  "state bank of india": "sbi.co.in", sbi: "sbi.co.in", hdfc: "hdfcbank.com", icici: "icicibank.com", "axis bank": "axisbank.com",
  kotak: "kotak.com", "punjab national bank": "pnbindia.in", pnb: "pnbindia.in", "bank of baroda": "bankofbaroda.in",
  "idfc first": "idfcfirstbank.com", idfc: "idfcfirstbank.com", indusind: "indusind.com", "yes bank": "yesbank.in",
  "canara bank": "canarabank.com", "union bank": "unionbankofindia.co.in", "au small finance": "aubank.in", "federal bank": "federalbank.co.in",
  "google pay": "pay.google.com", gpay: "pay.google.com", phonepe: "phonepe.com", paytm: "paytm.com", "amazon pay": "amazon.in",
  bhim: "bhimupi.org.in", razorpay: "razorpay.com",
  // Investments
  zerodha: "zerodha.com", groww: "groww.in", upstox: "upstox.com", "angel one": "angelone.in",
  fidelity: "fidelity.com", vanguard: "vanguard.com", schwab: "schwab.com", "charles schwab": "schwab.com", robinhood: "robinhood.com",
  "e*trade": "etrade.com", etrade: "etrade.com", coinbase: "coinbase.com", "interactive brokers": "interactivebrokers.com",
  // Banks and cards (US, UK, worldwide)
  chase: "chase.com", regions: "regions.com", "regions bank": "regions.com", "fifth third": "53.com", "td bank": "td.com", "bank of america": "bankofamerica.com", bofa: "bankofamerica.com", "wells fargo": "wellsfargo.com",
  citi: "citi.com", citibank: "citi.com", "capital one": "capitalone.com", "american express": "americanexpress.com", amex: "americanexpress.com",
  "discover card": "discover.com", "us bank": "usbank.com", usbank: "usbank.com", pnc: "pnc.com", truist: "truist.com", sofi: "sofi.com",
  "ally bank": "ally.com", chime: "chime.com", paypal: "paypal.com", venmo: "venmo.com", "cash app": "cash.app", stripe: "stripe.com",
  monzo: "monzo.com", revolut: "revolut.com", "starling bank": "starlingbank.com",
  starling: "starlingbank.com", barclays: "barclays.co.uk", hsbc: "hsbc.com", lloyds: "lloydsbank.com", natwest: "natwest.com",
  santander: "santander.com", nationwide: "nationwide.co.uk", halifax: "halifax.co.uk", "wise transfer": "wise.com",
  "standard chartered": "sc.com", dbs: "dbs.com",
};

const ALLOWED = new Set(Object.values(BRAND_DOMAINS));
// Longest names first, so "bank of america" wins over a shorter name inside it.
const NAMES = Object.keys(BRAND_DOMAINS).sort((a, b) => b.length - a.length);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const MATCHERS = NAMES.map((name) => ({ name, re: new RegExp(`(^|[^a-z0-9])${escape(name)}($|[^a-z0-9])`) }));

// A raw statement line → the merchant: drops payment rails (UPI/, NEFT-, ACH, POS…), web suffixes (.com, .in),
// reference and terminal numbers (#1234, *9821, 1234567890) and extra spaces.
export function cleanMerchantName(raw: string): string {
  let s = (raw ?? "").trim();
  for (let i = 0; i < 3; i++) s = s.replace(/^(UPI|NEFT|IMPS|RTGS|ACH|POS|DEBIT|CREDIT|PURCHASE|PMT|AUTOPAY|RECURRING|BIL|INB|MB|WWW\.)(?=[\s\-\/:*.])[\s\-\/:*.]*/i, "");
  return s
    .replace(/\.(com|in|co\.in|co\.uk|net|org|io|app|ai)\b/gi, "")
    .replace(/[\/*#|_]+/g, " ")
    .replace(/(^|\s)-+|-+(\s|$)/g, " ")
    .split(/\s+/)
    .filter((word) => word && !/\d{3,}/.test(word))
    .join(" ")
    .trim();
}

// The brand's domain for a name, or null (unknown names keep their monogram and never leave the app).
// Remembered per name (lists re-render on every keystroke in their search), up to 2,000 names.
const seen = new Map<string, string | null>();
export function brandDomain(name: string): string | null {
  const raw = name ?? "";
  const known = seen.get(raw);
  if (known !== undefined) return known;
  const found = lookup(raw);
  if (seen.size >= 2000) seen.clear();
  seen.set(raw, found);
  return found;
}

function lookup(name: string): string | null {
  const lower = cleanMerchantName(name).toLowerCase();
  if (lower.length < 2) return null;
  if (BRAND_DOMAINS[lower]) return BRAND_DOMAINS[lower];
  for (const { name: key, re } of MATCHERS) if (re.test(lower)) return BRAND_DOMAINS[key];
  return null;
}

// The icon libraries' name for a brand (Simple Icons, theSVG): its domain's first word, unless it's known to differ.
const SLUG_OVERRIDES: Record<string, string> = {
  "aws.amazon.com": "amazonwebservices", "pay.google.com": "googlepay", "one.google.com": "googleone",
  "workspace.google.com": "googleworkspace", "cloud.google.com": "googlecloud", "tv.apple.com": "appletv",
  "max.com": "hbomax", "53.com": "fifththird", "x.com": "x", "cash.app": "cashapp", "t-mobile.com": "tmobile",
  "marksandspencer.com": "marksandspencer", "bestbuy.com": "bestbuy", "ubereats.com": "ubereats",
};
export const brandSlug = (domain: string) => SLUG_OVERRIDES[domain] ?? domain.split(".")[0].replace(/[^a-z0-9]/g, "");

// Whether a domain is one of the list's (the route fetches nothing else).
export const isKnownBrandDomain = (domain: string) => ALLOWED.has(domain);

// The monogram: the first letter or digit of the cleaned name, and which of five tints it sits on (the same every time).
export function monogram(name: string): { initial: string; tint: number } {
  const cleaned = cleanMerchantName(name) || (name ?? "").trim();
  const initial = (cleaned.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();
  let hash = 0;
  for (const ch of cleaned.toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return { initial, tint: Math.abs(hash) % 5 };
}
