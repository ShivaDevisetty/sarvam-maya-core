# 0031. Branded launch screens and four logo motion concepts

- Status: accepted (launch screens); concepts proposed, one to be chosen by the owner
- Date: 2026-12-06

## Context

The phone app's native launch screens were Flutter's defaults: white on iOS, Material's grey with the launcher icon on
Android 12+, plain white on older Android, then a spinner. The owner supplied a logo motion kit
(`D:\Integrate Design Skills\10_SARVIX_Logo_Motion_Kit`) with four concepts as references only: its GIFs turned out to
be one still storyboard picture cut into 16 tiles, and its vector sketch draws an invented mark. Brand Kit V3.2's mark is
raster artwork (its SVG is a traced approximation), so no exact vector paths exist to animate.

## Decision

1. **Launch screens:** the page colour (Pearl `#F7FAFC`, Aurora Night `#0E161B`, by the phone's light or dark setting)
   with the kit mark at 128 dp/pt in the centre, on Android 12+ (`values-v31` splash theme, `splash_icon` = the mark at
   128 of a 288 square), older Android (`launch_background`) and iOS (`LaunchImage`, `LaunchBackground` light/dark). The
   window behind Flutter is the plain page colour, so nothing branded can flash on resume or rotation.
2. **Hand-over:** Flutter's first screen (`_Checking` in `lib/main.dart`, `kLaunchMark`) shows the same picture, and its
   first frame is held (`deferFirstFrame`) until the logo is decoded, at most 500 ms. Nothing waits on the network; the
   spinner joins after 800 ms on screen; the existing 600 ms crossfade leads into sign-in or Home. No replay on resume.
3. **Motion concepts:** all four are built on the kit mark's own seven colour segments, cut from the kit file by
   `apps/web/scripts/make-logo-layers.mjs`. Every pixel lands in exactly one layer unchanged, so the layers at rest are
   the kit file (the script and `test/logo_motion_test.dart` both check it). One timeline (`motion.json`: 3.2 s, skip
   after 1 s, pieces at rest by 2.4 s, lockup from 2.3 to 2.9 s) drives Flutter (`lib/widgets/logo_motion.dart`, CustomPainter)
   and the web preview (`docs/logo-motion/index.html`, canvas). Previews only: Appearance › Startup motion in debug
   builds, and the web page. The web app's own startup screen (`AppSplash`, ADR 0029) is unchanged.
4. **Recommendation, for the owner to confirm:** Precision Assembly for the production startup. Every frame shows only the
   real pieces (no invented shapes), the hidden S appears where they meet, it reads in under 1.5 s, and it draws with
   image transforms and opacity alone, so it is the cheapest on slow phones. Continuum Flow tells the product story best
   (modules into one mark) and suits a rarer moment such as first launch or onboarding.

## Alternatives considered

- Redraw the mark as vector paths to animate: rejected, the kit's SVG is an approximation and the owner's rule is "never
  redraw the logo".
- Play the kit's GIF storyboards: they are single stills cut into tiles, not motion, and carry invented geometry.
- `flutter_native_splash` (package): unnecessary; the platform files are small and written by hand.
- Window background with the mark behind Flutter (tried): it removed nothing the first-frame hold doesn't, and could show
  the logo on resume or rotation.

## Consequences

- The seven segment PNGs and `motion.json` (about 0.2 MB) ship in every build, so a chosen concept needs no new assets.
- Activating a concept is a separate, owner-approved change: wire `LogoMotionFrame` into `_Checking` (Flutter) and,
  if wanted, `AppSplash` (web), keeping reduced motion = the finished mark and skip after 1 s.
- iOS launch files are written by hand and can't be built or seen here (no Mac); they need a look on an iPhone build.
- Re-run `node scripts/make-logo-layers.mjs` (from `apps/web`) if the kit mark ever changes; it refuses any other file.
