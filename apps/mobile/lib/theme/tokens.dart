import 'package:flutter/material.dart';

import 'palettes.dart';

/// The design tokens screens use (never raw colours): Cashew's colours for one accent, colour style and brightness,
/// the same values as the web app's `schemeVars` (apps/web/src/theme/palettes.ts, ADR 0008).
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
    final you = style != ColourStyle.standard;
    final s = SeedColours.of(accent, light);
    Color pastel(Color c, double a) => light ? lighten(c, a) : darken(c, a); // dynamicPastel
    final surface = light
        ? (you ? lighten(accent, .92) : Colors.white)
        : (you ? darken(accent, .8) : const Color(0xFF242424)); // lightDarkAccentHeavyLight
    final well = light
        ? (you ? lighten(accent, .6) : const Color(0xFFF7F7F7))
        : (you ? darken(accent, .83) : const Color(0xFF161616)); // lightDarkAccent
    Color tint(Color c, double l, double d) => Color.lerp(surface, c, light ? l : d)!;
    final bg = light
        ? (you ? lighten(accent, .91) : Colors.white)
        : (style == ColourStyle.materialYou ? darken(accent, .92) : Colors.black);
    final text = light ? Colors.black : Colors.white;
    final muted = light ? Colors.black.withValues(alpha: .7) : Colors.white.withValues(alpha: .65);
    final sbBorder = you ? (light ? s.secondaryContainer : darken(s.secondaryContainer, .6)) : well;
    // An old palette paints the sidebar in its own colours (the web app's sidebarVars): hover shades the background
    // away from the text so it keeps its contrast, and muted text, icons and Sign out use the full text colour.
    final palette = paletteAccents.where((p) => p.accent == accent).firstOrNull;
    final sb = palette == null ? null : (light ? palette.sidebarLight : palette.sidebarDark);
    final away = sb != null && sb.$2.computeLuminance() > sb.$1.computeLuminance() ? Colors.black : Colors.white;
    return AppColors(
      bg: bg,
      surface: surface,
      surface2: well,
      surface3: light ? const Color(0xFFEBEBEB) : const Color(0xFF444444),
      text: text,
      // Cashew's "increase text contrast" shade of textLight, so small muted text passes WCAG AA.
      muted: muted,
      line: light
          ? (you ? Colors.black.withValues(alpha: .06) : const Color(0xFFF0F0F0))
          : (you ? Colors.white.withValues(alpha: .075) : const Color(0x6F363636)),
      accent: s.primary,
      onAccent: s.onPrimary,
      accent2: s.tertiary,
      secondary: s.secondary,
      onSecondary: s.onSecondary, // the add button (Fab) icon
      // Cashew's incomeAmount / expenseAmount, deepened in light mode for WCAG AA (the web app's --income / --expense).
      income: light ? const Color(0xFF3B7D30) : const Color(0xFF62CA77),
      expense: light ? const Color(0xFFB03E3E) : const Color(0xFFDA7272),
      container: s.secondaryContainer,
      onContainer: s.onSecondaryContainer,
      btnBg: you ? pastel(s.primary, .15) : s.secondaryContainer,
      btnFg: you ? pastel(s.onPrimary, .2) : s.onSecondaryContainer,
      sbBorder: sb?.$1 ?? sbBorder,
      sbBg: sb?.$1 ?? bg,
      sbText: sb?.$2 ?? text,
      sbMuted: sb?.$2 ?? muted,
      sbIcon: sb?.$2 ?? s.secondary,
      sbActiveBg: sb?.$3 ?? s.secondaryContainer,
      sbActiveText: sb?.$4 ?? s.onSecondaryContainer,
      sbHover: sb == null ? text.withValues(alpha: .06) : Color.lerp(sb.$1, away, .1)!,
      sbDivider: sb == null ? sbBorder : Color.lerp(sb.$1, sb.$2, .2)!,
      sbDanger: sb?.$2 ?? danger,
      navBg: you
          ? (light ? lighten(s.secondaryContainer, .4) : darken(s.secondaryContainer, .45))
          : well,
      navIndicator: you ? pastel(s.primary, .6) : s.secondaryContainer,
      shadow: !light && you
          ? Colors.transparent
          : (light ? const Color(0x1E5A5A5A) : const Color(0x1E747474)), // shadowColorLight, alpha 30
      tintMint: tint(const Color(0xFF8FE3C1), .30, .18),
      tintPeach: tint(const Color(0xFFFFBB8E), .30, .16),
      tintPink: tint(const Color(0xFFFFADC6), .30, .16),
      tintYellow: tint(const Color(0xFFFFE68A), .32, .16),
      tintSky: tint(s.primary, .09, .12),
    );
  }

  final Color bg, surface, surface2, surface3, text, muted, line;
  final Color accent, onAccent, accent2, secondary, onSecondary, container, onContainer, income, expense;
  final Color btnBg, btnFg, sbBorder, navBg, navIndicator, shadow;
  final Color sbBg, sbText, sbMuted, sbIcon, sbActiveBg, sbActiveText, sbHover, sbDivider, sbDanger;
  final Color tintMint, tintPeach, tintPink, tintYellow, tintSky;

  /// Cashew's card shadow (boxShadowGeneral) and small-control shadow (boxShadowSharp).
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
/// curves (Cashew's own motion is ease-out: 250 ms switches, a 200 ms press that shrinks to 95%).
abstract final class Motion {
  /// The device asks for less motion (web: prefers-reduced-motion; Android: remove animations; iOS: Reduce
  /// Motion). Every duration is then zero: the same things appear in the same order, without moving.
  // ponytail: one app-wide flag set by SarvamApp, not per-widget MediaQuery reads; fine for one window.
  static bool reduced = false;

  static Duration _d(int ms) =>
      reduced ? Duration.zero : Duration(milliseconds: ms);
  static Duration get fast => _d(180);
  static Duration get medium => _d(320);
  static Duration get slow => _d(600);
  static Duration get chart => _d(900);
  static const ease = Curves.easeOutCubic;
  static const easeInOut = Curves.easeInOutCubic;
  static Duration get stagger => _d(60);
}

/// Shape scale shared by every screen (Cashew: 20px cards and buttons, 15px fields, round pills).
abstract final class Radii {
  static const card = 20.0;
  static const field = 15.0;
  static const chip = 16.0;
  static const pill = 999.0;
}
