import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:lottie/lottie.dart';

import '../widgets/sarvix_icon.dart';
import '../theme/solar_icons.dart';
import '../theme/motion_state.dart';
import '../theme/tokens.dart';

/// A party for a rare moment (ADR 0029, P06, M19), the same as the web's components/ui/Celebration.tsx: only for
/// something that really just happened, such as a savings goal reached. The badge winds up a little first (M07, 6%),
/// the original Lottie animation plays (assets/lottie/goal-reached.json, recoloured to the account's accent), the words
/// follow 60 ms behind (M11), and the phone gives one success buzz. A tap dismisses it and it leaves by itself. With
/// reduced motion or on a slow phone (PerfMonitor) it's a still card with a check.
Future<void> showCelebration(BuildContext context, {required String title, required String line}) {
  HapticFeedback.mediumImpact();
  return showGeneralDialog<void>(
    context: context,
    barrierDismissible: true,
    barrierLabel: 'Dismiss',
    barrierColor: Colors.black26,
    transitionDuration: Motion.dialog,
    pageBuilder: (context, _, __) => CelebrationCard(title: title, line: line, autoClose: true),
  );
}

class CelebrationCard extends StatefulWidget {
  const CelebrationCard({super.key, required this.title, required this.line, this.autoClose = false});
  final String title, line;

  /// Leaves by itself after 2.6 s, closing only its own dialog: if something has opened on top meanwhile, it waits.
  final bool autoClose;

  @override
  State<CelebrationCard> createState() => _CelebrationCardState();
}

class _CelebrationCardState extends State<CelebrationCard> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    if (widget.autoClose) _timer = Timer(const Duration(milliseconds: 2600), _close);
  }

  void _close() {
    if (!mounted) return;
    final route = ModalRoute.of(context);
    if (route == null || !route.isActive) return;
    if (route.isCurrent) {
      Navigator.of(context).pop();
    } else {
      Navigator.of(context).removeRoute(route);
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final title = widget.title, line = widget.line;
    final c = context.colors;
    final still = MediaQuery.disableAnimationsOf(context) || PerfMonitor.lite.value;
    final badge = still
        ? CircleAvatar(radius: 40, backgroundColor: c.container, child: SarvixIcon(SIcon.check, size: 40, color: c.onContainer))
        : Lottie.asset(
            'assets/lottie/goal-reached.json',
            width: 160,
            height: 160,
            repeat: false,
            delegates: LottieDelegates(values: [
              ValueDelegate.strokeColor(const ['check', '**'], value: c.accent),
              ValueDelegate.strokeColor(const ['ring', '**'], value: c.accent),
              ValueDelegate.color(const ['disc', '**'], value: c.accent2),
              for (var i = 0; i < 8; i++) ValueDelegate.color(['dot$i', '**'], value: i.isOdd ? c.accent2 : c.accent),
            ]),
          );
    final words = Column(mainAxisSize: MainAxisSize.min, children: [
      Text(title, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600, color: c.text)),
      const SizedBox(height: 2),
      Text(line, textAlign: TextAlign.center, style: TextStyle(color: c.muted)),
    ]);
    final card = Material(
      color: c.surface,
      elevation: 6,
      shadowColor: c.shadow,
      borderRadius: BorderRadius.circular(Radii.card),
      child: GestureDetector(
        onTap: () => Navigator.of(context).maybePop(),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 16, 24, 24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 280),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              SizedBox(width: 160, height: 160, child: Center(child: badge)),
              if (still) words else words.animate(delay: const Duration(milliseconds: 150)).fadeIn(duration: Motion.fast).slideY(begin: .15, end: 0, curve: Motion.ease),
            ]),
          ),
        ),
      ),
    );
    return Center(
      child: SingleChildScrollView( // a phone on its side with large text: the card scrolls rather than overflows
        padding: const EdgeInsets.all(16),
        child: Semantics(
        liveRegion: true,
        label: '$title. $line',
        child: still
            ? card
            : card.animate().custom(
                  duration: const Duration(milliseconds: 320),
                  curve: Motion.ease,
                  // The wind-up (M07): down to 94% for the first third, then back to full size.
                  builder: (_, v, child) => Transform.scale(scale: v < .3 ? 1 - .06 * (v / .3) : .94 + .06 * ((v - .3) / .7), child: child),
                ),
        ),
      ),
    );
  }
}
