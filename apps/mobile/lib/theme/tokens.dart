import 'package:flutter/material.dart';
import 'package:flutter/physics.dart';

import 'palettes.dart';

/// The design tokens screens use (never raw colours), derived from a palette the same way the web app's
/// `globals.css` does with `color-mix` (Color.lerp is a close sRGB stand-in for oklab here).
@immutable
class AppColors extends ThemeExtension<AppColors> {
  const AppColors({
    required this.bg,
    required this.surface,
    required this.surface2,
    required this.text,
    required this.muted,
    required this.line,
    required this.accent,
    required this.onAccent,
    required this.accent2,
    required this.accentSoft,
    required this.sbBg,
    required this.sbText,
    required this.sbMuted,
    required this.sbActiveBg,
    required this.sbActiveText,
    required this.tintMint,
    required this.tintPeach,
    required this.tintPink,
    required this.tintYellow,
    required this.tintSky,
  });

  factory AppColors.from(Palette palette, Brightness brightness) {
    final dark = brightness == Brightness.dark;
    final m = dark ? palette.dark : palette.light;
    final main = m.main, sb = m.sidebar;
    final surface = dark
        ? mix(main.bg, Colors.white, .06)
        : mix(main.bg, Colors.white, .55);
    Color tint(Color c, double light, double darkAmount) =>
        mix(surface, c, dark ? darkAmount : light);
    return AppColors(
      bg: main.bg,
      surface: surface,
      surface2: mix(main.bg, const Color(0xFF000000), dark ? .16 : .04),
      text: main.text,
      muted: mix(main.bg, main.text, .62),
      line: main.text.withValues(alpha: dark ? .14 : .12),
      accent: main.accent,
      onAccent: main.onAccent,
      accent2: main.accent2 ?? main.accent,
      accentSoft: mix(main.bg, main.accent, .16),
      sbBg: sb.bg,
      sbText: sb.text,
      sbMuted: mix(sb.bg, sb.text, .7),
      sbActiveBg: sb.accent,
      sbActiveText: sb.onAccent,
      tintMint: tint(const Color(0xFF8FE3C1), .30, .18),
      tintPeach: tint(const Color(0xFFFFBB8E), .30, .16),
      tintPink: tint(const Color(0xFFFFADC6), .30, .16),
      tintYellow: tint(const Color(0xFFFFE68A), .32, .16),
      tintSky: tint(main.accent, .09, .12),
    );
  }

  final Color bg,
      surface,
      surface2,
      text,
      muted,
      line,
      accent,
      onAccent,
      accent2,
      accentSoft;
  final Color sbBg, sbText, sbMuted, sbActiveBg, sbActiveText;
  final Color tintMint, tintPeach, tintPink, tintYellow, tintSky;

  /// Status colours, never themed (the web app's --danger / --success / --warning).
  static const danger = Color(0xFFE5484D),
      success = Color(0xFF30A46C),
      warning = Color(0xFFF5A524);

  /// Chart colours that read on light and dark (the web app's Grafana kit `G`; no purple).
  static const chart = [
    Color(0xFF3B82F6),
    Color(0xFF30A46C),
    Color(0xFFF5A524),
    Color(0xFFF97316),
    Color(0xFFEC4899),
    Color(0xFF14B8A6),
    Color(0xFFE5484D),
  ];

  /// The sidebar's active pill: the only orange in the UI.
  static const pill = Color(0xFFFF9500);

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
      text: l(text, other.text),
      muted: l(muted, other.muted),
      line: l(line, other.line),
      accent: l(accent, other.accent),
      onAccent: l(onAccent, other.onAccent),
      accent2: l(accent2, other.accent2),
      accentSoft: l(accentSoft, other.accentSoft),
      sbBg: l(sbBg, other.sbBg),
      sbText: l(sbText, other.sbText),
      sbMuted: l(sbMuted, other.sbMuted),
      sbActiveBg: l(sbActiveBg, other.sbActiveBg),
      sbActiveText: l(sbActiveText, other.sbActiveText),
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

/// Motion for the Flutter client: 6/10. Smooth ease-out entrances and transitions, no bounce or elastic curves;
/// the sidebar pill uses a nearly critically damped spring, as on the web.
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
  static const pillSpring = SpringCurve();
}

/// A spring with damping ratio 0.92 sampled as a curve: settles fast with at most a hair of overshoot.
class SpringCurve extends Curve {
  const SpringCurve();
  static final _sim = SpringSimulation(
    SpringDescription.withDampingRatio(mass: 1, stiffness: 260, ratio: .92),
    0,
    1,
    0,
  );
  static const _seconds = .55;

  @override
  double transformInternal(double t) =>
      t >= 1 ? 1 : _sim.x(t * _seconds) / _sim.x(_seconds);
}

/// Shape and spacing scale shared by every screen.
abstract final class Radii {
  static const card = 24.0;
  static const chip = 16.0;
  static const pill = 999.0;
}
