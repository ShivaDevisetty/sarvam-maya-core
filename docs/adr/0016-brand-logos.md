# 0016. Brand logos from a fixed list, fetched by the server

- Status: accepted
- Date: 2026-11-14

## Context

The owner wants merchants, banks and subscriptions to show their brand's logo (Netflix, Swiggy, HDFC, Chase) wherever
they're listed, on the web app and the Flutter app, with a letter monogram when there's no logo. Logo.dev serves logos
for millions of companies, on a free plan (500,000 requests a month) that needs a key. Its name search would match
almost any merchant, but only by sending what people type and import (merchant names, raw statement lines) to it, and
the app's rule is that outside services never receive people's private data.

## Decision

- Only names on a fixed list in `apps/web/src/lib/brandLogos.ts` (a few hundred brands and banks in the US, India and
  the UK, each mapped to its public web address) get a logo. `cleanMerchantName` first strips payment rails (`UPI/`,
  `NEFT-`, `ACH`, `POS`), web suffixes and reference numbers, so a statement line still finds its brand.
- The browser and the phone app ask the app's own route, `GET /api/logos` (`?domain=` from the web, `?name=` from the
  Flutter app), for signed-in accounts only (`isAuthorizedUser`). The route fetches from `img.logo.dev` with the
  server-only `NEXT_LOGO_DEV_TOKEN`, only for domains on the list, accepts only PNG, JPEG or WebP under 256 KB, and
  answers 404 for anything else; the browser keeps a logo for 30 days. Logo.dev only ever sees a brand's public address,
  never a merchant name, and the token never reaches a browser.
- `components/ui/MerchantAvatar.tsx` (web) and `lib/widgets/merchant_avatar.dart` (Flutter) show the logo in a white
  circle, or the first letter on one of the scheme's tints. A name that isn't on the list makes no request at all on
  the web, so live typing stays local. Transaction rows keep their category picture unless the merchant is a known
  brand.

## Alternatives considered

- Logo.dev's name search from the browser, as first specified: more merchants matched, but every typed and imported
  merchant name would leave the app, and the key would be public.
- No logos: the category pictures already distinguish rows, but banks, cards and bills had nothing.

## Consequences

- Unlisted merchants show a letter until someone adds them to the list (`check:brandlogos` covers the matching).
- Each new logo costs one function call and one Logo.dev request per account every 30 days, far inside both free plans.
- With no `NEXT_LOGO_DEV_TOKEN`, every avatar shows its letter and nothing else changes.
- The Flutter app gets the same logos on Net Worth's cards through the same route (its freeze was lifted for this).
