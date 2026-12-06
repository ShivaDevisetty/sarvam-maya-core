import 'package:flutter/painting.dart';
import 'package:material_color_utilities/material_color_utilities.dart';

/// The colour system (ADR 0008), the same as the web app's `apps/web/src/theme/palettes.ts`: one accent colour seeds a
/// Material 3 tonal-spot scheme (Material Color Utilities, Apache-2.0), and every token is one of its roles (tokens.dart).
/// "Standard" keeps the neutral roles grey; "Material You" takes them from the accent.
enum ColourStyle { standard, materialYou, materialYouBlack }

/// The default accent and the accent picker: Pearl Aurora's five accents (ADR 0029), the same as the web app's ACCENTS
/// (apps/web/src/theme/palettes.ts; its check:palettes fails if the two lists differ): teal (the default), then blue,
/// violet, rose and amber.
const defaultAccent = Color(0xFF067F7B);
const accentPresets = [
  Color(0xFF1F6FD1),
  Color(0xFF6655D1),
  Color(0xFFB8456D),
  Color(0xFF946000),
];

/// Pearl's neutrals (light) and Aurora Night's (dark), the same as the web app's NEUTRALS (check:palettes compares them).
class PearlNeutrals {
  const PearlNeutrals({required this.bg, required this.surface, required this.soft, required this.soft3, required this.line, required this.ink, required this.ink2, required this.muted, required this.onSolid});
  final Color bg, surface, soft, soft3, line, ink, ink2, muted, onSolid;
}

const pearlLight = PearlNeutrals(bg: Color(0xFFF7FAFC), surface: Color(0xFFFFFFFF), soft: Color(0xFFF1F6F8), soft3: Color(0xFFDCE6EA), line: Color(0xFFE3ECEF), ink: Color(0xFF172530), ink2: Color(0xFF33434C), muted: Color(0xFF5A6B75), onSolid: Color(0xFFFFFFFF));
const pearlDark = PearlNeutrals(bg: Color(0xFF0E161B), surface: Color(0xFF152129), soft: Color(0xFF1B2A33), soft3: Color(0xFF2A3C46), line: Color(0xFF24343D), ink: Color(0xFFE8F1F4), ink2: Color(0xFFC5D3D9), muted: Color(0xFF9DB0BA), onSolid: Color(0xFF0E161B));

/// The sign-in panel, fixed like the logo: the web app's .sx-auth-hero (theme/sarvix.css), Pearl Aurora's teal in
/// place of the retired stag's coral (6 Dec 2026). White text reads at 4.8:1 or more on both ends of the gradient.
abstract final class AuthHero {
  static const from = Color(0xFF0F6F86), to = Color(0xFF127F7A);
  static const glow = Color(0x5969D8C8); // rgb(105 216 200 / .35), top right
  static const lilac = Color(0x409A8BF0); // rgb(154 139 240 / .25), bottom left on a wide window
  static const second = Color(0xFFCFF5EF); // "One Place."
}

/// The fills that go with each accent (the web app's accent2): mint, sky, lavender, blush, honey.
const pearlAccent2 = {
  0xFF067F7B: Color(0xFF69D8C8),
  0xFF1F6FD1: Color(0xFF5C9CEB),
  0xFF6655D1: Color(0xFF9A8BF0),
  0xFFB8456D: Color(0xFFF4A3A6),
  0xFF946000: Color(0xFFFFC76B),
};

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

/// Category colours: twelve HCT hues at chroma 44, tone 66, then a brown and a slate (the web app's CATEGORY_COLORS).
const categoryColours = [
  Color(0xFF7AAE64),
  Color(0xFF53B287),
  Color(0xFF31B1AF),
  Color(0xFF50AAD8),
  Color(0xFF7CA0E7),
  Color(0xFF9E97E8),
  Color(0xFFC28DD6),
  Color(0xFFE8838A),
  Color(0xFFE58959),
  Color(0xFFD5933A),
  Color(0xFFB4A137),
  Color(0xFFE88669),
  Color(0xFF94756C),
  Color(0xFF818D97),
];

final _grey = TonalPalette.of(0, 0);

/// The Material 3 scheme for one accent, style and brightness (the web app's schemeFor).
DynamicScheme schemeFor(Color accent, ColourStyle style, bool light) {
  final base = SchemeTonalSpot(sourceColorHct: Hct.fromInt(accent.toARGB32()), isDark: !light, contrastLevel: 0);
  if (style != ColourStyle.standard) return base;
  return DynamicScheme(
    sourceColorHct: base.sourceColorHct,
    variant: base.variant,
    isDark: base.isDark,
    primaryPalette: base.primaryPalette,
    secondaryPalette: base.secondaryPalette,
    tertiaryPalette: base.tertiaryPalette,
    neutralPalette: _grey,
    neutralVariantPalette: _grey,
  );
}

/// [c] at another HCT tone, keeping its hue and chroma (category tiles: a light or dark shade of the category colour).
Color atTone(Color c, double tone) {
  final h = Hct.fromInt(c.toARGB32());
  return Color(Hct.from(h.hue, h.chroma, tone).toInt());
}
