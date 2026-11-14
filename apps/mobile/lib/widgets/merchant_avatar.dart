import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../services/api_client.dart';
import '../theme/tokens.dart';

/// A merchant's, bank's or bill's picture (ADR 0016): the brand's logo from the site's /api/logos route, which tries
/// Logo.dev, theSVG, Simple Icons, CompanyEnrich and Google's favicon in turn, or the name's first letter on one of the
/// theme's tints when there's no logo, while it loads, or when it won't draw. A brand with no logo is asked for once while
/// the app runs; a failed request is asked again on the next build.
class MerchantAvatar extends StatelessWidget {
  const MerchantAvatar({super.key, required this.name, this.domain, this.size = 40, this.fetch});

  final String name;

  /// A brand picked from the suggestions (BrandAutocompleteField): its logo is fetched by this domain.
  final String? domain;
  final double size;

  /// How the logo is fetched; tests pass their own.
  final Future<({Uint8List bytes, bool svg})?> Function(String name)? fetch;

  static final Map<String, Future<({Uint8List bytes, bool svg})?>> _cache = {};

  /// The first letter or digit in any script (स for स्विगी, م for متجر), upper case; empty when there's none, so an
  /// empty name shows a plain tint rather than a "?".
  static String initialOf(String name) {
    final match = RegExp(r'[\p{L}\p{N}]', unicode: true).firstMatch(name);
    return match == null ? '' : match.group(0)!.toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final key = name.trim().toLowerCase();
    final tints = [c.tintMint, c.tintPeach, c.tintSky, c.tintPink, c.tintYellow];
    final tint = tints[key.codeUnits.fold<int>(0, (h, u) => (h * 31 + u) & 0x7fffffff) % tints.length];

    final monogram = Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: tint, shape: BoxShape.circle),
      child: Text(
        initialOf(name),
        style: TextStyle(color: c.text, fontWeight: FontWeight.w700, fontSize: size * .42),
      ),
    );
    if (key.length < 2) return monogram;

    // A definite "no logo" is remembered while the app runs; a failure (offline, timeout) is forgotten so the next
    // build asks again.
    final cacheKey = domain != null && domain!.isNotEmpty ? 'domain:${domain!.toLowerCase()}' : key;
    final logo = fetch != null
        ? fetch!(name)
        : _cache.putIfAbsent(cacheKey, () => ApiClient.instance.fetchLogo(name, domain: domain).catchError((Object _) {
              _cache.remove(cacheKey);
              return null;
            }));
    return FutureBuilder<({Uint8List bytes, bool svg})?>(
      future: logo,
      builder: (context, snap) {
        final got = snap.data;
        if (got == null) return monogram; // loading, no logo, or offline
        final picture = got.svg
            ? SvgPicture.memory(got.bytes, fit: BoxFit.contain, errorBuilder: (_, __, ___) => FittedBox(child: monogram))
            : Image.memory(got.bytes, fit: BoxFit.contain, errorBuilder: (_, __, ___) => FittedBox(child: monogram));
        return Container(
          width: size,
          height: size,
          padding: EdgeInsets.all(size * .14),
          decoration: BoxDecoration(
            color: Colors.white,
            shape: BoxShape.circle,
            border: Border.all(color: Colors.black.withValues(alpha: .08)),
          ),
          child: ClipOval(child: picture),
        );
      },
    );
  }
}
