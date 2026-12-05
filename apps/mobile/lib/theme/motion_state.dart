// Pure motion logic, the same rules as the web's lib/motionState.ts (ADR 0029; `npm run check:motionstate` compares
// the thresholds). O05 overlay states, O38 the low-performance verdict, M19 goal celebrations, O27 list moves.
import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';

enum OverlayPhase { idle, opening, open, closing }

enum OverlayEvent { open, opened, close, closed }

OverlayPhase overlayStep(OverlayPhase state, OverlayEvent event) {
  switch (event) {
    case OverlayEvent.open:
      return state == OverlayPhase.idle || state == OverlayPhase.closing ? OverlayPhase.opening : state;
    case OverlayEvent.opened:
      return state == OverlayPhase.opening ? OverlayPhase.open : state;
    case OverlayEvent.close:
      return state == OverlayPhase.opening || state == OverlayPhase.open ? OverlayPhase.closing : state;
    case OverlayEvent.closed:
      return state == OverlayPhase.closing ? OverlayPhase.idle : state;
  }
}

const perfMinSamples = 30;

/// 'lite' when this device can't keep up (median frame over 25 ms, or more than a quarter slower than 30 fps);
/// null until there are enough frames to judge.
String? perfVerdict(List<double> frames) {
  final usable = frames.where((f) => f > 0 && f < 1000).toList();
  if (usable.length < perfMinSamples) return null;
  final sorted = [...usable]..sort();
  final median = sorted[sorted.length ~/ 2];
  final spread = sorted[(sorted.length * .75).floor()] - sorted[(sorted.length * .25).floor()];
  if (median >= 30 && median <= 36 && spread < 4) return 'full'; // a steady 30 Hz cap saves power; it isn't jank
  final slow = usable.where((f) => f > 34).length / usable.length;
  return median > 25 || slow > 0.25 ? 'lite' : 'full';
}

/// Goals this device saw below target and now sees reached; the map to keep for next time.
({List<String> celebrate, Map<String, bool> next}) newlyReached(
    Map<String, bool> seen, Iterable<({String id, bool reached})> goals) {
  final next = <String, bool>{};
  final celebrate = <String>[];
  for (final g in goals) {
    final now = g.reached && seen[g.id] == false;
    if (now && celebrate.isNotEmpty) {
      next[g.id] = false; // its turn comes next time
      continue;
    }
    if (now) celebrate.add(g.id);
    next[g.id] = g.reached;
  }
  return (celebrate: celebrate, next: next);
}

List<T> moveBy<T>(List<T> list, int index, int by) {
  final to = index + by;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  final next = [...list];
  final t = next[index];
  next[index] = next[to];
  next[to] = t;
  return next;
}

/// O38: once the first screen has settled (2 s after it draws, so start-up and shader warm-up aren't counted), watches
/// the frames the app draws while something moves and switches [lite] on when the device can't keep up. A frame's cost
/// is the slower of its build and raster work (they run on separate threads), which over 34 ms means under 30 fps,
/// the same thresholds as the web's frame intervals. Decoration reads [lite] (staggers, celebrations); function never.
class PerfMonitor {
  PerfMonitor._();
  static final lite = ValueNotifier<bool>(false);
  static final List<double> _frames = [];
  static bool _started = false;

  static void start() {
    if (_started) return;
    _started = true;
    SchedulerBinding.instance.addPostFrameCallback((_) {
      Future<void>.delayed(const Duration(seconds: 2), () => SchedulerBinding.instance.addTimingsCallback(_onTimings));
    });
  }

  static void _onTimings(List<FrameTiming> timings) {
    for (final t in timings) {
      final work = t.buildDuration > t.rasterDuration ? t.buildDuration : t.rasterDuration;
      _frames.add(work.inMicroseconds / 1000);
    }
    if (_frames.length < 120) return; // about two seconds of frames that actually moved
    final verdict = perfVerdict(_frames);
    SchedulerBinding.instance.removeTimingsCallback(_onTimings);
    if (verdict == 'lite') lite.value = true;
  }
}
