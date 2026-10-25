import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';

import '../theme/tokens.dart';

/// A card a shade lighter than the page, with a hairline edge and a short soft shadow (DESIGN.md §4, §6).
class SurfaceCard extends StatelessWidget {
  const SurfaceCard({
    super.key,
    required this.child,
    this.color,
    this.padding = const EdgeInsets.all(20),
  });
  final Widget child;
  final Color? color;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: color ?? c.surface,
        borderRadius: BorderRadius.circular(Radii.card),
        border: Border.all(color: c.line),
        boxShadow: [
          BoxShadow(
            color: c.text.withValues(alpha: .06),
            blurRadius: 18,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Padding(padding: padding, child: child),
    );
  }
}

/// Liquid glass: only for layers that float over other content (DESIGN.md §4). Never stack two.
class Glass extends StatelessWidget {
  const Glass({
    super.key,
    required this.child,
    this.radius = Radii.card,
    this.padding = const EdgeInsets.all(16),
  });
  final Widget child;
  final double radius;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 20, sigmaY: 20),
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: c.surface.withValues(alpha: .55),
            borderRadius: BorderRadius.circular(radius),
            border: Border.all(color: Colors.white.withValues(alpha: .35)),
          ),
          child: Padding(padding: padding, child: child),
        ),
      ),
    );
  }
}

/// A number that counts up from zero when it first appears, and smoothly to any new value.
class CountUp extends StatelessWidget {
  const CountUp(
    this.value, {
    super.key,
    this.format,
    this.style,
    this.duration,
  });
  final double value;
  final String Function(double)? format;
  final TextStyle? style;
  final Duration? duration;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
    tween: Tween(begin: 0, end: value),
    duration: duration ?? Motion.slow,
    curve: Motion.ease,
    builder: (_, v, _) =>
        Text(format?.call(v) ?? v.round().toString(), style: style),
  );
}

String money(double v, {String symbol = r'$'}) {
  final whole = v.abs().truncate().toString().replaceAllMapped(
    RegExp(r'\B(?=(\d{3})+(?!\d))'),
    (_) => ',',
  );
  final cents = ((v.abs() - v.abs().truncate()) * 100)
      .round()
      .clamp(0, 99)
      .toString()
      .padLeft(2, '0');
  return '${v < 0 ? '-' : ''}$symbol$whole.$cents';
}

/// Equal-width tiles that fill the row, as many per row as fit at [minWidth] each.
class Tiles extends StatelessWidget {
  const Tiles({super.key, required this.minWidth, required this.children});
  final double minWidth;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (_, box) {
      const gap = 14.0;
      final cols = ((box.maxWidth + gap) ~/ (minWidth + gap)).clamp(
        1,
        children.length,
      );
      final width = (box.maxWidth - gap * (cols - 1)) / cols;
      return Wrap(
        spacing: gap,
        runSpacing: gap,
        children: [for (final c in children) SizedBox(width: width, child: c)],
      );
    },
  );
}

/// The standard entrance for a block of a screen: fade in and rise a little, staggered by [index].
extension Entrance on Widget {
  Widget enter(int index) => animate(delay: Motion.stagger * index)
      .fadeIn(duration: Motion.medium, curve: Motion.ease)
      .slideY(begin: .06, end: 0, duration: Motion.medium, curve: Motion.ease);
}

/// A page title block used at the top of every module screen.
class PageHeader extends StatelessWidget {
  const PageHeader({
    super.key,
    required this.title,
    required this.subtitle,
    this.icon,
    this.trailing,
  });
  final String title, subtitle;
  final IconData? icon;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final t = Theme.of(context).textTheme;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        if (icon != null) ...[
          Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(
              color: c.accent,
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(icon, color: c.onAccent),
          ),
          const SizedBox(width: 14),
        ],
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: t.headlineSmall),
              const SizedBox(height: 2),
              Text(subtitle, style: t.bodyMedium?.copyWith(color: c.muted)),
            ],
          ),
        ),
        ?trailing,
      ],
    ).enter(0);
  }
}
