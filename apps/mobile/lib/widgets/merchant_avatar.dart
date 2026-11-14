import 'package:flutter/material.dart';

import '../services/api_client.dart';
import '../theme/tokens.dart';

/// A merchant's, bank's or bill's picture (ADR 0016): the brand's logo from the site's /api/logos route, or the name's
/// first letter on one of the theme's tints when there's no logo (or no connection). A name that fails once isn't
/// asked for again while the app runs.
class MerchantAvatar extends StatelessWidget {
  const MerchantAvatar({super.key, required this.name, this.size = 40});

  final String name;
  final double size;

  static final Set<String> _failed = <String>{};

  static String initialOf(String name) {
    final match = RegExp(r'[A-Za-z0-9]').firstMatch(name);
    return match == null ? '?' : match.group(0)!.toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final key = name.trim().toLowerCase();
    final tints = [c.tintMint, c.tintPeach, c.tintSky, c.tintPink, c.tintYellow];
    final tint = tints[key.codeUnits.fold<int>(0, (h, u) => (h * 31 + u) & 0x7fffffff) % tints.length];

    Widget monogram() => Container(
          width: size,
          height: size,
          alignment: Alignment.center,
          decoration: BoxDecoration(color: tint, shape: BoxShape.circle),
          child: Text(
            initialOf(name),
            style: TextStyle(color: c.text, fontWeight: FontWeight.w700, fontSize: size * .42),
          ),
        );

    if (key.length < 2 || _failed.contains(key)) return monogram();
    return Image.network(
      ApiClient.instance.logoUrl(name),
      headers: ApiClient.instance.imageHeaders(),
      width: size,
      height: size,
      // The letter shows until a logo arrives, and stays when there's none; a logo sits in a white ring.
      frameBuilder: (context, child, frame, wasSynchronouslyLoaded) => frame == null && !wasSynchronouslyLoaded
          ? monogram()
          : Container(
              width: size,
              height: size,
              padding: EdgeInsets.all(size * .12),
              decoration: BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
                border: Border.all(color: Colors.black.withValues(alpha: .08)),
              ),
              child: ClipOval(child: FittedBox(fit: BoxFit.contain, child: child)),
            ),
      errorBuilder: (context, error, stack) {
        _failed.add(key);
        return monogram();
      },
    );
  }
}
