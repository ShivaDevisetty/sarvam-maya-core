# 0016. Brand logos from a fixed list, fetched by the server from five sources

- Status: accepted
- Date: 2026-11-14

## Context

The owner wants merchants, banks and subscriptions to show their brand's logo (Netflix, Swiggy, HDFC, Chase) wherever
they're listed, on the web app and the Flutter app, with a letter monogram when there's no logo. Logo.dev serves logos
for millions of companies, on a free plan (500,000 requests a month) that needs a key. Its name search would match
almost any merchant, but only by sending what people type and import (merchant names, raw statement lines) to it, and
the app's rule is that outside services never receive people's private data.

## Decision

- Only names on a fixed list get a logo: `apps/web/src/data/brands.json` (since 2026-11-14 about 600 brands in 19
  groups, from social apps and banks to gaming, dating, insurance and bullion), each entry its display name, public
  web address, icon-library short name and other names (`brandLogos.ts` reads it on first use). Everyday words and
  two-letter names (Wise, Max, EE) count only as the whole name. The Flutter app has a generated copy
  (`apps/mobile/lib/data/brands.g.dart`, written by `apps/web/scripts/brands-dart.mjs`; `check:brandlogos` fails when
  it's stale). `cleanMerchantName` first strips payment rails (`UPI/`,
  `NEFT-`, `ACH`, `POS`), web suffixes and reference numbers, so a statement line still finds its brand.
- The browser and the phone app ask the app's own route, `GET /api/logos` (`?domain=` from the web, `?name=` from the
  Flutter app), for signed-in accounts only (`isAuthorizedUser`). For a brand on the list it tries five sources in
  order (`lib/logoProviders.ts`, updated 2026-11-14): Logo.dev with the server-only `NEXT_LOGO_DEV_TOKEN` (skipped
  without it), theSVG and Simple Icons (open-source SVGs, by icon name), CompanyEnrich, then Google's 128px favicon,
  whose generic 16px globe counts as no logo. Each source is asked only for the brand's domain or icon name; redirects
  are followed only to those hosts (and `gstatic.com`). It accepts PNG, JPEG, WebP or SVG under 256 KB, serves an SVG
  with a policy that runs nothing, and answers 404 when every source fails; the browser keeps a logo for 30 days. Each logo carries an
  `X-Logo-Source` header (`logo.dev`, `thesvg`, `simpleicons`, `companyenrich` or `google`), so the browser's network
  panel shows which source answered, and whether the Logo.dev key is in use. No
  outside service ever sees a merchant name, and the token never reaches a browser or the phone.
- `components/ui/MerchantAvatar.tsx` (web) and `lib/widgets/merchant_avatar.dart` (Flutter, which renders SVG logos with
  `flutter_svg`) show the logo in a white
  circle, or the first letter on one of the scheme's tints. A name that isn't on the list makes no request at all on
  the web, so live typing stays local. Transaction rows keep their category picture unless the merchant is a known
  brand.

- **Suggestions while typing (2026-11-14).** Both apps search their own copy of the brand list on every keystroke
  from two characters ("sw" → Swiggy, well under a millisecond). The list matches the start of a brand's name or of a
  word in it, and text inside a word only from four letters ("trip" → MakeMyTrip), so "qua" doesn't offer Square Enix.
  200 ms after typing stops they ask `GET /api/logos/search?q=` (signed-in accounts), and its answers are added below,
  one per domain, six rows in all. The route answers from the list first, with no outside call. When the list has
  fewer than six, it asks Logo.dev's search (only with the server-only `LOGO_DEV_SECRET_KEY`) and Clearbit's free
  suggest service in parallel, 2.5 seconds per call. Logo.dev is asked with `method=typeahead`, and with `method=match`
  only when that answered with nothing, so a suggestion can take 5 seconds. Its answer is `{ "data": [...] }`, checked
  against its docs on 2026-11-14. Only a name and a domain are kept from each answer, and the browser keeps the result
  an hour. List matches come before outside answers. For the admin only, the `X-Suggest-Sources` header names the
  sources that supplied a row (`list`, `logo.dev`, `clearbit`, or `none`).
  **The owner explicitly approved sending the typed text (2 to 50 characters) to those two services**, an exception to
  the rule above for this route only; logos still go out by domain alone. Picking a suggestion hands its domain to the
  avatar, so `/api/logos` now takes any plain public domain (`normalizeDomain`: no paths, ports, addresses or
  `localhost`), still only to the logo sources. theSVG and Simple Icons go by short name, so they're asked only about
  listed brands (swift.com is not the Swift language). The web's `BrandAutocompleteInput` is on Spending's add form;
  Flutter's `BrandAutocompleteField` is ready for an add-transaction sheet, which the phone app doesn't have yet.

## Alternatives considered

- Logo.dev's name search from the browser, as first specified: more merchants matched, but every typed and imported
  merchant name would leave the app, and the key would be public.
- The five-source chain run in each browser and phone (a later spec): the key would have to be public, and each
  viewer's address would reach five companies; the server runs the same chain instead.
- No logos: the category pictures already distinguish rows, but banks, cards and bills had nothing.

## Consequences

- Unlisted merchants show a letter until someone adds them to the list (`check:brandlogos` covers the matching).
- A brand picked from Clearbit's suggestions shows its logo on the add form, but the domain isn't stored with the
  transaction, so lists show it by name (its letter, unless the name is on the brand list).
- Each new logo costs one function call and up to five source requests per account every 30 days; the four keyless
  sources carry no quota of their own beyond fair use.
- With no `NEXT_LOGO_DEV_TOKEN`, the chain starts at theSVG; a brand none of the five knows shows its letter.
- The Flutter app gets the same logos on Net Worth's cards and Home's subscriptions through the same route (its freeze
  was lifted for this), and adds the `flutter_svg` package for the SVG sources.
