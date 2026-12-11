# Brand Kit V3.2: where each asset goes

The kit (`D:\Integrate Design Skills\08_SARVIX-CORE-Brand-Kit-V3.2\08_SARVIX-CORE-Brand-Kit-V3.2 (2).zip`) is the only
source of the SARVIX CORE logo. Use its files unchanged or only resized; never redraw, recolour or recompose the mark,
and keep the hidden S in the centre (the X belongs only in the wordmark). This folder keeps, byte for byte, the kit
files the apps don't show yet, with the kit's own READMEs; the files in use live where the apps load them (below).
Reviewed 6 Dec 2026 (all 81 files): https://claude.ai/artifact/H3GEEni7wui9cmDaGDDdEh

## In use

| Place | Kit file | Repository file |
|---|---|---|
| Web in-app mark (header, rail, sign-in, startup, About, realm map) | `02-png/logo-transparent-256.png`, `-512.png` | `apps/web/public/brand/v3/mark-256.png`, `mark-512.png` |
| Web wordmark and horizontal lockups | `07-in-app-branding/wordmark-light.svg`, `wordmark-dark.svg`, `lockup-horizontal-*-transparent.png` | `apps/web/public/brand/v3/` |
| Web favicon, app icon, apple-touch, PWA icons (any and maskable), system notification icon; never inside a page (they sit on a white square: in-app logos use the transparent mark) | `04-web-desktop/favicon.ico`, `icon-*.png`, `apple-touch-icon.png`, `maskable-512.png` | `apps/web/src/app/favicon.ico`, `app/icon.png`, `public/icons/`, `public/icon-192.png` |
| Web manifest colours | `04-web-desktop/manifest-icons.json` (`background_color #FFFFFF`) | `apps/web/src/app/manifest.ts` (theme colour stays Pearl `#F7FAFC`) |
| Shared-link previews (Open Graph, Twitter) | `04-web-desktop/icon-512.png` | `/icons/icon-512.png` from `app/layout.tsx` |
| Push-notification badge (Android draws its alpha only) | `03-app-icons/android-adaptive/.../drawable-xxxhdpi/sarvix_monochrome.png`, trimmed, white, 96 px | `apps/web/public/badge.png` |
| iPhone launch images of the installed web app | `02-png/logo-transparent-512.png` on Pearl / Aurora Night | `apps/web/public/splash/` (`scripts/make-splash.mjs`) |
| Flutter mark (sign-in panel, launch hold, licences page) and wordmarks | `02-png/logo-transparent-512.png`, `07-in-app-branding/wordmark-*-2028.png` | `apps/mobile/assets/images/sarvix-logo.png`, `assets/brand/` |
| Startup motion concepts (previews, ADR 0031) | `02-png/logo-transparent-512.png`, cut into its seven segments | `apps/mobile/assets/brand/motion/` (`scripts/make-logo-layers.mjs`) |
| Android launcher (adaptive, themed, legacy) | `03-app-icons/android-adaptive/res/` | `apps/mobile/android/app/src/main/res/` (`sarvix_*`, `mipmap-*`) |
| Android and iOS launch screens | `02-png/logo-transparent-512.png` at 128 dp/pt | `res/drawable-*/splash_mark.png`, `splash_icon.png`; `ios/Runner/Assets.xcassets/LaunchImage.imageset/` |
| iOS app icon | `03-app-icons/ios/AppIcon-1024.png` (and resizes) | `ios/Runner/Assets.xcassets/AppIcon.appiconset/` |
| Flutter web build | `04-web-desktop/icon-192.png`, `icon-512.png`, `maskable-512.png`, `icon-32.png`, `apple-touch-icon.png` | `apps/mobile/web/icons/`, `web/favicon.png` |
| Google Play listing icon | `03-app-icons/google-play/play-store-512.png` | `apps/mobile/fastlane/metadata/android/en-US/images/icon.png` |

## Kept here for later

| File | Good for | Not for, and why |
|---|---|---|
| `07-in-app-branding/lockup-stacked-*-transparent.png` | A centred brand moment with room above and below (store graphics, an onboarding or empty page, printed material) | Headers and bars: use the horizontal lockup. The opaque `lockup-stacked-dark.png` sits on `#111827`, not Aurora Night: on the app's own background use the transparent file |
| `05-variants/logo-monochrome-black.*` | Printing, faxes, stamps, one-colour engraving, a light page that must be one colour | Any in-app place that can show colour |
| `05-variants/logo-monochrome-white.*` | One-colour marks on dark or photographic backgrounds | The notification badge (it uses the Android monochrome layer, which keeps the white slits) |
| `05-variants/logo-flat-2d.*` | Flat print processes, embroidery, a style that needs no gradients | In-app use: the gradients are part of the mark |
| `01-master/logo-traced.svg` | A scalable stand-in where a raster can't be used and the mark is small (it is a traced approximation, about 97 % of the master's outline, with seams visible when large) | Anything shown large; never as a source for a "corrected" vector |
| `06-3d/logo-3d-concept.png` | Marketing, a store feature graphic, a splash in a future launch campaign | Launcher, favicon or in-app mark: it is a rendered concept, opaque, not the mark |
| `04-web-desktop/app.ico`, `app.icns` | A future Windows or macOS app (16 to 256 px; ic07 to ic14) | Today: the Flutter app has no desktop platforms |

The variants and the trace are derived from the traced outline (97.5 to 98 % of the master's silhouette, the thin
white slits partly filled), so prefer the raster files whenever both would do. The 2048 and 4096 masters stay in the kit
(the 4096 are upscaled); nothing in the apps needs them.
