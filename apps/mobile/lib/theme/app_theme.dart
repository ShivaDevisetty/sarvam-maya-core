import 'package:flutter/cupertino.dart' show CupertinoPageTransitionsBuilder;
import 'package:flutter/material.dart';

import '../widgets/sarvix_icon.dart';
import 'palettes.dart';
import 'solar_icons.dart';
import 'tokens.dart';

/// Settings › Appearance, Sarvix's way: an accent colour, the colourful style, full black dark mode and light/dark/system,
/// plus the order of the sidebar's modules (Settings › Sidebar). A prototype keeps them in memory only.
class AppearanceSettings extends ChangeNotifier {
  Color _accent = defaultAccent;
  ColourStyle _style = ColourStyle.standard;
  ThemeMode _mode = ThemeMode.light;
  List<String>? _order;

  Color get accent => _accent;
  ColourStyle get style => _style;
  ThemeMode get mode => _mode;

  /// The sidebar's module labels in the user's order; null = the app's own.
  List<String>? get order => _order;

  void setAccent(Color c) => _set(() => _accent = c, c != _accent);
  void setStyle(ColourStyle s) => _set(() => _style = s, s != _style);
  void setMode(ThemeMode m) => _set(() => _mode = m, m != _mode);
  void setOrder(List<String>? order) => _set(() => _order = order, true);

  void _set(VoidCallback change, bool changed) {
    if (!changed) return;
    change();
    notifyListeners();
  }
}

ThemeData buildTheme(Color accent, ColourStyle style, Brightness brightness) {
  final c = AppColors.from(accent, style, brightness);
  final scheme = ColorScheme.fromSeed(seedColor: accent, brightness: brightness).copyWith(
    primary: c.accent,
    onPrimary: c.onAccent,
    secondary: c.secondary,
    secondaryContainer: c.container,
    onSecondaryContainer: c.onContainer,
    tertiary: c.accent2,
    surface: c.bg,
    onSurface: c.text,
    outline: c.line,
  );
  final field = OutlineInputBorder(
    borderRadius: BorderRadius.circular(Radii.field),
    borderSide: BorderSide.none,
  );
  final pill = RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.card));
  return ThemeData(
    useMaterial3: true,
    brightness: brightness,
    colorScheme: scheme,
    fontFamily: 'Metropolis',
    scaffoldBackgroundColor: c.bg,
    extensions: [c],
    splashFactory: InkSparkle.splashFactory,
    // ADR 0029, O21: Android 14+ shows predictive back (the page shrinks as the back swipe begins); iPhones keep the edge
    // swipe. Reduced motion is honoured by the system's own back animation settings.
    pageTransitionsTheme: const PageTransitionsTheme(builders: {
      TargetPlatform.android: _CalmWhenReduced(PredictiveBackPageTransitionsBuilder()),
      TargetPlatform.iOS: _CalmWhenReduced(CupertinoPageTransitionsBuilder()),
    }),
    textTheme: _text(c),
    // Sarvix's TextInput: a filled well with no border; focus shows the accent.
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: c.surface2,
      contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
      border: field,
      enabledBorder: field,
      focusedBorder: field.copyWith(borderSide: BorderSide(color: c.accent, width: 2)),
      labelStyle: TextStyle(color: c.muted),
      hintStyle: TextStyle(color: c.muted),
    ),
    // Sarvix's Button: a secondaryContainer pill (a pastel of the accent with the colourful style).
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: c.btnBg,
        foregroundColor: c.btnFg,
        shape: pill,
        minimumSize: const Size(64, 52),
        textStyle: const TextStyle(fontFamily: 'Metropolis', fontSize: 15, fontWeight: FontWeight.w600),
      ),
    ),
    // Sarvix's phone navigation bar.
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: c.navBg,
      indicatorColor: c.navIndicator,
      surfaceTintColor: Colors.transparent,
      labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
      iconTheme: WidgetStateProperty.resolveWith(
        (s) => IconThemeData(color: s.contains(WidgetState.selected) ? c.onContainer : c.text),
      ),
      labelTextStyle: WidgetStateProperty.resolveWith(
        (s) => TextStyle(
          fontFamily: 'Metropolis',
          fontSize: 13,
          color: c.text,
          fontWeight: s.contains(WidgetState.selected) ? FontWeight.w600 : FontWeight.w400,
        ),
      ),
    ),
    dividerTheme: DividerThemeData(color: c.line),
    // The framework's own back, close and drawer buttons draw Solar too (ADR 0030), in the account's style.
    actionIconTheme: ActionIconThemeData(
      backButtonIconBuilder: (_) => const SarvixIcon(SIcon.arrowLeft),
      closeButtonIconBuilder: (_) => const SarvixIcon(SIcon.close),
      drawerButtonIconBuilder: (_) => const SarvixIcon(SIcon.menu),
      endDrawerButtonIconBuilder: (_) => const SarvixIcon(SIcon.menu),
    ),
  );
}

TextTheme _text(AppColors c) {
  TextStyle s(double size, FontWeight w, [Color? color]) => TextStyle(
    fontFamily: 'Metropolis',
    fontSize: size,
    fontWeight: w,
    color: color ?? c.text,
    height: 1.25,
  );
  return TextTheme(
    displaySmall: s(34, FontWeight.w600),
    headlineSmall: s(30, FontWeight.w600), // Sarvix's big page titles
    titleLarge: s(20, FontWeight.w600),
    titleMedium: s(16, FontWeight.w600),
    bodyLarge: s(15, FontWeight.w400),
    bodyMedium: s(14, FontWeight.w400),
    bodySmall: s(13, FontWeight.w400, c.muted),
    labelLarge: s(15, FontWeight.w600),
    labelSmall: s(12, FontWeight.w600, c.muted),
  );
}

/// A page transition that steps aside when the device asks for less motion (Reduce Motion, remove animations): the
/// page simply appears, the same order and place, without the slide.
class _CalmWhenReduced extends PageTransitionsBuilder {
  const _CalmWhenReduced(this.inner);
  final PageTransitionsBuilder inner;

  @override
  Widget buildTransitions<T>(PageRoute<T> route, BuildContext context, Animation<double> animation, Animation<double> secondaryAnimation, Widget child) =>
      MediaQuery.disableAnimationsOf(context) ? child : inner.buildTransitions(route, context, animation, secondaryAnimation, child);
}
