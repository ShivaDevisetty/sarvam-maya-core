# Free resources

A short, checked list drawn from [public-apis](https://github.com/public-apis/public-apis) and [free-for-dev](https://github.com/ripienaar/free-for-dev) (READMEs read 2026-09-18). Free tiers and terms change, so re-check a service's own page before depending on it.

Rules from `CLAUDE.md`: free only, no key where possible, call from the server, never send passwords or private personal data, and prefer what the app already uses (Vercel, Neon, Google Drive, Native Vault).

## APIs the modules could use

Columns are Auth / HTTPS / CORS as listed in public-apis. CORS "No" means server-side calls only.

| Module | API | Auth | HTTPS | CORS | Notes |
|---|---|---|---|---|---|
| Dashboard (weather) | [Open-Meteo](https://open-meteo.com/) | No | Yes | Yes | Non-commercial use. Checked: returns current temperature for a lat/lon. |
| Finance (currency) | [Frankfurter](https://frankfurter.dev) | No | Yes | Yes | **In use** for net worth (`apps/web/src/lib/fx.ts`, `api.frankfurter.dev/v1/latest?base=USD`); the last rates are stored in the database for when it's unreachable. |
| Finance (currency, alt) | [Currency-api](https://github.com/fawazahmed0/currency-api#readme) | No | Yes | Yes | **In use** (`lib/fx.ts`), for the currencies Frankfurter lacks. 150+ currencies, no rate limits, through jsDelivr. |
| Vault (breach check) | [Pwned Passwords](https://haveibeenpwned.com/API/v3#PwnedPasswords) | No | Yes | Yes | **In use** from the browser. Sends only the first 5 characters of the SHA-1 hash. |
| Spending, Net Worth (brand logos) | [Logo.dev](https://www.logo.dev/) | **Free key** (`NEXT_LOGO_DEV_TOKEN`) | Yes | n/a (server) | **In use** (ADR 0016), first of five sources, from the server only (`/api/logos`), for brands on the fixed list in `lib/brandLogos.ts`: it receives a brand's public domain, never a merchant name. Free plan: 500,000 requests a month; the browser keeps each logo 30 days. |
| Brand suggestions (typing a merchant) | Logo.dev search (with `LOGO_DEV_SECRET_KEY`), [Clearbit Autocomplete](https://clearbit.com) (`autocomplete.clearbit.com`, no key) | Logo.dev: free key; Clearbit: No | Yes | n/a (server) | **In use** (ADR 0016) by `/api/logos/search`, after the app's own brand list. These two receive what someone has typed (2 to 50 characters), which the owner approved on 2026-11-14; only names and domains are kept from their answers. Clearbit's suggestions are unfiltered (any company), so the app's list always comes first. Checked 2026-11-14: Clearbit answers; theSVG's search answers with a web page, so it isn't used for suggestions. |
| Brand logos (fallbacks) | [theSVG](https://thesvg.org), [Simple Icons](https://simpleicons.org) (CC0 SVGs), [CompanyEnrich](https://companyenrich.com) logo API, Google's favicon service | No | Yes | n/a (server) | **In use** (ADR 0016), tried in that order after Logo.dev, by the same route with the same rule: only a listed brand's domain or icon name. Brand logos are trademarks, shown only beside that brand's own transactions. |
| Travel (geocoding) | [Nominatim](https://nominatim.org/release-docs/latest/api/Overview/) | No | Yes | Yes | Has a usage policy (identify your app, about 1 request/second). Cache results. |
| Travel (countries) | [REST Countries](https://restcountries.com) | **Now needs a key** | Yes | Yes | Checked 2026-10-01: v3.1 is retired and v5 needs an API key. Trips uses its source data instead, bundled: [mledoze/countries](https://github.com/mledoze/countries) (npm `world-countries`, ODbL). |
| Travel (airports) | [airportsapi](https://airport-web.appspot.com/api/docs/) | No | Yes | Unknown | Airport name and website by ICAO code. |
| Visa/Immigration | [Can I enter](https://canienter.com) | No | Yes | Yes | Entry requirements by passport, for lookup only. It doesn't track your own visa dates. |
| Calendar / Family (holidays) | [Nager.Date](https://date.nager.at) | No | Yes | No | **In use** for US holidays (`/api/holidays`). India is not in its country list. |
| Calendar (India holidays) | [Google Calendar](https://developers.google.com/google-apps/calendar/) public holiday feed | No (public iCal) | Yes | No | **In use** for India holidays: `en.indian#holiday@group.v.calendar.google.com/public/basic.ics`, parsed server-side, cached a day. Marks each day "Public holiday" or "Observance". |

Nothing suitable found in these lists for Banking, Subscriptions or Bills (personal bank data isn't something to send to a public API anyway). Those modules will be manual entry or file import.

## Hosted services worth knowing

| Need | Option | Free tier (per free-for-dev) | Tradeoff |
|---|---|---|---|
| Hosting | [Vercel](https://vercel.com) Hobby | Personal, non-commercial | **In use** (ADR 0005). 4.5 MB body and 300 s per function, cron once a day. |
| Database | [Neon](https://neon.com) | Free plan | **In use**. 1 GB of storage per project, 100 compute-hours a month, pauses after 5 minutes idle (checked 10 November 2026). |
| Files | Google Drive API | Free with a Google account | **In use** (`drive.file` scope). Files are not encrypted by the app. |
| Passwords | Native Vault (`/vault`) | Built in | **In use**; CyberArk-style vault, encrypted on the server with AES-256-GCM, with a password generator and encrypted backups. |
| Older Fitness files (read-only) | [Cloudflare R2](https://developers.cloudflare.com/r2/) | 10 GB, no egress fees | **Optional** (`lib/storage.ts`, `docs/deploy.md` §3b). Read-only since 2026-11-06: new files go to each account's own Drive (ADR 0012). |
| Off-site backups (extra) | [Backblaze B2](https://www.backblaze.com/b2/) | 10 GB free | Encrypt before upload. The weekly database dump already goes to Drive encrypted. |
| Cron/backup job monitoring | [healthchecks.io](https://healthchecks.io) | 20 checks | Only sends a ping, no personal data. |
| CI | GitHub Actions | Free for the repo | Already the natural home for `.github/`. |

Not used any more: ntfy, Caddy and Tailscale (ADR 0005), and Vaultwarden (replaced by the native Vault, ADR 0012).
