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

/// The earlier two-tone palettes as accent colours, the same as the web app's PALETTE_ACCENTS.
const paletteAccents = [
  (
    name: 'Tiffany × Dark Gray',
    swatch: (Color(0xFF21F1A8), Color(0xFF171717)),
    accent: Color(0xFF21F1A8),
    sidebarLight: (Color(0xFF171717), Color(0xFFF2FDF8), Color(0xFF21F1A8), Color(0xFF171717)),
    sidebarDark: (Color(0xFF21F1A8), Color(0xFF171717), Color(0xFF171717), Color(0xFF21F1A8)),
  ),
  (
    name: 'True Pink × Chill White',
    swatch: (Color(0xFFFD1843), Color(0xFFFFF9FA)),
    accent: Color(0xFFFD1843),
    sidebarLight: (Color(0xFFFD1843), Color(0xFFFFF9FA), Color(0xFFFFF9FA), Color(0xFFFD1843)),
    sidebarDark: (Color(0xFFFD1843), Color(0xFFFFF9FA), Color(0xFFFFF9FA), Color(0xFFFD1843)),
  ),
  (
    name: 'Charcoal Violet × Cyber Lime',
    swatch: (Color(0xFF3C1A47), Color(0xFFB6FF00)),
    accent: Color(0xFF3C1A47),
    sidebarLight: (Color(0xFF3C1A47), Color(0xFFF4FFE0), Color(0xFFB6FF00), Color(0xFF3C1A47)),
    sidebarDark: (Color(0xFFB6FF00), Color(0xFF3C1A47), Color(0xFF3C1A47), Color(0xFFB6FF00)),
  ),
  (
    name: 'Cyprus × Sand',
    swatch: (Color(0xFF004741), Color(0xFFF0EDE4)),
    accent: Color(0xFF004741),
    sidebarLight: (Color(0xFF004741), Color(0xFFF0EDE4), Color(0xFFF0EDE4), Color(0xFF004741)),
    sidebarDark: (Color(0xFFF0EDE4), Color(0xFF004741), Color(0xFF004741), Color(0xFFF0EDE4)),
  ),
  (
    name: 'Lime Sprout × Fresh Canopy',
    swatch: (Color(0xFFE4FD97), Color(0xFF2D3E2C)),
    accent: Color(0xFFE4FD97),
    sidebarLight: (Color(0xFF2D3E2C), Color(0xFFE4FD97), Color(0xFFE4FD97), Color(0xFF2D3E2C)),
    sidebarDark: (Color(0xFFE4FD97), Color(0xFF2D3E2C), Color(0xFF2D3E2C), Color(0xFFE4FD97)),
  ),
  (
    name: 'Milky × Mantis',
    swatch: (Color(0xFFFFFDF1), Color(0xFF59C749)),
    accent: Color(0xFF59C749),
    sidebarLight: (Color(0xFF59C749), Color(0xFF10240C), Color(0xFFFFFDF1), Color(0xFF2E7A24)),
    sidebarDark: (Color(0xFF59C749), Color(0xFF10240C), Color(0xFFFFFDF1), Color(0xFF2E7A24)),
  ),
  (
    name: 'Turmeric × Malt',
    swatch: (Color(0xFFFFBE0B), Color(0xFF2A2312)),
    accent: Color(0xFFFFBE0B),
    sidebarLight: (Color(0xFF2A2312), Color(0xFFFFBE0B), Color(0xFFFFBE0B), Color(0xFF2A2312)),
    sidebarDark: (Color(0xFFFFBE0B), Color(0xFF2A2312), Color(0xFF2A2312), Color(0xFFFFBE0B)),
  ),
  (
    name: 'Silver × Luminous Moss',
    swatch: (Color(0xFF141414), Color(0xFF2BEE34)),
    accent: Color(0xFF2BEE34),
    sidebarLight: (Color(0xFF141414), Color(0xFF2BEE34), Color(0xFF2BEE34), Color(0xFF141414)),
    sidebarDark: (Color(0xFF2BEE34), Color(0xFF141414), Color(0xFF141414), Color(0xFF2BEE34)),
  ),
  (
    name: 'Skin Tone × Bridal',
    swatch: (Color(0xFFFFC6A8), Color(0xFF741A2F)),
    accent: Color(0xFF741A2F),
    sidebarLight: (Color(0xFF741A2F), Color(0xFFFFC6A8), Color(0xFFFFC6A8), Color(0xFF741A2F)),
    sidebarDark: (Color(0xFFFFC6A8), Color(0xFF741A2F), Color(0xFF741A2F), Color(0xFFFFC6A8)),
  ),
  (
    name: 'Ghost × Persian',
    swatch: (Color(0xFFF7F7FF), Color(0xFF27187E)),
    accent: Color(0xFF27187E),
    sidebarLight: (Color(0xFF27187E), Color(0xFFF7F7FF), Color(0xFFF7F7FF), Color(0xFF27187E)),
    sidebarDark: (Color(0xFFF7F7FF), Color(0xFF27187E), Color(0xFF27187E), Color(0xFFF7F7FF)),
  ),
  (
    name: 'Peach Fuzz × Slate Gray',
    swatch: (Color(0xFFFEDAB8), Color(0xFF203C3D)),
    accent: Color(0xFFFEDAB8),
    sidebarLight: (Color(0xFF203C3D), Color(0xFFFEDAB8), Color(0xFFFEDAB8), Color(0xFF203C3D)),
    sidebarDark: (Color(0xFFFEDAB8), Color(0xFF203C3D), Color(0xFF203C3D), Color(0xFFFEDAB8)),
  ),
  (
    name: 'Cloud Dancer × Wild Strawberry',
    swatch: (Color(0xFFF0EEE9), Color(0xFFF15596)),
    accent: Color(0xFFF15596),
    sidebarLight: (Color(0xFFF15596), Color(0xFFFFFFFF), Color(0xFFF0EEE9), Color(0xFFB8336B)),
    sidebarDark: (Color(0xFFF15596), Color(0xFFFFFFFF), Color(0xFFF0EEE9), Color(0xFFB8336B)),
  ),
  (
    name: 'Royal × Peach',
    swatch: (Color(0xFF542A52), Color(0xFFFB9B8A)),
    accent: Color(0xFF542A52),
    sidebarLight: (Color(0xFF542A52), Color(0xFFFB9B8A), Color(0xFFFB9B8A), Color(0xFF542A52)),
    sidebarDark: (Color(0xFFFB9B8A), Color(0xFF542A52), Color(0xFF542A52), Color(0xFFFB9B8A)),
  ),
  (
    name: 'Coral × Teal',
    swatch: (Color(0xFFFF6B54), Color(0xFF14B8A6)),
    accent: Color(0xFFFF6B54),
    sidebarLight: (Color(0xFF14B8A6), Color(0xFF062B27), Color(0xFFFF6B54), Color(0xFF1A0A06)),
    sidebarDark: (Color(0xFFFF6B54), Color(0xFF1A0A06), Color(0xFF0B2A27), Color(0xFFFF6B54)),
  ),
  (
    name: 'Navy × Orange',
    swatch: (Color(0xFF14213D), Color(0xFFFF6B35)),
    accent: Color(0xFFFF6B35),
    sidebarLight: (Color(0xFF14213D), Color(0xFFF1F4FA), Color(0xFFFF6B35), Color(0xFF14213D)),
    sidebarDark: (Color(0xFFFF6B35), Color(0xFF14213D), Color(0xFF14213D), Color(0xFFFF6B35)),
  ),
  (
    name: 'Magenta × Yellow',
    swatch: (Color(0xFFD6249F), Color(0xFFFFD23F)),
    accent: Color(0xFFD6249F),
    sidebarLight: (Color(0xFFD6249F), Color(0xFFFFFFFF), Color(0xFFFFD23F), Color(0xFF3A0A2B)),
    sidebarDark: (Color(0xFFFFD23F), Color(0xFF3A0A2B), Color(0xFFD6249F), Color(0xFFFFFFFF)),
  ),
  (
    name: 'Emerald × Lavender',
    swatch: (Color(0xFF087F5B), Color(0xFFBFA2DB)),
    accent: Color(0xFF087F5B),
    sidebarLight: (Color(0xFF087F5B), Color(0xFFFFFFFF), Color(0xFFBFA2DB), Color(0xFF0E2A20)),
    sidebarDark: (Color(0xFFBFA2DB), Color(0xFF1E1230), Color(0xFF087F5B), Color(0xFFFFFFFF)),
  ),
  (
    name: 'Jet Black × Orchid',
    swatch: (Color(0xFF1D1D1D), Color(0xFFE5BDDF)),
    accent: Color(0xFFE5BDDF),
    sidebarLight: (Color(0xFF1D1D1D), Color(0xFFE5BDDF), Color(0xFFE5BDDF), Color(0xFF1D1D1D)),
    sidebarDark: (Color(0xFFE5BDDF), Color(0xFF1D1D1D), Color(0xFF1D1D1D), Color(0xFFE5BDDF)),
  ),
  (
    name: 'Wine Ash × Turquoise',
    swatch: (Color(0xFF32292F), Color(0xFF99E1D9)),
    accent: Color(0xFF99E1D9),
    sidebarLight: (Color(0xFF32292F), Color(0xFF99E1D9), Color(0xFF99E1D9), Color(0xFF32292F)),
    sidebarDark: (Color(0xFF99E1D9), Color(0xFF32292F), Color(0xFF32292F), Color(0xFF99E1D9)),
  ),
  (
    name: 'Teal × Mint',
    swatch: (Color(0xFF128C7E), Color(0xFF25D366)),
    accent: Color(0xFF128C7E),
    sidebarLight: (Color(0xFF128C7E), Color(0xFFFFFFFF), Color(0xFF25D366), Color(0xFF062B21)),
    sidebarDark: (Color(0xFF128C7E), Color(0xFFFFFFFF), Color(0xFF25D366), Color(0xFF062B21)),
  ),
  (
    name: 'Purple × Indigo',
    swatch: (Color(0xFF464EB8), Color(0xFF6264A7)),
    accent: Color(0xFF464EB8),
    sidebarLight: (Color(0xFF464EB8), Color(0xFFFFFFFF), Color(0xFF6264A7), Color(0xFFFFFFFF)),
    sidebarDark: (Color(0xFF464EB8), Color(0xFFFFFFFF), Color(0xFF6264A7), Color(0xFFFFFFFF)),
  ),
  (
    name: 'Mint × Dark Slate',
    swatch: (Color(0xFF10A37F), Color(0xFF202123)),
    accent: Color(0xFF10A37F),
    sidebarLight: (Color(0xFF10A37F), Color(0xFFFFFFFF), Color(0xFF202123), Color(0xFFFFFFFF)),
    sidebarDark: (Color(0xFF10A37F), Color(0xFFFFFFFF), Color(0xFF202123), Color(0xFFFFFFFF)),
  ),
  (
    name: 'Terracotta × Cream',
    swatch: (Color(0xFFD97756), Color(0xFFFBF0DF)),
    accent: Color(0xFFD97756),
    sidebarLight: (Color(0xFFD97756), Color(0xFFFFFFFF), Color(0xFFFBF0DF), Color(0xFF7A3A22)),
    sidebarDark: (Color(0xFFD97756), Color(0xFFFFFFFF), Color(0xFFFBF0DF), Color(0xFF7A3A22)),
  ),
  (
    name: 'Slate × Emerald',
    swatch: (Color(0xFF0F172A), Color(0xFF10A37F)),
    accent: Color(0xFF0F172A),
    sidebarLight: (Color(0xFF0F172A), Color(0xFFF9F9F9), Color(0xFF10A37F), Color(0xFF04120E)),
    sidebarDark: (Color(0xFF1E293B), Color(0xFFE2E8F0), Color(0xFF10A37F), Color(0xFF04120E)),
  ),
  (
    name: 'Alpine × Lavender',
    swatch: (Color(0xFF0C6A50), Color(0xFFBFA2DB)),
    accent: Color(0xFF0C6A50),
    sidebarLight: (Color(0xFF0C6A50), Color(0xFFFDFBF2), Color(0xFFBFA2DB), Color(0xFF1E1230)),
    sidebarDark: (Color(0xFF0C6A50), Color(0xFFFDFBF2), Color(0xFFBFA2DB), Color(0xFF1E1230)),
  ),
  (
    name: 'Azure Blue × Seafoam',
    swatch: (Color(0xFF0078D4), Color(0xFF00BCF2)),
    accent: Color(0xFF0078D4),
    sidebarLight: (Color(0xFF0078D4), Color(0xFFFFFFFF), Color(0xFF00BCF2), Color(0xFF002B45)),
    sidebarDark: (Color(0xFF0078D4), Color(0xFFFFFFFF), Color(0xFF00BCF2), Color(0xFF002B45)),
  ),
  (
    name: 'Squid Ink × Orange',
    swatch: (Color(0xFF232F3E), Color(0xFFFF9900)),
    accent: Color(0xFFFF9900),
    sidebarLight: (Color(0xFF232F3E), Color(0xFFFFFFFF), Color(0xFFFF9900), Color(0xFF232F3E)),
    sidebarDark: (Color(0xFF232F3E), Color(0xFFFFFFFF), Color(0xFFFF9900), Color(0xFF232F3E)),
  ),
  (
    name: 'Glacier Ice × Blue',
    swatch: (Color(0xFF29B6F6), Color(0xFF0056B3)),
    accent: Color(0xFF29B6F6),
    sidebarLight: (Color(0xFF29B6F6), Color(0xFF05324A), Color(0xFF0056B3), Color(0xFFFFFFFF)),
    sidebarDark: (Color(0xFF29B6F6), Color(0xFF05324A), Color(0xFF0056B3), Color(0xFFFFFFFF)),
  ),
  (
    name: 'Brick Red × Amber',
    swatch: (Color(0xFFFF3621), Color(0xFFFF9900)),
    accent: Color(0xFFFF3621),
    sidebarLight: (Color(0xFFFF3621), Color(0xFFFFFFFF), Color(0xFFFF9900), Color(0xFF2A0A04)),
    sidebarDark: (Color(0xFFFF3621), Color(0xFFFFFFFF), Color(0xFFFF9900), Color(0xFF2A0A04)),
  ),
  (
    name: 'Black × White',
    swatch: (Color(0xFF0A0A0A), Color(0xFFFFFFFF)),
    accent: Color(0xFF0A0A0A),
    sidebarLight: (Color(0xFF0A0A0A), Color(0xFFFFFFFF), Color(0xFFFFFFFF), Color(0xFF0A0A0A)),
    sidebarDark: (Color(0xFFFAFAFA), Color(0xFF0A0A0A), Color(0xFF0A0A0A), Color(0xFFFAFAFA)),
  ),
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
    this.onSecondary,
    this.secondaryContainer,
    this.onSecondaryContainer,
    this.tertiary,
  );
  final Color primary,
      onPrimary,
      secondary,
      onSecondary,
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
      Color(s.onSecondary),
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
  Color(0xFFFFFFFF),
  Color(0xFFCFD8DC),
  Color(0xFF000000),
  Color(0xFF607D8B),
);
const _grayDark = SeedColours(
  Color(0xFFB0BEC5),
  Color(0xFF000000),
  Color(0xFF9E9E9E),
  Color(0xFF000000),
  Color(0xFF424242),
  Color(0xFFFFFFFF),
  Color(0xFF90A4AE),
);
