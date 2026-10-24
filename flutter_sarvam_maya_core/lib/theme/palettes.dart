import 'package:flutter/painting.dart';

/// Colours for one zone (the main area or the sidebar) in one mode. The same values as the web app's
/// `app/src/theme/palettes.ts`, so both clients look alike.
class ZoneColors {
  const ZoneColors({
    required this.bg,
    required this.text,
    required this.accent,
    required this.onAccent,
    this.accent2,
  });
  final Color bg, text, accent, onAccent;
  final Color? accent2;
}

class PaletteMode {
  const PaletteMode({required this.main, required this.sidebar});
  final ZoneColors main, sidebar;
}

class Palette {
  const Palette({
    required this.id,
    required this.name,
    required this.light,
    required this.dark,
  });
  final String id, name;
  final PaletteMode light, dark;
}

// Three of the web app's 30 palettes, enough to prove theming in the prototype.
const palettes = <Palette>[
  Palette(
    id: 'cyprus-sand',
    name: 'Cyprus × Sand',
    light: PaletteMode(
      main: ZoneColors(
        bg: Color(0xFFF0EDE4),
        text: Color(0xFF0F2B28),
        accent: Color(0xFF004741),
        onAccent: Color(0xFFF0EDE4),
        accent2: Color(0xFF5E8F89),
      ),
      sidebar: ZoneColors(
        bg: Color(0xFF004741),
        text: Color(0xFFF0EDE4),
        accent: Color(0xFFF0EDE4),
        onAccent: Color(0xFF004741),
      ),
    ),
    dark: PaletteMode(
      main: ZoneColors(
        bg: Color(0xFF004741),
        text: Color(0xFFF0EDE4),
        accent: Color(0xFFF0EDE4),
        onAccent: Color(0xFF004741),
        accent2: Color(0xFF9CC5BF),
      ),
      sidebar: ZoneColors(
        bg: Color(0xFFF0EDE4),
        text: Color(0xFF004741),
        accent: Color(0xFF004741),
        onAccent: Color(0xFFF0EDE4),
      ),
    ),
  ),
  Palette(
    id: 'terracotta-cream',
    name: 'Terracotta × Cream',
    light: PaletteMode(
      main: ZoneColors(
        bg: Color(0xFFF9F6F0),
        text: Color(0xFF2B1C14),
        accent: Color(0xFFB85C3C),
        onAccent: Color(0xFFFFFFFF),
        accent2: Color(0xFFD97756),
      ),
      sidebar: ZoneColors(
        bg: Color(0xFFD97756),
        text: Color(0xFFFFFFFF),
        accent: Color(0xFFFBF0DF),
        onAccent: Color(0xFF7A3A22),
      ),
    ),
    dark: PaletteMode(
      main: ZoneColors(
        bg: Color(0xFF262019),
        text: Color(0xFFF5EDE3),
        accent: Color(0xFFE08B6D),
        onAccent: Color(0xFF1F140E),
        accent2: Color(0xFFFBF0DF),
      ),
      sidebar: ZoneColors(
        bg: Color(0xFFD97756),
        text: Color(0xFFFFFFFF),
        accent: Color(0xFFFBF0DF),
        onAccent: Color(0xFF7A3A22),
      ),
    ),
  ),
  Palette(
    id: 'navy-orange',
    name: 'Navy × Orange',
    light: PaletteMode(
      main: ZoneColors(
        bg: Color(0xFFFFF4EE),
        text: Color(0xFF14213D),
        accent: Color(0xFFFF6B35),
        onAccent: Color(0xFF14213D),
        accent2: Color(0xFF14213D),
      ),
      sidebar: ZoneColors(
        bg: Color(0xFF14213D),
        text: Color(0xFFF1F4FA),
        accent: Color(0xFFFF6B35),
        onAccent: Color(0xFF14213D),
      ),
    ),
    dark: PaletteMode(
      main: ZoneColors(
        bg: Color(0xFF14213D),
        text: Color(0xFFF1F4FA),
        accent: Color(0xFFFF6B35),
        onAccent: Color(0xFF14213D),
        accent2: Color(0xFF6E8CCB),
      ),
      sidebar: ZoneColors(
        bg: Color(0xFFFF6B35),
        text: Color(0xFF14213D),
        accent: Color(0xFF14213D),
        onAccent: Color(0xFFFF6B35),
      ),
    ),
  ),
];
