import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';

import '../data/sample.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

/// Home: a slowly drifting gradient (standing in for the web app's video background) behind a floating glass
/// info bar whose numbers count up.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen>
    with SingleTickerProviderStateMixin {
  late final _drift = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 18),
  )..repeat();

  @override
  void dispose() {
    _drift.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // Reduced motion: the gradient holds still instead of drifting forever.
    if (Motion.reduced && _drift.isAnimating) _drift.stop();
    if (!Motion.reduced && !_drift.isAnimating) _drift.repeat();
    final c = context.colors;
    final now = DateTime.now();
    final yearEnd = DateTime(now.year, 12, 31);
    final daysLeft = yearEnd.difference(now).inDays + 1;
    final yearDone =
        1 -
        daysLeft /
            (DateTime(now.year + 1).difference(DateTime(now.year)).inDays);
    final narrow = MediaQuery.sizeOf(context).width < 700;

    return Stack(
      fit: StackFit.expand,
      children: [
        // Background: two soft blobs of the palette's accents drifting on the page colour.
        AnimatedBuilder(
          animation: _drift,
          builder: (context, _) {
            final a = _drift.value * 2 * math.pi;
            return DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: Alignment(math.cos(a) * .6, math.sin(a) * .5),
                  radius: 1.3,
                  colors: [
                    AppColors.mix(c.bg, c.accent, .55),
                    AppColors.mix(c.bg, c.accent2, .35),
                    c.bg,
                  ],
                  stops: const [0, .45, 1],
                ),
              ),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: RadialGradient(
                    center: Alignment(math.sin(a) * -.7, math.cos(a) * .6),
                    radius: .9,
                    colors: [
                      AppColors.mix(c.bg, AppColors.chart[5], .35),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            );
          },
        ),
        Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Align(
                alignment: Alignment.topRight,
                child:
                    Glass(
                          radius: Radii.pill,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 10,
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.search_rounded,
                                size: 18,
                                color: c.accent,
                              ),
                              const SizedBox(width: 8),
                              Text(
                                'Quick Command',
                                style: TextStyle(
                                  color: c.text,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(width: 10),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  color: c.surface2,
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Text(
                                  '⌘K',
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: c.muted,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        )
                        .animate()
                        .fadeIn(duration: Motion.slow)
                        .slideX(begin: .1, end: 0, curve: Motion.ease),
              ),
              const Spacer(),
              Text(
                    'Good ${now.hour < 12
                        ? 'morning'
                        : now.hour < 17
                        ? 'afternoon'
                        : 'evening'}',
                    style: Theme.of(context).textTheme.displaySmall
                        ?.copyWith(color: c.text),
                  )
                  .animate()
                  .fadeIn(duration: Motion.slow, delay: 120.ms)
                  .slideY(begin: .2, end: 0, curve: Motion.ease),
              const SizedBox(height: 18),
              Glass(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: GridView.count(
                      crossAxisCount: narrow ? 2 : 4,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      childAspectRatio: narrow ? 1.9 : 2.6,
                      children: [
                        _InfoCell(
                          label: 'Date and time',
                          value: Text(_hhmm(now), style: _big(c)),
                          sub: _dayLine(now),
                        ),
                        _InfoCell(
                          label: 'Days left in ${now.year}',
                          value: CountUp(
                            daysLeft.toDouble(),
                            format: (v) => '${v.round()} days',
                            style: _big(c),
                          ),
                          sub:
                              '${(yearDone * 100).round()}% of ${now.year} done',
                        ),
                        _InfoCell(
                          label: 'Reminders',
                          value: CountUp(
                            reminders.today.toDouble(),
                            format: (v) => '${v.round()} today',
                            style: _big(c),
                          ),
                          sub: 'Next: ${reminders.next}',
                        ),
                        _InfoCell(
                          label: 'Net worth',
                          value: CountUp(
                            netWorth.netWorth,
                            format: money,
                            style: _big(c),
                            duration: Motion.chart,
                          ),
                          sub: 'Bank, cards, loans and investments',
                        ),
                      ],
                    ),
                  )
                  .animate()
                  .fadeIn(duration: Motion.slow, delay: 200.ms)
                  .slideY(
                    begin: .25,
                    end: 0,
                    duration: Motion.slow,
                    curve: Motion.ease,
                  ),
            ],
          ),
        ),
      ],
    );
  }

  static TextStyle _big(AppColors c) => TextStyle(
    fontSize: 26,
    fontWeight: FontWeight.w700,
    color: c.text,
    fontFeatures: const [FontFeature.tabularFigures()],
  );
  static String _hhmm(DateTime d) =>
      '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
  static String _dayLine(DateTime d) {
    const days = [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ];
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return '${days[d.weekday - 1]}, ${d.day} ${months[d.month - 1]}';
  }
}

class _InfoCell extends StatelessWidget {
  const _InfoCell({
    required this.label,
    required this.value,
    required this.sub,
  });
  final String label, sub;
  final Widget value;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(label, style: TextStyle(fontSize: 12, color: c.muted)),
          const SizedBox(height: 4),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: value,
          ),
          const SizedBox(height: 2),
          Text(
            sub,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: 12, color: c.muted),
          ),
        ],
      ),
    );
  }
}
