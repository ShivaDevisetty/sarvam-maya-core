import 'package:flutter/material.dart';
import 'package:material_color_utilities/material_color_utilities.dart';

import 'palettes.dart';

/// The design tokens screens use (never raw colours): Material 3 scheme roles for one accent, colour style and
/// brightness, the same mapping as the web app's `schemeVars` (apps/web/src/theme/palettes.ts, ADR 0008).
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

  /// Chart colours that read on light and dark (the web app's Grafana kit `G`).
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

/// Motion for the Flutter client: 6/10. Smooth ease-out entrances and transitions, no bounce, springs or elastic
/// curves (Sarvix's own motion is ease-out: 250 ms switches, a 200 ms press that shrinks to 95%).
abstract final class Motion {
  /// The device asks for less motion (web: prefers-reduced-motion; Android: remove animations; iOS: Reduce
  /// Motion). Every duration is then zero: the same things appear in the same order, without moving.
  // ponytail: one app-wide flag set by SarvamApp, not per-widget MediaQuery reads; fine for one window.
  static bool reduced = false;

  static Duration _d(int ms) =>
      reduced ? Duration.zero : Duration(milliseconds: ms);
  static Duration delay(int ms) => _d(ms);
  static Duration get fast => _d(180);
  static Duration get medium => _d(320);
  /// A card opening its details (collapsing uses [fast]).
  static Duration get expand => _d(220);
  static Duration get slow => _d(600);
  static Duration get chart => _d(900);
  static const ease = Curves.easeOutCubic;
  static const easeInOut = Curves.easeInOutCubic;
  static Duration get stagger => _d(60);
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
