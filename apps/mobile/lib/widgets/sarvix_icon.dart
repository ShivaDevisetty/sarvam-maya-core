import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../theme/palettes.dart';
import '../theme/solar_icons.dart';
import '../theme/tokens.dart';

/// Icon colour (Settings › Appearance), as the web's lib/display.ts: places in the app in their module's hue, all in
/// the text colour, or in the accent. Status colours (a warning, a delete) are passed as `color` and always win.
const iconColors = <String>['colorful', 'monochrome', 'adaptive'];
const defaultIconColor = 'colorful';

/// The icon style and colour on this phone (ADR 0030). Signed in they're the account's own display settings, read from
/// and saved to the site (ApiClient.refreshIconPrefs / saveIconPrefs), so every device shows the same; in Look around
/// they're this device's only. Each is also kept on the phone, so an offline start shows the last choice.
abstract final class IconPrefs {
  static final style = ValueNotifier<String>(defaultSolarStyle);
  static final color = ValueNotifier<String>(defaultIconColor);
  static String toStyle(Object? v) => v is String && solarStyles.contains(v) ? v : defaultSolarStyle;
  static String toColor(Object? v) => v is String && iconColors.contains(v) ? v : defaultIconColor;

  static String _key(bool signedIn, String what) => 'sarvix.icons.${signedIn ? 'account' : 'guest'}.$what';

  /// This phone's saved choice: the signed-in account's last known one, or Look around's.
  static Future<void> loadLocal({required bool signedIn}) async {
    try {
      final p = await SharedPreferences.getInstance();
      style.value = toStyle(p.getString(_key(signedIn, 'style')));
      color.value = toColor(p.getString(_key(signedIn, 'color')));
    } catch (_) {
      // No storage (tests, a locked keychain): the defaults.
    }
    await SolarIcons.load(style.value);
  }

  static Future<void> saveLocal({required bool signedIn}) async {
    try {
      final p = await SharedPreferences.getInstance();
      await p.setString(_key(signedIn, 'style'), style.value);
      await p.setString(_key(signedIn, 'color'), color.value);
    } catch (_) {}
  }

  /// Signing out: the next account starts from the defaults, and the last one's choice leaves this phone.
  static Future<void> forgetAccount() async {
    style.value = defaultSolarStyle;
    color.value = defaultIconColor;
    try {
      final p = await SharedPreferences.getInstance();
      await p.remove(_key(true, 'style'));
      await p.remove(_key(true, 'color'));
    } catch (_) {}
  }
}

/// Solar's artwork for one style at a time, from the app's own assets (assets/icons/solar/<style>.json, made by
/// apps/web/scripts/make-solar-icons.mjs). Nothing is fetched from the network.
abstract final class SolarIcons {
  static final _styles = <String, Map<String, String>>{};
  static final _loading = <String, Future<void>>{};

  /// Ticks when a style has loaded, so icons drawn before it show.
  static final loaded = ValueNotifier<int>(0);

  /// Loads a style once; a load that fails is forgotten, so the next icon to ask tries again.
  static Future<void> load(String style) => _loading.putIfAbsent(style, () async {
        try {
          final raw = await rootBundle.loadString('assets/icons/solar/$style.json');
          _styles[style] = (jsonDecode(raw) as Map<String, dynamic>).cast<String, String>();
          loaded.value++;
        } catch (e) {
          _loading.remove(style);
          debugPrint('SolarIcons: $style did not load: $e');
        }
      });

  static bool hasStyle(String style) => _styles.containsKey(style);

  /// An icon's drawing; an id the registry doesn't have draws "more", never nothing.
  static String? body(String style, String id) {
    final icons = _styles[style];
    if (icons == null) return null;
    final found = icons[id];
    if (found != null) return found;
    assert(() {
      debugPrint('SarvixIcon: "$id" is not in solar.registry.json');
      return true;
    }());
    return icons[SIcon.more];
  }
}

/// A Solar icon in the account's style (SIcon ids, theme/solar_icons.dart): the app's one icon widget, in place of
/// Icon. Size and colour come from the surrounding IconTheme like Icon's, unless given. `module` marks a place in the
/// app (navigation): Icon colour gives it its module's hue or the accent. Decorative unless it has a semanticLabel.
class SarvixIcon extends StatelessWidget {
  const SarvixIcon(this.icon, {super.key, this.size, this.color, this.module = false, this.semanticLabel, this.iconStyle});

  final String icon;
  final double? size;
  final Color? color;
  final bool module;
  final String? semanticLabel;

  /// One style whatever the account's is (Settings' preview).
  final String? iconStyle;

  // Arrows that point along the reading direction turn around in right-to-left text, as Material's do.
  static const _mirrored = {SIcon.arrowLeft, SIcon.arrowRight, SIcon.chevronLeft, SIcon.chevronRight, SIcon.undo};

  /// The hue a place takes in Colorful: its category colour, moved until it reads at 3:1 on cards and on the page
  /// (the web app's --mod-N in theme/palettes.ts).
  static Color moduleHue(String id, AppColors c) {
    final hue = moduleHues[id];
    if (hue == null) return c.text;
    return readableOn(readableOn(categoryColours[hue], c.surface, 3), c.bg, 3);
  }

  // The icon's whole square takes a touch, as Material's Icon does (a drag handle, a tap target's art), even before
  // its artwork has loaded.
  static Widget _box(double dimension, Widget? child) =>
      SizedBox.square(dimension: dimension, child: ColoredBox(color: const Color(0x00000000), child: child));

  @override
  Widget build(BuildContext context) {
    final theme = IconTheme.of(context);
    final dimension = size ?? theme.size ?? 24;
    return ListenableBuilder(
      listenable: Listenable.merge([IconPrefs.style, IconPrefs.color, SolarIcons.loaded]),
      builder: (context, _) {
        final style = iconStyle ?? IconPrefs.style.value;
        final body = SolarIcons.body(style, icon);
        if (body == null) {
          SolarIcons.load(style);
          return _box(dimension, null);
        }
        var tint = color ?? theme.color ?? DefaultTextStyle.of(context).style.color ?? Colors.black;
        if (color == null && module && moduleHues.containsKey(icon)) {
          final c = context.colors;
          tint = switch (IconPrefs.color.value) {
            'colorful' => moduleHue(icon, c),
            'adaptive' => c.accent,
            _ => tint,
          };
        }
        if ((theme.opacity ?? 1) < 1) tint = tint.withValues(alpha: tint.a * theme.opacity!);
        Widget picture = SvgPicture.string(
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">$body</svg>',
          width: dimension,
          height: dimension,
          theme: SvgTheme(currentColor: tint),
          excludeFromSemantics: true,
        );
        if (_mirrored.contains(icon) && Directionality.maybeOf(context) == TextDirection.rtl) {
          picture = Transform.flip(flipX: true, child: picture);
        }
        final sized = _box(dimension, Center(child: picture));
        return semanticLabel == null ? ExcludeSemantics(child: sized) : Semantics(label: semanticLabel, image: true, child: ExcludeSemantics(child: sized));
      },
    );
  }
}
