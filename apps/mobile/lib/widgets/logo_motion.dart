import 'dart:convert';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/palettes.dart';
import 'sarvix_icon.dart';

/// The four startup motion concepts (ADR 0031). None is used at startup yet: the owner picks one first. Each animates
/// the Brand Kit V3.2 mark's own seven colour segments (assets/brand/motion, cut from the kit file by
/// apps/web/scripts/make-logo-layers.mjs without redrawing anything), so every concept ends on the exact mark, the
/// hidden S included. The web preview (docs/logo-motion) reads the same motion.json and repeats this maths.
enum LogoConcept { continuum, assembly, signature, prism }

class LogoSegment {
  const LogoSegment({required this.file, required this.colour, required this.cx, required this.cy, required this.angle});
  final String file;
  final Color colour;

  /// The segment's centre (0..1 of the mark) and its angle round the mark (degrees, 0 = up, clockwise).
  final double cx, cy, angle;
}

/// motion.json and the seven decoded layers.
class LogoMotionData {
  LogoMotionData._(this.totalMs, this.skipAfterMs, this.markRestMs, this.lockupIn, this.segments, this.modules,
      this.sPath, this.names, this.summaries, this.images);

  final int totalMs, skipAfterMs, markRestMs;
  final (int, int) lockupIn;
  final List<LogoSegment> segments;
  final List<String> modules;
  final List<List<double>> sPath;
  final Map<LogoConcept, String> names, summaries;
  final List<ui.Image> images;

  static const dir = 'assets/brand/motion';

  static LogoMotionData parse(Map<String, dynamic> json, List<ui.Image> images) {
    final t = json['timeline'] as Map<String, dynamic>;
    final lock = (t['lockupInMs'] as List).cast<num>();
    final concepts = (json['concepts'] as List).cast<Map<String, dynamic>>();
    LogoConcept byId(String id) => LogoConcept.values.byName(id);
    return LogoMotionData._(
      (t['totalMs'] as num).toInt(),
      (t['skipAfterMs'] as num).toInt(),
      (t['markRestMs'] as num).toInt(),
      (lock[0].toInt(), lock[1].toInt()),
      [
        for (final s in (json['segments'] as List).cast<Map<String, dynamic>>())
          LogoSegment(
            file: s['file'] as String,
            colour: Color(int.parse((s['colour'] as String).substring(1), radix: 16) | 0xFF000000),
            cx: (s['cx'] as num).toDouble(),
            cy: (s['cy'] as num).toDouble(),
            angle: (s['angle'] as num).toDouble(),
          ),
      ],
      (json['modules'] as List).cast<String>(),
      [for (final p in json['sPath'] as List) (p as List).cast<num>().map((v) => v.toDouble()).toList()],
      {for (final c in concepts) byId(c['id'] as String): c['name'] as String},
      {for (final c in concepts) byId(c['id'] as String): c['summary'] as String},
      images,
    );
  }

  static Future<LogoMotionData> load([AssetBundle? bundle]) async {
    final b = bundle ?? rootBundle;
    final json = jsonDecode(await b.loadString('$dir/motion.json')) as Map<String, dynamic>;
    final images = <ui.Image>[];
    for (final s in (json['segments'] as List).cast<Map<String, dynamic>>()) {
      final bytes = await b.load('$dir/${s['file']}');
      final codec = await ui.instantiateImageCodec(bytes.buffer.asUint8List());
      images.add((await codec.getNextFrame()).image);
    }
    return parse(json, images);
  }

  void dispose() {
    for (final i in images) {
      i.dispose();
    }
  }

  /// The hidden S's centre line inside [r] (the mark's square).
  Path sPathIn(Rect r) {
    Offset at(double x, double y) => Offset(r.left + x * r.width, r.top + y * r.height);
    final p = Path()..moveTo(at(sPath[0][0], sPath[0][1]).dx, at(sPath[0][0], sPath[0][1]).dy);
    for (final c in sPath.skip(1)) {
      final a = at(c[0], c[1]), b = at(c[2], c[3]), e = at(c[4], c[5]);
      p.cubicTo(a.dx, a.dy, b.dx, b.dy, e.dx, e.dy);
    }
    return p;
  }
}

double span(double ms, num from, num to) => ((ms - from) / (to - from)).clamp(0.0, 1.0);
double easeOut(double x) => 1 - math.pow(1 - x, 3).toDouble();
double easeInOut(double x) => x < .5 ? 4 * x * x * x : 1 - math.pow(-2 * x + 2, 3).toDouble() / 2;

/// Where one segment is at [ms]: an offset in fractions of the mark, a scale round the mark's centre, an opacity.
class SegmentPose {
  const SegmentPose(this.dx, this.dy, this.scale, this.alpha);
  final double dx, dy, scale, alpha;
  static const rest = SegmentPose(0, 0, 1, 1);

  @override
  bool operator ==(Object other) =>
      other is SegmentPose && other.dx == dx && other.dy == dy && other.scale == scale && other.alpha == alpha;
  @override
  int get hashCode => Object.hash(dx, dy, scale, alpha);
}

/// Each concept's segment choreography. From markRestMs on every segment is at rest, so the mark is the kit file.
SegmentPose segmentPose(LogoConcept c, int i, double ms, LogoMotionData d) {
  if (ms >= d.markRestMs) return SegmentPose.rest;
  final s = d.segments[i];
  switch (c) {
    case LogoConcept.continuum: // the ribbons hand over to the pieces, which settle while the mark turns
      final k = easeOut(span(ms, 1250 + 50 * i, 1950 + 50 * i));
      return SegmentPose(0, 0, .94 + .06 * k, k);
    case LogoConcept.assembly: // each piece slides in along its own line, one after another, and locks
      final start = 100 + 110 * i;
      final k = easeOut(span(ms, start, start + 700));
      final vx = s.cx - .5, vy = s.cy - .5, len = math.sqrt(vx * vx + vy * vy);
      final dist = .55 + .07 * ((i * 3) % 7);
      return SegmentPose(vx / len * dist * (1 - k), vy / len * dist * (1 - k), 1, span(ms, start, start + 250));
    case LogoConcept.signature: // the swirl opens outwards around the drawn S
      final k = easeOut(span(ms, 1150 + 70 * i, 1750 + 70 * i));
      return SegmentPose(0, 0, .85 + .15 * k, k);
    case LogoConcept.prism: // the petals fold in and the pieces settle from slightly larger
      final k = easeOut(span(ms, 1150 + 40 * i, 1850 + 40 * i));
      return SegmentPose(0, 0, 1.08 - .08 * k, k);
  }
}

/// Continuum Flow's turn: the whole mark turns about its upright axis and comes square (radians).
double markTurn(LogoConcept c, double ms, LogoMotionData d) =>
    c == LogoConcept.continuum && ms < d.markRestMs ? .5 * (1 - easeOut(span(ms, 1250, d.markRestMs))) : 0;

/// One frame of a concept at [ms]: the mark ([size] square) and the lockup under it. The effects reach outside the
/// mark's square; give it room.
class LogoMotionFrame extends StatelessWidget {
  const LogoMotionFrame({super.key, required this.data, required this.concept, required this.ms, this.size = 160, required this.dark});
  final LogoMotionData data;
  final LogoConcept concept;
  final double ms, size;
  final bool dark;

  @override
  Widget build(BuildContext context) {
    final n = dark ? pearlDark : pearlLight;
    final lock = easeOut(span(ms, data.lockupIn.$1, data.lockupIn.$2));
    return ExcludeSemantics(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          SizedBox.square(
            dimension: size,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Positioned.fill(child: CustomPaint(painter: _LogoPainter(data, concept, ms, dark))),
                if (concept == LogoConcept.continuum) ..._moduleTiles(),
              ],
            ),
          ),
          SizedBox(height: size * .16),
          Opacity(
            opacity: lock,
            child: Transform.translate(
              offset: Offset(0, 8 * (1 - lock)),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Image.asset('assets/brand/wordmark-${dark ? 'dark' : 'light'}.png', width: size * 1.15),
                  SizedBox(height: size * .06),
                  // The lockup is the English brand line: left to right even in a right-to-left language.
                  Text('Everything That Matters. One Place.',
                      textDirection: TextDirection.ltr,
                      textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.bodyMedium!.copyWith(color: n.ink2, fontSize: 14, fontWeight: FontWeight.w500)),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  // Continuum Flow opens on the seven modules: each in its segment's colour, round the mark, before it turns into light.
  List<Widget> _moduleTiles() {
    final out = <Widget>[];
    final tile = size * .2;
    for (final (i, s) in data.segments.indexed) {
      final appear = easeOut(span(ms, 60 * i, 60 * i + 300));
      final gone = span(ms, 700, 1100);
      final alpha = appear * (1 - gone);
      if (alpha <= 0) continue;
      final a = s.angle * math.pi / 180;
      final centre = Offset(size / 2 + math.sin(a) * size * .78, size / 2 - math.cos(a) * size * .78);
      out.add(Positioned(
        left: centre.dx - tile / 2,
        top: centre.dy - tile / 2,
        child: Opacity(
          opacity: alpha,
          child: Transform.scale(
            scale: (.9 + .1 * appear) * (1 - .4 * gone),
            child: Container(
              width: tile,
              height: tile,
              decoration: BoxDecoration(color: s.colour, borderRadius: BorderRadius.circular(tile * .3)),
              alignment: Alignment.center,
              child: SarvixIcon(data.modules[i], size: tile * .56, color: Colors.white, iconStyle: 'bold-duotone'),
            ),
          ),
        ),
      ));
    }
    return out;
  }
}

class _LogoPainter extends CustomPainter {
  _LogoPainter(this.d, this.concept, this.ms, this.dark);
  final LogoMotionData d;
  final LogoConcept concept;
  final double ms;
  final bool dark;

  @override
  void paint(Canvas canvas, Size size) {
    final m = size.width;
    final mark = Offset.zero & size;
    final centre = mark.center;
    if (concept == LogoConcept.prism) _prism(canvas, m, centre);

    // The kit mark's seven pieces, each where its concept has it.
    canvas.save();
    final turn = markTurn(concept, ms, d);
    if (turn != 0) {
      canvas.translate(centre.dx, centre.dy);
      canvas.transform((Matrix4.identity()..setEntry(3, 2, .0012)..rotateY(turn)).storage);
      canvas.translate(-centre.dx, -centre.dy);
    }
    for (final (i, img) in d.images.indexed) {
      final p = segmentPose(concept, i, ms, d);
      if (p.alpha <= 0) continue;
      canvas.save();
      canvas.translate(centre.dx + p.dx * m, centre.dy + p.dy * m);
      canvas.scale(p.scale);
      canvas.translate(-centre.dx, -centre.dy);
      canvas.drawImageRect(img, Offset.zero & Size(img.width.toDouble(), img.height.toDouble()), mark,
          Paint()
            ..filterQuality = FilterQuality.medium
            ..color = Color.fromRGBO(0, 0, 0, p.alpha));
      canvas.restore();
    }
    canvas.restore();

    if (concept == LogoConcept.continuum) _ribbons(canvas, m, centre, mark);
    if (concept == LogoConcept.signature) _signature(canvas, m, centre, mark);
  }

  // Continuum Flow: each module's ribbon of light sweeps in and runs along the hidden S, then fades as the mark lands.
  void _ribbons(Canvas canvas, double m, Offset centre, Rect mark) {
    final fade = 1 - span(ms, 1700, 2050);
    if (fade <= 0 || ms < 600) return;
    final s = d.sPathIn(mark).computeMetrics().first;
    for (final (i, seg) in d.segments.indexed) {
      final head = easeInOut(span(ms, 600 + 40 * i, 1400 + 40 * i));
      final tail = easeInOut(span(ms, 1100 + 40 * i, 1850));
      if (head <= tail) continue;
      final a = seg.angle * math.pi / 180;
      final p0 = centre + Offset(math.sin(a), -math.cos(a)) * m * .78;
      final p1 = centre + Offset(math.sin(a + .7), -math.cos(a + .7)) * m * .55;
      final on = s.getTangentForOffset(s.length * i / 6)!;
      final p3 = on.position;
      final p2 = p3 - on.vector * m * .25;
      final path = Path()
        ..moveTo(p0.dx, p0.dy)
        ..cubicTo(p1.dx, p1.dy, p2.dx, p2.dy, p3.dx, p3.dy);
      final metric = path.computeMetrics().first;
      final part = metric.extractPath(metric.length * tail, metric.length * head);
      canvas.drawPath(part, _stroke(seg.colour.withValues(alpha: .45 * fade), m * .09, blur: m * .03));
      canvas.drawPath(part, _stroke(seg.colour.withValues(alpha: .95 * fade), m * .05));
    }
  }

  // Signature S: one S of light is drawn, turns through a fold, and the swirl opens around it; it fades into the
  // mark's own hidden S.
  void _signature(Canvas canvas, double m, Offset centre, Rect mark) {
    final alpha = 1 - span(ms, 1700, 2200);
    if (alpha <= 0) return;
    final head = easeInOut(span(ms, 0, 950));
    if (head <= 0) return;
    final metric = d.sPathIn(mark).computeMetrics().first;
    final part = metric.extractPath(0, metric.length * head);
    // Turns to edge-on and back (never past it, so the S is never seen mirrored).
    final fold = math.cos(math.pi / 2 * math.sin(math.pi * span(ms, 950, 1550)));
    canvas.save();
    canvas.translate(centre.dx, centre.dy);
    canvas.scale(fold, 1);
    canvas.translate(-centre.dx, -centre.dy);
    final glow = dark ? const Color(0xFF4FC2BC) : const Color(0xFF2BB3A8);
    final core = dark ? const Color(0xFFE8FFFB) : const Color(0xFF067F7B);
    canvas.drawPath(part, _stroke(glow.withValues(alpha: .5 * alpha), m * .13, blur: m * .04));
    canvas.drawPath(part, _stroke(core.withValues(alpha: alpha), m * .06));
    if (head < 1) {
      final tip = metric.getTangentForOffset(metric.length * head)!.position;
      canvas.drawCircle(tip, m * .05, Paint()..color = glow.withValues(alpha: .8 * alpha)..maskFilter = MaskFilter.blur(BlurStyle.normal, m * .03));
    }
    canvas.restore();
  }

  // Prism Bloom: a pearl of light, seven colours split from it and open like a flower (no spinning), then fold into
  // their own pieces of the mark.
  void _prism(Canvas canvas, double m, Offset centre) {
    final pearl = m * .09 * easeOut(span(ms, 0, 450));
    final pearlAlpha = 1 - span(ms, 900, 1500);
    if (pearl > 0 && pearlAlpha > 0) {
      final halo = dark ? const Color(0xFF4FC2BC) : const Color(0xFF7FCFC8);
      canvas.drawCircle(centre, pearl * 2.2,
          Paint()..color = halo.withValues(alpha: .35 * pearlAlpha)..maskFilter = MaskFilter.blur(BlurStyle.normal, pearl));
      canvas.drawCircle(centre, pearl,
          Paint()
            ..shader = ui.Gradient.radial(centre, pearl, [
              Colors.white.withValues(alpha: pearlAlpha),
              const Color(0xFFDCEFF3).withValues(alpha: pearlAlpha),
            ]));
    }
    final e = easeOut(span(ms, 450, 1100));
    final f = easeInOut(span(ms, 1100, 1750));
    if (e <= 0 || f >= 1) return;
    for (final s in d.segments) {
      final a = s.angle * math.pi / 180;
      final bloom = centre + Offset(math.sin(a), -math.cos(a)) * m * .36 * e;
      final home = Offset(s.cx * m, s.cy * m);
      final at = Offset.lerp(bloom, home, f)!;
      final shrink = 1 - .6 * f;
      canvas.save();
      canvas.translate(at.dx, at.dy);
      canvas.rotate(a);
      canvas.drawOval(
        Rect.fromCenter(center: Offset.zero, width: m * .14 * e * shrink, height: m * .32 * e * shrink),
        Paint()..color = s.colour.withValues(alpha: .9 * (1 - f) * math.min(1, e * 2)),
      );
      canvas.restore();
    }
  }

  Paint _stroke(Color c, double width, {double? blur}) => Paint()
    ..style = PaintingStyle.stroke
    ..strokeCap = StrokeCap.round
    ..strokeJoin = StrokeJoin.round
    ..strokeWidth = width
    ..color = c
    ..maskFilter = blur == null ? null : MaskFilter.blur(BlurStyle.normal, blur);

  @override
  bool shouldRepaint(_LogoPainter old) => old.ms != ms || old.concept != concept || old.dark != dark || old.d != d;
}
