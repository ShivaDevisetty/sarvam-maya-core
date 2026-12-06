import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:material_color_utilities/material_color_utilities.dart';

import 'palettes.dart';

/// The design tokens screens use (never raw colours): Material 3 scheme roles for one accent, colour style and
/// brightness, the same mapping as the web app's `schemeVars` (apps/web/src/theme/palettes.ts, ADR 0008).
/// WCAG contrast ratio of two colours.
double contrastRatio(Color a, Color b) {
  final x = a.computeLuminance(), y = b.computeLuminance();
  return (math.max(x, y) + .05) / (math.min(x, y) + .05);
}

/// `c` moved toward black (on light backgrounds) or white (on dark) until it reaches `min` against `back`.
Color readableOn(Color c, Color back, double min) {
  final toward = back.computeLuminance() > .4 ? Colors.black : Colors.white;
  for (var step = 0; step <= 20; step++) {
    final m = Color.lerp(c, toward, step / 20)!;
    if (contrastRatio(m, back) >= min) return m;
  }
  return toward;
}

@immutable
class AppColors extends ThemeExtension<AppColors> {
  const AppColors({
    required this.bg,
    required this.surface,
    required this.surface2,
    required this.surface3,
    required this.text,
    required this.muted,
    required this.line,
    required this.accent,
    required this.onAccent,
    required this.accent2,
    required this.secondary,
    required this.onSecondary,
    required this.income,
    required this.expense,
    required this.container,
    required this.onContainer,
    required this.btnBg,
    required this.btnFg,
    required this.sbBorder,
    required this.sbBg,
    required this.sbText,
    required this.sbMuted,
    required this.sbIcon,
    required this.sbActiveBg,
    required this.sbActiveText,
    required this.sbHover,
    required this.sbDivider,
    required this.sbDanger,
    required this.navBg,
    required this.navIndicator,
    required this.shadow,
    required this.tintMint,
    required this.tintPeach,
    required this.tintPink,
    required this.tintYellow,
    required this.tintSky,
  });

  factory AppColors.from(Color accent, ColourStyle style, Brightness brightness) {
    final light = brightness == Brightness.light;
    if (style == ColourStyle.standard) return AppColors._pearl(accent, light);
    final scheme = schemeFor(accent, style, light);
    Color role(DynamicColor c) => Color(c.getArgb(scheme));
    final standard = style == ColourStyle.standard;
    final surface = role(light ? MaterialDynamicColors.surfaceContainerLowest : MaterialDynamicColors.surfaceContainer); // cards
    Color tint(Color c, double l, double d) => Color.lerp(surface, c, light ? l : d)!;
    final bg = style == ColourStyle.materialYouBlack && !light ? Colors.black : role(MaterialDynamicColors.surface);
    final text = role(MaterialDynamicColors.onSurface);
    final muted = role(MaterialDynamicColors.onSurfaceVariant);
    final border = role(MaterialDynamicColors.surfaceContainerHigh);
    // An old palette paints the sidebar in its own colours (the web app's sidebarVars): hover shades the background
    // away from the text so it keeps its contrast, and muted text, icons and Sign out use the full text colour.
    final palette = paletteAccents.where((p) => p.accent == accent).firstOrNull;
    final sb = palette == null ? null : (light ? palette.sidebarLight : palette.sidebarDark);
    final away = sb != null && sb.$2.computeLuminance() > sb.$1.computeLuminance() ? Colors.black : Colors.white;
    return AppColors(
      bg: bg,
      surface: surface,
      surface2: role(MaterialDynamicColors.surfaceContainerLow), // inputs, chips, inner panels
      surface3: role(MaterialDynamicColors.surfaceContainerHighest), // progress tracks, disabled buttons
      text: text,
      muted: muted,
      line: border,
      accent: role(MaterialDynamicColors.primary),
      onAccent: role(MaterialDynamicColors.onPrimary),
      accent2: role(MaterialDynamicColors.tertiary),
      secondary: role(MaterialDynamicColors.secondary),
      onSecondary: role(MaterialDynamicColors.onSecondary), // the add button (Fab) icon
      // Income green and spending red, HCT hue 145 / 25 (the web app's --income / --expense).
      income: light ? const Color(0xFF296B2A) : const Color(0xFF86CC7E),
      expense: light ? const Color(0xFFA73830) : const Color(0xFFFF9286),
      container: role(MaterialDynamicColors.secondaryContainer),
      onContainer: role(MaterialDynamicColors.onSecondaryContainer),
      btnBg: role(standard ? MaterialDynamicColors.secondaryContainer : MaterialDynamicColors.primaryContainer),
      btnFg: role(standard ? MaterialDynamicColors.onSecondaryContainer : MaterialDynamicColors.onPrimaryContainer),
      sbBorder: sb?.$1 ?? border,
      sbBg: sb?.$1 ?? bg,
      sbText: sb?.$2 ?? text,
      sbMuted: sb?.$2 ?? muted,
      sbIcon: sb?.$2 ?? role(MaterialDynamicColors.secondary),
      sbActiveBg: sb?.$3 ?? role(MaterialDynamicColors.secondaryContainer),
      sbActiveText: sb?.$4 ?? role(MaterialDynamicColors.onSecondaryContainer),
      sbHover: sb == null ? text.withValues(alpha: .06) : Color.lerp(sb.$1, away, .1)!,
      sbDivider: sb == null ? border : Color.lerp(sb.$1, sb.$2, .2)!,
      sbDanger: sb?.$2 ?? danger,
      navBg: role(MaterialDynamicColors.surfaceContainer),
      navIndicator: role(MaterialDynamicColors.secondaryContainer),
      // Shadows in light mode only; dark mode separates layers by tone.
      shadow: light ? const Color(0x14000000) : Colors.transparent,
      tintMint: tint(const Color(0xFF8FE3C1), .30, .18),
      tintPeach: tint(const Color(0xFFFFBB8E), .30, .16),
      tintPink: tint(const Color(0xFFFFADC6), .30, .16),
      tintYellow: tint(const Color(0xFFFFE68A), .32, .16),
      tintSky: tint(role(MaterialDynamicColors.primary), .09, .12),
    );
  }

  /// Pearl Aurora (ADR 0029), the web app's schemeVars: Pearl or Aurora Night neutrals, the accent itself (not a tonal
  /// role) as the solid button, and its soft tint for selected things, every text pair at WCAG AA.
  factory AppColors._pearl(Color accent, bool light) {
    final n = light ? pearlLight : pearlDark;
    final base = accent;
    const contrast = contrastRatio;
    const readable = readableOn;

    const nearBlack = Color(0xFF141414);
    // Aurora Night lifts the accent until it reads as text on the dark page (the web app's schemeVars does the same).
    accent = light ? base : readable(base, n.bg, 4.5);
    final onAccent = contrast(Colors.white, accent) >= contrast(nearBlack, accent) ? Colors.white : nearBlack;
    final container = Color.lerp(n.surface, accent, light ? .12 : .22)!;
    final onContainer = readable(accent, container, 4.5);
    final accentText = readable(readable(accent, n.bg, 4.5), n.surface, 4.5);
    Color tint(Color c, double l, double d) => Color.lerp(n.surface, c, light ? l : d)!;
    return AppColors(
      bg: n.bg,
      surface: n.surface,
      surface2: n.soft,
      surface3: n.soft3,
      text: n.ink,
      muted: n.muted,
      line: n.line,
      accent: accentText,
      onAccent: onAccent,
      accent2: pearlAccent2[base.toARGB32()] ?? base,
      secondary: n.ink2,
      onSecondary: n.onSolid,
      income: light ? const Color(0xFF296B2A) : const Color(0xFF86CC7E),
      expense: light ? const Color(0xFFA73830) : const Color(0xFFFF9286),
      container: container,
      onContainer: onContainer,
      btnBg: accent,
      btnFg: onAccent,
      sbBorder: n.line,
      sbBg: n.surface,
      sbText: n.ink,
      sbMuted: n.muted,
      sbIcon: n.ink2,
      sbActiveBg: container,
      sbActiveText: onContainer,
      sbHover: n.ink.withValues(alpha: .06),
      sbDivider: n.line,
      sbDanger: danger,
      navBg: n.surface,
      navIndicator: container,
      shadow: light ? const Color(0x0F172530) : Colors.transparent,
      tintMint: tint(const Color(0xFF69D8C8), .30, .18),
      tintPeach: tint(const Color(0xFFFFC76B), .30, .16),
      tintPink: tint(const Color(0xFFF4A3A6), .30, .16),
      tintYellow: tint(const Color(0xFFFFE68A), .32, .16),
      tintSky: tint(const Color(0xFF5C9CEB), .14, .14),
    );
  }

  final Color bg, surface, surface2, surface3, text, muted, line;
  final Color accent, onAccent, accent2, secondary, onSecondary, container, onContainer, income, expense;
  final Color btnBg, btnFg, sbBorder, navBg, navIndicator, shadow;
  final Color sbBg, sbText, sbMuted, sbIcon, sbActiveBg, sbActiveText, sbHover, sbDivider, sbDanger;
  final Color tintMint, tintPeach, tintPink, tintYellow, tintSky;

  /// The card shadow and the small-control shadow (the web app's --shadow and --neu-sm).
  List<BoxShadow> get cardShadow => [BoxShadow(color: shadow, blurRadius: 20, spreadRadius: 8)];
  List<BoxShadow> get sharpShadow => [BoxShadow(color: shadow, blurRadius: 2, spreadRadius: 2)];

  /// Status colours, never themed (the web app's --danger / --success / --warning).
  static const danger = Color(0xFFE5484D),
      success = Color(0xFF30A46C),
      warning = Color(0xFFF5A524);

  /// Chart colours that read on light and dark.
  static const chart = [
    Color(0xFF3B82F6),
    Color(0xFF30A46C),
    Color(0xFFF5A524),
    Color(0xFFF97316),
    Color(0xFFEC4899),
    Color(0xFF14B8A6),
    Color(0xFFE5484D),
  ];

  static Color mix(Color a, Color b, double t) => Color.lerp(a, b, t)!;

  @override
  AppColors copyWith() => this;

  @override
  AppColors lerp(AppColors? other, double t) {
    if (other == null) return this;
    Color l(Color a, Color b) => Color.lerp(a, b, t)!;
    return AppColors(
      bg: l(bg, other.bg),
      surface: l(surface, other.surface),
      surface2: l(surface2, other.surface2),
      surface3: l(surface3, other.surface3),
      text: l(text, other.text),
      muted: l(muted, other.muted),
      line: l(line, other.line),
      accent: l(accent, other.accent),
      onAccent: l(onAccent, other.onAccent),
      accent2: l(accent2, other.accent2),
      secondary: l(secondary, other.secondary),
      onSecondary: l(onSecondary, other.onSecondary),
      income: l(income, other.income),
      expense: l(expense, other.expense),
      container: l(container, other.container),
      onContainer: l(onContainer, other.onContainer),
      btnBg: l(btnBg, other.btnBg),
      btnFg: l(btnFg, other.btnFg),
      sbBorder: l(sbBorder, other.sbBorder),
      sbBg: l(sbBg, other.sbBg),
      sbText: l(sbText, other.sbText),
      sbMuted: l(sbMuted, other.sbMuted),
      sbIcon: l(sbIcon, other.sbIcon),
      sbActiveBg: l(sbActiveBg, other.sbActiveBg),
      sbActiveText: l(sbActiveText, other.sbActiveText),
      sbHover: l(sbHover, other.sbHover),
      sbDivider: l(sbDivider, other.sbDivider),
      sbDanger: l(sbDanger, other.sbDanger),
      navBg: l(navBg, other.navBg),
      navIndicator: l(navIndicator, other.navIndicator),
      shadow: l(shadow, other.shadow),
      tintMint: l(tintMint, other.tintMint),
      tintPeach: l(tintPeach, other.tintPeach),
      tintPink: l(tintPink, other.tintPink),
      tintYellow: l(tintYellow, other.tintYellow),
      tintSky: l(tintSky, other.tintSky),
    );
  }
}

extension AppColorsX on BuildContext {
  AppColors get colors => Theme.of(this).extension<AppColors>()!;
}

/// Motion for the Flutter client (ADR 0029, M14): the web app's DUR tokens (apps/web/src/lib/motion.ts; check:motion
/// compares them). Ease-out entrances; critically damped springs where a drag hands over its velocity; the light
/// overshoot only for rare moments.
abstract final class Motion {
  /// The device asks for less motion (web: prefers-reduced-motion; Android: remove animations; iOS: Reduce
  /// Motion). Every duration is then zero: the same things appear in the same order, without moving.
  // ponytail: one app-wide flag set by SarvamApp, not per-widget MediaQuery reads; fine for one window.
  static bool reduced = false;

  static Duration _d(int ms) =>
      reduced ? Duration.zero : Duration(milliseconds: ms);
  static Duration delay(int ms) => _d(ms);
  // The shared tokens, in milliseconds (the web app's DUR).
  static const pressMs = 100, iconMs = 150, tabMs = 200, routeMs = 250, popoverMs = 170, dialogMs = 230, dialogExitMs = 160, sheetMs = 280, drawerMs = 270, sharedMs = 320, staggerMs = 35;
  static Duration get press => _d(pressMs);
  static Duration get icon => _d(iconMs);
  static Duration get tab => _d(tabMs);
  static Duration get route => _d(routeMs);
  static Duration get dialog => _d(dialogMs);
  static Duration get dialogExit => _d(dialogExitMs);
  static Duration get sheet => _d(sheetMs);
  static Duration get drawer => _d(drawerMs);
  static Duration get shared => _d(sharedMs);
  /// Small changes: a popover, a switch, a collapsing card.
  static Duration get fast => _d(popoverMs);
  /// Larger moves: a sheet or panel.
  static Duration get medium => _d(sheetMs);
  /// A card opening its details (collapsing uses [fast]).
  static Duration get expand => _d(dialogMs);
  static Duration get slow => _d(600);
  static Duration get chart => _d(900);
  static const ease = Cubic(0.23, 1, 0.32, 1);
  static const standard = Cubic(0.2, 0, 0, 1);
  static const easeInOut = Curves.easeInOutCubic;
  static Duration get stagger => _d(staggerMs);
  /// Critically damped (damping = 2√stiffness): a drawer or sheet let go mid-drag keeps the finger's speed, no wobble.
  static const spring = SpringDescription(mass: 1, stiffness: 420, damping: 41);
}

/// Shape scale shared by every screen (Sarvix: 20px cards and buttons, 15px fields, round pills).
abstract final class Radii {
  static const card = 20.0;
  static const field = 15.0;
  static const chip = 16.0;
  static const pill = 999.0;
}

/// From this width the app shows Sarvix's sidebar (with Sign out); below it, the navigation bar.
const double kWideLayout = 900;

/// The kit mark's size on the launch screens (Android's splash drawable, iOS's LaunchImage) and on the first Flutter
/// screen that carries them on, so the hand-over doesn't move it (ADR 0031).
const double kLaunchMark = 128;
