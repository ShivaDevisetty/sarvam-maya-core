import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../theme/duo_icons.dart';
import '../theme/tokens.dart';

/// A Two-colour icon, the web app's default icon pack (scripts/make-duo-icons.mjs writes both): the outline in [color]
/// (the icon colour where it sits), the details in [accent]. When [selected] turns on, the details sweep in from the
/// left (Motion.medium; at once with reduced motion), as they draw in on the web.
class DuoIcon extends StatelessWidget {
  const DuoIcon(this.name, {super.key, this.color, required this.accent, this.selected = false, this.size = 24});

  final String name;
  final Color? color;
  final Color accent;
  final bool selected;
  final double size;

  static String _hex(Color c) => '#${(c.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0')}';
  static String _svg(String inner, Color c) =>
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${_hex(c)}" stroke-width="1.75" '
      'stroke-linecap="round" stroke-linejoin="round">$inner</svg>';

  @override
  Widget build(BuildContext context) {
    final art = duoIcons[name];
    final outline = color ?? IconTheme.of(context).color ?? context.colors.text;
    if (art == null) return SizedBox.square(dimension: size);
    final base = SvgPicture.string(_svg(art.$1, outline), width: size, height: size);
    if (art.$2.isEmpty) return base;
    final details = SvgPicture.string(_svg(art.$2, accent), width: size, height: size);
    return SizedBox.square(
      dimension: size,
      child: Stack(children: [
        base,
        TweenAnimationBuilder<double>(
          key: ValueKey(selected),
          tween: Tween(begin: selected ? 0 : 1, end: 1),
          duration: Motion.medium,
          curve: Motion.ease,
          builder: (context, t, child) => ClipRect(clipper: _Wipe(t), child: child), // clips at paint, no layout per frame
          child: details,
        ),
      ]),
    );
  }
}

/// The left part of the icon, [t] of its width: the accent's sweep.
class _Wipe extends CustomClipper<Rect> {
  const _Wipe(this.t);
  final double t;
  @override
  Rect getClip(Size size) => Rect.fromLTWH(0, 0, size.width * t, size.height);
  @override
  bool shouldReclip(_Wipe old) => old.t != t;
}
