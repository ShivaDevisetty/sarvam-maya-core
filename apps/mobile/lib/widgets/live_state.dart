import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';

import '../widgets/sarvix_icon.dart';
import '../theme/solar_icons.dart';
import '../services/live_load.dart';
import '../theme/tokens.dart';
import 'common.dart';

/// A placeholder bar or block in the shape of what is loading, in the theme's track colour (surface3, as for empty
/// progress bars). Put several inside one [Shimmer].
class Skeleton extends StatelessWidget {
  const Skeleton({super.key, this.width, this.height = 14, this.radius = 8});
  final double? width;
  final double height, radius;

  static Color base(AppColors c) => c.surface3;

  @override
  Widget build(BuildContext context) => Container(
        width: width,
        height: height,
        decoration: BoxDecoration(
          color: base(context.colors),
          borderRadius: BorderRadius.circular(radius),
        ),
      );
}

/// A sweep of the card's own colour (surface) across its [Skeleton]s, so they read as loading in light and dark
/// alike; still under reduced motion. Screen readers
/// hear [label] once instead of a row of empty shapes.
class Shimmer extends StatelessWidget {
  const Shimmer({super.key, required this.child, this.label = 'Loading'});
  final Widget child;
  final String label;

  static Color sweep(AppColors c) => c.surface;

  @override
  Widget build(BuildContext context) {
    final still = Semantics(label: label, excludeSemantics: true, child: child);
    if (Motion.reduced) return still;
    return still.animate(onPlay: (c) => c.repeat()).shimmer(
        duration: 1400.ms,
        curve: Curves.easeInOut,
        color: sweep(context.colors));
  }
}

/// A card-shaped placeholder: a title bar, then [rows] rows of an avatar and two lines, or a [block] (a chart).
class SkeletonCard extends StatelessWidget {
  const SkeletonCard(
      {super.key, this.rows = 0, this.block, this.label = 'Loading'});
  final int rows;
  final double? block;
  final String label;

  @override
  Widget build(BuildContext context) => SurfaceCard(
        child: Shimmer(
          label: label,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Skeleton(width: 150, height: 18),
              if (block != null) ...[
                const SizedBox(height: 16),
                Skeleton(height: block!, radius: Radii.field),
              ],
              for (var i = 0; i < rows; i++)
                Padding(
                  padding: const EdgeInsets.only(top: 14),
                  child: Row(
                    children: [
                      const Skeleton(width: 38, height: 38, radius: 12),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            FractionallySizedBox(
                                widthFactor: i.isEven ? .7 : .5,
                                child: const Skeleton()),
                            const SizedBox(height: 6),
                            const FractionallySizedBox(
                                widthFactor: .3, child: Skeleton(height: 10)),
                          ],
                        ),
                      ),
                      const SizedBox(width: 12),
                      const Skeleton(width: 56),
                    ],
                  ),
                ),
            ],
          ),
        ),
      );
}

/// A stat tile's placeholder (a label, a big number, a line), for screens whose figures sit in [Tiles].
class SkeletonTile extends StatelessWidget {
  const SkeletonTile({super.key});

  @override
  Widget build(BuildContext context) => const SurfaceCard(
        child: Shimmer(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Skeleton(width: 90, height: 12),
              SizedBox(height: 12),
              Skeleton(width: 140, height: 24),
              SizedBox(height: 10),
              Skeleton(width: 110, height: 10),
            ],
          ),
        ),
      );
}

/// When the figures on screen are from: "Updated 14:02" while all is well, or, after a failed refresh, a notice
/// that says why and keeps the last real figures on screen, with Retry. Nothing until the first answer.
class LiveStatus extends StatelessWidget {
  const LiveStatus({
    super.key,
    required this.loadedAt,
    required this.failure,
    required this.loading,
    required this.onRetry,
  });
  final DateTime? loadedAt;
  final LoadFailure? failure;
  final bool loading;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final at = loadedAt;
    if (at == null) return const SizedBox.shrink();
    final c = context.colors;
    final time = loadedAtLabel(at);
    final f = failure;
    if (f == null) {
      return Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Text(
          'Updated $time', // each screen says Refreshing… where it already did
          style: TextStyle(fontSize: 12, color: c.muted),
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Semantics(
        liveRegion: true,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: c.surface,
            borderRadius: BorderRadius.circular(Radii.field),
            border: Border.all(color: AppColors.warning.withValues(alpha: .55)),
          ),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 10, 6, 10),
            child: Row(
              children: [
                const SarvixIcon(SIcon.offline,
                    size: 20, color: AppColors.warning),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "Couldn't refresh. Showing what loaded at $time.",
                        style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: c.text),
                      ),
                      const SizedBox(height: 2),
                      Text(f.reason,
                          style: TextStyle(fontSize: 12, color: c.muted)),
                    ],
                  ),
                ),
                _RetryButton(loading: loading, onRetry: onRetry),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The first load failed and there is nothing real to show: why, and Retry. No sample figures stand in.
class LoadFailedCard extends StatelessWidget {
  const LoadFailedCard({
    super.key,
    required this.failure,
    required this.onRetry,
    this.what = 'your figures',
  });
  final LoadFailure failure;
  final VoidCallback onRetry;
  final String what;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return SurfaceCard(
      child: Semantics(
        liveRegion: true,
        child: Column(
          children: [
            SarvixIcon(
              failure == LoadFailure.offline
                  ? SIcon.wifiOff
                  : SIcon.offline,
              size: 36,
              color: c.accent,
            ),
            const SizedBox(height: 8),
            Text("Couldn't load $what",
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 4),
            Text(failure.reason,
                textAlign: TextAlign.center, style: TextStyle(color: c.muted)),
            const SizedBox(height: 14),
            FilledButton.icon(
              onPressed: onRetry,
              icon: const SarvixIcon(SIcon.refresh, size: 18),
              label: const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }
}

/// A plain note in a card for a signed-in account with nothing of this kind yet.
class EmptyNote extends StatelessWidget {
  const EmptyNote(
      {super.key, required this.icon, required this.title, required this.body});
  final String icon;
  final String title, body;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return SurfaceCard(
      child: Column(
        children: [
          SarvixIcon(icon, size: 36, color: c.accent),
          const SizedBox(height: 8),
          Text(title,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 4),
          Text(body,
              textAlign: TextAlign.center, style: TextStyle(color: c.muted)),
        ],
      ),
    );
  }
}

class _RetryButton extends StatelessWidget {
  const _RetryButton({required this.loading, required this.onRetry});
  final bool loading;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => TextButton(
        onPressed: loading ? null : onRetry,
        style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
        child: Text(loading ? 'Trying…' : 'Retry'),
      );
}
