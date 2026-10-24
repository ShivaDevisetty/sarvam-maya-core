import 'package:flutter/material.dart';

import 'palettes.dart';
import 'tokens.dart';

/// Which palette and mode the user picked (Settings › Appearance). A prototype keeps it in memory only.
class AppearanceSettings extends ChangeNotifier {
  Palette _palette = palettes.first;
  ThemeMode _mode = ThemeMode.light;

  Palette get palette => _palette;
  ThemeMode get mode => _mode;

  void setPalette(Palette p) {
    if (p.id == _palette.id) return;
    _palette = p;
    notifyListeners();
  }

  void setMode(ThemeMode m) {
    if (m == _mode) return;
    _mode = m;
    notifyListeners();
  }
}

ThemeData buildTheme(Palette palette, Brightness brightness) {
  final c = AppColors.from(palette, brightness);
  final scheme =
      ColorScheme.fromSeed(
        seedColor: c.accent,
        brightness: brightness,
      ).copyWith(
        primary: c.accent,
        onPrimary: c.onAccent,
        surface: c.surface,
        onSurface: c.text,
        outline: c.line,
      );
  return ThemeData(
    useMaterial3: true,
    brightness: brightness,
    colorScheme: scheme,
    scaffoldBackgroundColor: c.bg,
    extensions: [c],
    splashFactory: InkSparkle.splashFactory,
    textTheme: _text(c),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: c.surface2,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(Radii.chip),
        borderSide: BorderSide(color: c.line),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(Radii.chip),
        borderSide: BorderSide(color: c.line),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(Radii.chip),
        borderSide: BorderSide(color: c.accent, width: 1.6),
      ),
      labelStyle: TextStyle(color: c.muted),
      hintStyle: TextStyle(color: c.muted),
    ),
  );
}

TextTheme _text(AppColors c) {
  TextStyle s(double size, FontWeight w, [Color? color]) => TextStyle(
    fontSize: size,
    fontWeight: w,
    color: color ?? c.text,
    height: 1.25,
    letterSpacing: -.1,
  );
  return TextTheme(
    displaySmall: s(34, FontWeight.w800),
    headlineSmall: s(26, FontWeight.w800),
    titleLarge: s(20, FontWeight.w700),
    titleMedium: s(16, FontWeight.w700),
    bodyLarge: s(15, FontWeight.w500),
    bodyMedium: s(14, FontWeight.w400),
    bodySmall: s(12, FontWeight.w400, c.muted),
    labelLarge: s(14, FontWeight.w600),
    labelSmall: s(11, FontWeight.w600, c.muted),
  );
}
