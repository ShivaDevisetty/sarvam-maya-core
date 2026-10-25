import 'package:flutter/painting.dart';
import 'package:material_color_utilities/material_color_utilities.dart';

/// Cashew's colour system (ADR 0008), the same as the web app's `apps/web/src/theme/palettes.ts`: one accent colour
/// seeds a Material 3 scheme (Scheme.light/dark, which Flutter 3.19's ColorScheme.fromSeed used in Cashew; newer
/// Flutter's fromSeed gives different colours), and Cashew's own colours (lightDarkAccent and friends) are mixed from it.
enum ColourStyle { standard, materialYou, materialYouBlack }

/// Cashew's default accent and its accent picker (Material 2 shade 400, indigo shade 500).
const defaultAccent = Color(0xFF1B447A);
const accentPresets = [
  Color(0xFF66BB6A),
  Color(0xFF26C6DA),
  Color(0xFF42A5F5),
  Color(0xFF3F51B5),
  Color(0xFF7E57C2),
  Color(0xFFAB47BC),
  Color(0xFFEF5350),
  Color(0xFFFFA726),
  Color(0xFFFFEE58),
];

/// Cashew's category colours (selectableColors).
const categoryColours = [
  Color(0xFF66BB6A),
  Color(0xFF26A69A),
  Color(0xFF26C6DA),
  Color(0xFF42A5F5),
  Color(0xFF3F51B5),
  Color(0xFF7E57C2),
  Color(0xFFAB47BC),
  Color(0xFFEF5350),
  Color(0xFFFFA726),
  Color(0xFFFFEE58),
  Color(0xFFFF7043),
  Color(0xFF8D6E63),
  Color(0xFFBDBDBD),
  Color(0xFF78909C),
];

/// Cashew's lightenPastel / darkenPastel: white or black laid over the colour at [amount] opacity.
Color lighten(Color c, double amount) =>
    Color.alphaBlend(const Color(0xFFFFFFFF).withValues(alpha: amount), c);
Color darken(Color c, double amount) =>
    Color.alphaBlend(const Color(0xFF000000).withValues(alpha: amount), c);

/// The Material colours the app uses, from Cashew's scheme for [accent].
class SeedColours {
  const SeedColours(
    this.primary,
    this.onPrimary,
    this.secondary,
    this.secondaryContainer,
    this.onSecondaryContainer,
    this.tertiary,
  );
  final Color primary,
      onPrimary,
      secondary,
      secondaryContainer,
      onSecondaryContainer,
      tertiary;

  factory SeedColours.of(Color accent, bool light) {
    if (_isGray(accent)) return light ? _grayLight : _grayDark;
    // The older Scheme (deprecated upstream) is the one Cashew's colours come from.
    // ignore: deprecated_member_use
    final s = light ? Scheme.light(accent.toARGB32()) : Scheme.dark(accent.toARGB32());
    return SeedColours(
      Color(s.primary),
      Color(s.onPrimary),
      Color(s.secondary),
      Color(s.secondaryContainer),
      Color(s.onSecondaryContainer),
      Color(s.tertiary),
    );
  }
}

// Cashew swaps in a fixed blue-grey scheme for (nearly) grey accents (getGrayScaleColorScheme).
bool _isGray(Color c) {
  int ch(double v) => (v * 255).round();
  final r = ch(c.r), g = ch(c.g), b = ch(c.b);
  return (r - g).abs() <= 15 && (r - b).abs() <= 15 && (g - b).abs() <= 15;
}

const _grayLight = SeedColours(
  Color(0xFF455A64),
  Color(0xFFFFFFFF),
  Color(0xFF37474F),
  Color(0xFFCFD8DC),
  Color(0xFF000000),
  Color(0xFF607D8B),
);
const _grayDark = SeedColours(
  Color(0xFFB0BEC5),
  Color(0xFF000000),
  Color(0xFF9E9E9E),
  Color(0xFF424242),
  Color(0xFFFFFFFF),
  Color(0xFF90A4AE),
);
