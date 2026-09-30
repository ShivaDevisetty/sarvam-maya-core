# Free resources

A short, checked list drawn from [public-apis](https://github.com/public-apis/public-apis) and [free-for-dev](https://github.com/ripienaar/free-for-dev) (READMEs read 2026-09-18). Free tiers and terms change, so re-check a service's own page before depending on it.

Rules from `CLAUDE.md`: free only, no key where possible, call from the server, never send Vault data or private personal data, and prefer what's already self-hosted here.

## APIs the modules could use

Columns are Auth / HTTPS / CORS as listed in public-apis. CORS "No" means server-side calls only.

| Module | API | Auth | HTTPS | CORS | Notes |
|---|---|---|---|---|---|
| Dashboard (weather) | [Open-Meteo](https://open-meteo.com/) | No | Yes | Yes | Non-commercial use. Checked: returns current temperature for a lat/lon. |
| Finance (currency) | [Frankfurter](https://www.frankfurter.app/docs) | No | Yes | Yes | Checked: returns USD to INR. The old domain redirects, so use the URL its docs give. |
| Finance (currency, alt) | [Currency-api](https://github.com/fawazahmed0/currency-api#readme) | No | Yes | Yes | 150+ currencies, no rate limits. |
| Travel (geocoding) | [Nominatim](https://nominatim.org/release-docs/latest/api/Overview/) | No | Yes | Yes | Has a usage policy (identify your app, about 1 request/second). Cache results. |
| Travel (countries) | [REST Countries](https://restcountries.com) | No | Yes | Yes | Country facts for trips. |
| Travel (airports) | [airportsapi](https://airport-web.appspot.com/api/docs/) | No | Yes | Unknown | Airport name and website by ICAO code. |
| Visa/Immigration | [Can I enter](https://canienter.com) | No | Yes | Yes | Entry requirements by passport, for lookup only. It doesn't track your own visa dates. |
| Calendar / Family (holidays) | [Nager.Date](https://date.nager.at) | No | Yes | No | **Checked: India is not in its country list.** Fine for other countries, no use for Indian holidays. |

Nothing suitable found in these lists for Banking, Subscriptions or Bills (personal bank data isn't something to send to a public API anyway). Those modules will be manual entry or file import.

## Hosted services worth knowing (self-hosted first)

| Need | Option | Free tier (per free-for-dev) | Tradeoff |
|---|---|---|---|
| Reach the Pi remotely | [Cloudflare Tunnel](https://www.cloudflare.com/products/tunnel/) | Free tunnel to a local HTTP port | Traffic passes through Cloudflare. Weigh that for a dashboard holding personal data. |
| Reach the Pi remotely (alt) | [Tailscale](https://tailscale.com/) | Personal plan: 100 devices, 3 users | WireGuard VPN, so nothing is exposed publicly. Generally the safer fit here. |
| Off-site backups | [Backblaze B2](https://www.backblaze.com/b2/) | 10 GB free | Encrypt before upload. Never upload unencrypted Vault or database dumps. |
| Cron/backup job monitoring | [healthchecks.io](https://healthchecks.io) | 20 checks | Only sends a ping, no personal data. |
| CI | GitHub Actions | Free for the repo | Already the natural home for `.github/`. |

Already covered locally: push notifications (ntfy), reverse proxy (Caddy), password vault (Vaultwarden).

## Design Systems & UI Craft
- [**Awesome Design MD**](https://github.com/VoltAgent/awesome-design-md) — Curated collection of production `DESIGN.md` tokens (Linear, Stripe, Apple, Raycast, Revolut, Airbnb, Notion) stored in `docs/design-systems/` to guide module-level craftsmanship, telemetry widgets, and tactile interactions.
