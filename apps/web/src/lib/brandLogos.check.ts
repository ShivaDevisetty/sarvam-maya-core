// npm run check:brandlogos — the brand lookup behind MerchantAvatar and /api/logos (ADR 0016).
import assert from "node:assert/strict";
import { brandDomain, brandSlug, cleanMerchantName, isKnownBrandDomain, monogram, normalizeDomain, searchBrands } from "./brandLogos";
import { mergeSuggestions, parseSuggestions, searchQuery } from "./brandSearch";
import { acceptLogo, isAllowedLogoHost, logoCandidates, logoSource, pngWidth } from "./logoProviders";

// Statement lines lose their payment rail, web suffix and reference numbers.
assert.equal(cleanMerchantName("UPI/SWIGGY/1234567890/Payment"), "SWIGGY Payment");
assert.equal(cleanMerchantName("ACH NETFLIX.COM *4471"), "NETFLIX");
assert.equal(cleanMerchantName("POS 4411 RAMESH TAILORS HYD"), "RAMESH TAILORS HYD");
assert.equal(cleanMerchantName("NEFT-ACME PVT LTD-SALARY NOV"), "ACME PVT LTD-SALARY NOV"); // hyphens inside a name stay (T-Mobile, 7-Eleven)
assert.equal(brandDomain("T-Mobile bill"), "t-mobile.com");
assert.equal(cleanMerchantName("DEBIT ZOMATO ORDER #88213"), "ZOMATO ORDER");
assert.equal(cleanMerchantName("  Netflix  "), "Netflix");
assert.equal(cleanMerchantName(""), "");

// Known brands resolve, whatever the statement wrapped around them.
assert.equal(brandDomain("UPI/SWIGGY/1234567890/Payment"), "swiggy.com");
assert.equal(brandDomain("ACH NETFLIX.COM *4471"), "netflix.com");
assert.equal(brandDomain("Netflix"), "netflix.com");
assert.equal(brandDomain("HDFC Credit Card"), "hdfcbank.com");
assert.equal(brandDomain("Bank of America checking"), "bankofamerica.com");
assert.equal(brandDomain("IMPS/AIRTEL PAYMENTS/998"), "airtel.in");
assert.equal(brandDomain("Jio recharge"), "jio.com");
assert.equal(brandDomain("SBI"), "sbi.co.in");

// Partial words and unknown names don't match: they keep the monogram and never leave the app.
assert.equal(brandDomain("Ramesh Tailors"), null);
assert.equal(brandDomain("Salary · ACME Pvt Ltd"), null);
assert.equal(brandDomain("Wise cafe"), null);
assert.equal(brandDomain("netf"), null);
assert.equal(brandDomain("Sbiscuits"), null); // "sbi" only as a whole word
assert.equal(brandDomain("x"), null);
assert.equal(brandDomain(""), null);

// The route fetches only listed domains.
assert.equal(isKnownBrandDomain("netflix.com"), true);
assert.equal(isKnownBrandDomain("evil.example.com"), false);
assert.equal(isKnownBrandDomain("netflix.com/../x"), false);

// Monograms: the first letter or digit, upper case, and the same tint every time for the same name.
assert.deepEqual(monogram("Ramesh Tailors").initial, "R");
assert.equal(monogram("POS 4411 ramesh tailors").initial, "R");
assert.equal(monogram("7-Eleven").initial, "7");
assert.equal(monogram("").initial, "?");
assert.equal(monogram("Ramesh Tailors").tint, monogram("Ramesh Tailors").tint);
assert.ok(monogram("Anything at all").tint >= 0 && monogram("Anything at all").tint < 5);


// Icon names for the icon libraries: the domain's first word, or a known exception.
assert.equal(brandSlug("netflix.com"), "netflix");
assert.equal(brandSlug("hdfcbank.com"), "hdfcbank");
assert.equal(brandSlug("aws.amazon.com"), "amazonwebservices");
assert.equal(brandSlug("sbi.co.in"), "sbi");
assert.equal(brandDomain("Regions Bank"), "regions.com");

// The five sources, in order; Logo.dev only with a key, and only the domain or icon name in each address.
const withKey = logoCandidates("netflix.com", "netflix", "pk_test");
assert.equal(withKey.length, 5);
assert.ok(withKey[0].startsWith("https://img.logo.dev/netflix.com?token=pk_test"));
assert.equal(withKey[1], "https://thesvg.org/icons/netflix/default.svg");
assert.equal(withKey[2], "https://cdn.simpleicons.org/netflix");
assert.equal(withKey[3], "https://api.companyenrich.com/logo/netflix.com");
assert.equal(withKey[4], "https://www.google.com/s2/favicons?domain=netflix.com&sz=128");
assert.deepEqual(logoCandidates("netflix.com", "netflix", ""), withKey.slice(1));
// A domain off the list skips the icon libraries (a short name could be someone else's).
assert.deepEqual(logoCandidates("swift.com", null, "").map(logoSource), ["companyenrich", "google"]);
assert.deepEqual(logoCandidates("netflix.com", "netflix", undefined), withKey.slice(1));

// Only the logo hosts, over https, may answer (redirects included).
assert.equal(isAllowedLogoHost("https://t1.gstatic.com/faviconV2?url=x"), true);
assert.equal(isAllowedLogoHost("https://cdn.simpleicons.org/netflix"), true);
assert.equal(isAllowedLogoHost("http://cdn.simpleicons.org/netflix"), false);
assert.equal(isAllowedLogoHost("https://evilgstatic.com/x"), false);
assert.equal(isAllowedLogoHost("https://169.254.169.254/latest"), false);
assert.equal(isAllowedLogoHost("not a url"), false);

// A PNG's width from its header; Google's 16px globe counts as no logo, a 128px favicon does.
const png = (w: number) => { const b = new Uint8Array(80); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0); b.set([0, 0, 0, w], 16); return b; };
assert.equal(pngWidth(png(16)), 16);
assert.equal(pngWidth(new Uint8Array(80)), null);
const google = "https://t1.gstatic.com/faviconV2?url=https://netflix.com";
assert.equal(acceptLogo("image/png", png(16), google), null);
assert.equal(acceptLogo("image/png", png(128), google), "image/png");
assert.equal(acceptLogo("image/png", png(16), "https://api.companyenrich.com/logo/x.com"), "image/png"); // small is fine elsewhere
assert.equal(acceptLogo("text/html", png(128), google), null);
assert.equal(acceptLogo("image/svg+xml; charset=utf-8", new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>'), "https://cdn.simpleicons.org/x"), "image/svg+xml");
assert.equal(acceptLogo("image/svg+xml", new TextEncoder().encode("<html><body>not an svg at all, just a page</body></html>"), "https://thesvg.org/x"), null);
assert.equal(acceptLogo("image/png", new Uint8Array(10), "https://thesvg.org/x"), null);

// The header naming the source that answered.
assert.deepEqual(withKey.map(logoSource), ["logo.dev", "thesvg", "simpleicons", "companyenrich", "google"]);
assert.equal(logoSource("https://example.com/x"), null);
assert.equal(logoSource("not a url"), null);


// Suggestions from the app's own list: "swi" finds Swiggy first, nothing for one letter, one per brand.
assert.deepEqual(searchBrands("swi")[0], { name: "Swiggy", domain: "swiggy.com" });
assert.deepEqual(searchBrands("hdf")[0], { name: "HDFC Bank", domain: "hdfcbank.com" });
assert.equal(searchBrands("bank of am")[0].domain, "bankofamerica.com");
assert.equal(searchBrands("am")[0].name.toLowerCase().startsWith("am"), true); // names starting with it come before names with a word starting with it
assert.deepEqual(searchBrands("s"), []);
assert.ok(searchBrands("goo").length <= 6);
const doms = searchBrands("zo", 6).map((s) => s.domain);
assert.equal(new Set(doms).size, doms.length);
// Two letters are enough, and every group of the list answers (shown under the brand's own name).
assert.deepEqual(searchBrands("sw")[0], { name: "Swiggy", domain: "swiggy.com" });
const top = (q: string) => searchBrands(q)[0]?.domain;
assert.equal(top("insta"), "instagram.com"); // social
assert.equal(top("valor"), "riotgames.com"); // gaming, by a short form
assert.equal(top("stea"), "store.steampowered.com");
assert.equal(top("notio"), "notion.so"); // software
assert.equal(top("tind"), "tinder.com"); // dating
assert.equal(top("headsp"), "headspace.com"); // spiritual and wellbeing
assert.equal(top("peloto"), "onepeloton.com"); // fitness
assert.equal(top("chas"), "chase.com"); // banking
assert.equal(top("flipk"), "flipkart.com"); // shopping
assert.equal(top("geic"), "geico.com"); // insurance
assert.equal(top("tesl"), "tesla.com"); // auto
assert.equal(top("mmtc"), "mmtcpamp.com"); // bullion
assert.equal(top("amex"), "americanexpress.com");
assert.equal(searchBrands("instamart")[0].name, "Swiggy"); // a short form shows the brand's name
assert.deepEqual(searchBrands("🙂🙂"), []);
// Text inside a word counts only from 4 letters: "qua" doesn't put Square Enix above the outside services' Qualtrics
// or Qualcomm, but joined names still answer to their inner word.
assert.ok(searchBrands("trip").some((s) => s.domain === "makemytrip.com"));
assert.equal(top("basket"), "bigbasket.com");
assert.equal(searchBrands("qua").some((s) => s.domain === "square-enix.com"), false);
assert.equal(top("enix"), "square-enix.com");
assert.ok(searchBrands("ban", 6).length === 6);
// Fast enough for every keystroke: after the list is compiled, a search averages well under a millisecond (typically
// a few hundredths); the bar is loose so a busy CI runner can't fail it.
searchBrands("warm up");
const t0 = performance.now();
for (let i = 0; i < 200; i++) searchBrands(["sw", "hdf", "bank of", "zo", "netf"][i % 5] + (i % 3 ? "" : "i"));
const perSearch = (performance.now() - t0) / 200;
assert.ok(perSearch < 1, `searchBrands takes ${perSearch.toFixed(3)} ms`);
// Generic words are a brand only as the whole name; two-letter names too.
assert.equal(brandDomain("Wise"), "wise.com");
assert.equal(brandDomain("Max Hospital"), null);
assert.equal(brandDomain("EE"), "ee.co.uk");
assert.equal(brandDomain("Coffee"), null);
// Distinctive brand words still match inside a statement line, as before the list moved to brands.json.
assert.equal(brandDomain("ZOOM.US 888-799-9666"), "zoom.us");
assert.equal(brandDomain("NOTION LABS INC"), "notion.so");
assert.equal(brandDomain("SHELL OIL 57444"), "shell.com");
assert.equal(brandDomain("TARGET STORE"), "target.com");
assert.equal(brandDomain("DISCOVER E-PAYMENT"), "discover.com");
assert.equal(brandDomain("Steam Purchase"), "store.steampowered.com");
assert.equal(brandDomain("WISE TRANSFER"), "wise.com");
assert.equal(brandDomain("AU SMALL FINANCE"), "aubank.in");
assert.equal(brandDomain("PAYPAL *SPOTIFY"), "spotify.com");
assert.equal(brandDomain("Booking.com"), "booking.com");
assert.equal(brandSlug("store.steampowered.com"), "steam");
assert.equal(brandSlug("canarabank.com"), "canarabank");
assert.equal(isKnownBrandDomain("swiggy.com"), true);

// Domains from suggestions or the page: plain public domains only.
assert.equal(normalizeDomain("WWW.Swiggy.com"), "swiggy.com");
assert.equal(normalizeDomain("pay.google.com"), "pay.google.com");
assert.equal(normalizeDomain("localhost"), null);
assert.equal(normalizeDomain("169.254.169.254"), null);
assert.equal(normalizeDomain("netflix.com/../x"), null);
assert.equal(normalizeDomain("netflix.com:8080"), null);
assert.equal(normalizeDomain("-bad.com"), null);
assert.equal(normalizeDomain(""), null);

// Outside answers keep only a clean name and domain; logo addresses and anything else are dropped.
assert.deepEqual(parseSuggestions([{ name: " Swiggy ", domain: "swiggy.com", logo: "https://x/logo.png?token=sk_123" }, { name: "Bad", domain: "http://evil" }, { name: "", domain: "a.com" }, null]),
  [{ name: "Swiggy", domain: "swiggy.com" }]);
assert.deepEqual(parseSuggestions({ results: [{ name: "Zomato", domain: "zomato.com" }] }), [{ name: "Zomato", domain: "zomato.com" }]);
// Logo.dev's search answers { data: [...], metadata } (docs: logo.dev/docs/brand-search); its logo_url is dropped.
assert.deepEqual(parseSuggestions({ data: [{ object: "search_result", name: "Sweetgreen", domain: "sweetgreen.com", logo_url: "https://img.logo.dev/sweetgreen.com?token=pk_x" }], metadata: { request_id: "r" } }),
  [{ name: "Sweetgreen", domain: "sweetgreen.com" }]);
assert.deepEqual(parseSuggestions({ data: [] }), []);
assert.deepEqual(parseSuggestions("nonsense"), []);
assert.deepEqual(parseSuggestions({ results: "no" }), []);
assert.deepEqual(mergeSuggestions([[{ name: "Swiggy", domain: "swiggy.com" }], [{ name: "Swiggy Inc", domain: "swiggy.com" }, { name: "SwimOutlet", domain: "swimoutlet.com" }]], 6),
  [{ name: "Swiggy", domain: "swiggy.com" }, { name: "SwimOutlet", domain: "swimoutlet.com" }]);
assert.equal(mergeSuggestions([[{ name: "A", domain: "a.com" }, { name: "B", domain: "b.com" }]], 1).length, 1);

// What's sent out: 2 to 50 characters, trimmed, no control characters.
assert.equal(searchQuery(" s "), null);
assert.equal(searchQuery(null), null);
assert.equal(searchQuery("  swi  "), "swi");
assert.equal(searchQuery("x".repeat(80))!.length, 50);
assert.equal(Array.from(searchQuery("x".repeat(49) + "🍕🍕")!).length, 50); // never half an emoji
assert.equal(searchQuery("swi\nggy"), "swi ggy");

console.log("brand logos: all checks pass");
