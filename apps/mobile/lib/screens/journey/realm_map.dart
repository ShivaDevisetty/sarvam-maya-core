import 'package:flutter/material.dart';

import '../../widgets/sarvix_icon.dart';
import '../../theme/solar_icons.dart';
import '../../models/life_milestone.dart';
import '../../services/api_client.dart';
import '../../theme/tokens.dart';
import '../../widgets/common.dart';

enum Atmosphere {
  dawn('Dawn'),
  day('Day'),
  twilight('Twilight');

  const Atmosphere(this.label);
  final String label;
}

/// The scheme's own colours for each atmosphere (DESIGN.md, My Journey). Night stays dark in both modes:
/// onContainer in light mode, container in dark mode, with the other one of the pair for what's drawn on it.
({Color sky, Color label, Color glow}) _skyOf(AppColors c, Atmosphere a, bool dark) => switch (a) {
      Atmosphere.dawn => (sky: c.tintPeach, label: c.text, glow: c.tintYellow),
      Atmosphere.day => (sky: c.tintYellow, label: c.text, glow: c.tintYellow),
      Atmosphere.twilight => (sky: dark ? c.container : c.onContainer, label: dark ? c.onContainer : c.container, glow: dark ? c.onContainer : c.tintYellow),
    };

const _icons = {
  'meadows': SIcon.home,
  'grove': SIcon.education,
  'arena': SIcon.flag,
  'valley': SIcon.bankAccount,
  'citadel': SIcon.shield,
  'estate': SIcon.home,
  'peaks': SIcon.landscape,
};

/// The Living Realm on the phone: the same map as the web app, fitted to the screen's width and free to pan and pinch.
/// Tap a marker for its story, or an area's name for everything in it.
class RealmMap extends StatefulWidget {
  const RealmMap({super.key, required this.milestones, required this.atmosphere, required this.onChanged});
  final List<LifeMilestone> milestones;
  final Atmosphere atmosphere;
  final VoidCallback onChanged;

  @override
  State<RealmMap> createState() => _RealmMapState();
}

class _RealmMapState extends State<RealmMap> {
  final _view = TransformationController();
  double? _fitted;

  @override
  void dispose() {
    _view.dispose();
    super.dispose();
  }

  void _open(LifeMilestone m) async {
    final changed = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, showDragHandle: true, builder: (_) => _LandmarkSheet(milestone: m));
    if (changed == true) widget.onChanged();
  }

  void _openBiome(RealmBiome b) async {
    final here = widget.milestones.where((m) => biomeOf(m) == b.id).toList();
    final picked = await showModalBottomSheet<LifeMilestone>(context: context, showDragHandle: true, builder: (context) => _BiomeSheet(biome: b, milestones: here));
    if (picked != null) _open(picked);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final sky = _skyOf(c, widget.atmosphere, dark);
    final counts = <String, int>{};
    final markers = [
      for (final m in widget.milestones)
        () {
          final biome = biomeOf(m);
          final n = counts[biome] ?? 0;
          counts[biome] = n + 1;
          return (m: m, at: markerPosition(m, biome, n));
        }(),
    ];
    return LayoutBuilder(builder: (context, box) {
      final scale = box.maxWidth / realmSize.width;
      if (_fitted != scale) {
        _fitted = scale;
        _view.value = Matrix4.diagonal3Values(scale, scale, 1);
      }
      return ClipRRect(
        borderRadius: BorderRadius.circular(Radii.card),
        child: SizedBox(
          height: realmSize.height * scale,
          child: InteractiveViewer(
            transformationController: _view,
            constrained: false,
            minScale: scale,
            maxScale: scale * 4,
            boundaryMargin: EdgeInsets.zero,
            child: SizedBox(
              width: realmSize.width,
              height: realmSize.height,
              child: Stack(
                children: [
                  Positioned.fill(child: CustomPaint(painter: _RealmPainter(c, widget.atmosphere, sky.sky, sky.glow, dark))),
                  for (final b in realmBiomes) ...[
                    Positioned(left: b.x - 22, top: b.y - 18, child: SarvixIcon(_icons[b.id]!, size: 44, color: c.muted)),
                    Positioned(
                      left: b.x - 120,
                      width: 240,
                      top: b.y - 70,
                      child: Semantics(
                        button: true,
                        label: '${b.name}: ${counts[b.id] ?? 0} milestones',
                        child: GestureDetector(
                          onTap: () => _openBiome(b),
                          child: Text(b.name, textAlign: TextAlign.center, style: TextStyle(color: sky.label, fontSize: 18, fontWeight: FontWeight.w600)),
                        ),
                      ),
                    ),
                  ],
                  for (final (:m, :at) in markers)
                    Positioned(left: at.x - 20, top: at.y - 20, child: _Marker(milestone: m, onTap: () => _open(m))),
                ],
              ),
            ),
          ),
        ),
      );
    });
  }
}

class _Marker extends StatelessWidget {
  const _Marker({required this.milestone, required this.onTap});
  final LifeMilestone milestone;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final s = milestone.status;
    final p = milestone.progress;
    return Semantics(
      button: true,
      label: '${milestone.title}, ${milestone.year}',
      child: GestureDetector(
        onTap: onTap,
        child: SizedBox(
          width: 40,
          height: 40,
          child: Stack(
            alignment: Alignment.center,
            children: [
              if (p != null) SizedBox(width: 38, height: 38, child: CircularProgressIndicator(value: p.ratio, strokeWidth: 3, color: c.accent, backgroundColor: Colors.transparent)),
              Container(
                width: 26,
                height: 26,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: s == 'COMPLETED' ? c.accent : s == 'IN_PROGRESS' ? c.tintYellow : c.surface,
                  border: Border.all(color: s == 'COMPLETED' ? c.surface : c.accent, width: 3),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The sky, the path between areas, the ground of each area, and at twilight the stars and lanterns.
class _RealmPainter extends CustomPainter {
  _RealmPainter(this.c, this.atmosphere, this.sky, this.glow, this.dark);
  final AppColors c;
  final Atmosphere atmosphere;
  final Color sky, glow;
  final bool dark;

  static const _lanterns = [(190.0, 400.0), (330.0, 230.0), (450.0, 300.0), (560.0, 360.0), (700.0, 360.0), (820.0, 290.0), (740.0, 180.0), (160.0, 530.0), (600.0, 520.0), (900.0, 520.0)];

  Color _ground(String id) => switch (id) {
        'meadows' => c.tintMint,
        'grove' => c.tintSky,
        'arena' => c.tintPink,
        'valley' => c.surface2,
        'citadel' => c.surface,
        'estate' => atmosphere == Atmosphere.dawn ? c.tintYellow : c.tintPeach,
        _ => c.surface3,
      };

  @override
  void paint(Canvas canvas, Size size) {
    final night = atmosphere == Atmosphere.twilight;
    canvas.drawRect(Offset.zero & size, Paint()..color = sky);
    if (night) {
      for (final (x, y) in [(80.0, 60.0), (220.0, 40.0), (520.0, 70.0), (690.0, 40.0), (960.0, 60.0), (330.0, 90.0)]) {
        canvas.drawCircle(Offset(x, y), 2, Paint()..color = glow);
      }
    }
    // The path from first school to the far future, dashed, under the areas.
    final path = Paint()
      ..color = (night ? glow : c.onContainer).withValues(alpha: .55)
      ..strokeWidth = 4
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < realmBiomes.length - 1; i++) {
      final a = Offset(realmBiomes[i].x, realmBiomes[i].y), b = Offset(realmBiomes[i + 1].x, realmBiomes[i + 1].y);
      final steps = ((b - a).distance / 20).floor();
      for (var s = 0; s < steps; s++) {
        canvas.drawLine(Offset.lerp(a, b, s / steps)!, Offset.lerp(a, b, (s + .5) / steps)!, path);
      }
    }
    for (final b in realmBiomes) {
      final oval = Rect.fromCenter(center: Offset(b.x, b.y + 30), width: 240, height: 140);
      canvas.drawOval(oval, Paint()..color = _ground(b.id));
      canvas.drawOval(oval, Paint()..color = c.line..style = PaintingStyle.stroke..strokeWidth = 2);
    }
    if (night) {
      for (final (x, y) in _lanterns) {
        canvas.drawCircle(Offset(x, y), 14, Paint()..color = glow.withValues(alpha: .25));
        canvas.drawCircle(Offset(x, y), 4, Paint()..color = glow);
      }
    }
  }

  @override
  bool shouldRepaint(_RealmPainter old) => old.atmosphere != atmosphere || old.sky != sky || old.dark != dark || old.c != c;
}

/// One landmark: the milestone's story, and for a goal a slider to move its progress.
class _LandmarkSheet extends StatefulWidget {
  const _LandmarkSheet({required this.milestone});
  final LifeMilestone milestone;

  @override
  State<_LandmarkSheet> createState() => _LandmarkSheetState();
}

class _LandmarkSheetState extends State<_LandmarkSheet> {
  late double _value = widget.milestone.progress?.current ?? 0;
  bool _busy = false;

  Future<void> _save() async {
    final keys = LifeMilestone.progressKeys[widget.milestone.subCategory]!;
    setState(() => _busy = true);
    try {
      await ApiClient.instance.updateMilestone(widget.milestone.id, {'metrics': {...widget.milestone.metrics, keys.$1: _value}});
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) {
        setState(() => _busy = false);
        showApiError(context, e, 'Couldn\'t save the progress. Try again.');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final m = widget.milestone;
    final p = m.progress;
    final unit = m.subCategory == 'GOLD' ? ' g' : '';
    final place = [m.institutionOrOrg, m.location].whereType<String>().join(' · ');
    String fmt(double v) => v == v.roundToDouble() ? v.toStringAsFixed(0) : v.toStringAsFixed(1);
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(m.title, style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 4),
            Text([m.year, if (place.isNotEmpty) place].join(' · '), style: TextStyle(color: c.muted)),
            if (m.description.isNotEmpty) ...[const SizedBox(height: 12), Text(m.description)],
            if (p != null) ...[
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(child: Text('${fmt(_value)}$unit of ${fmt(p.target)}$unit')),
                  Text('${(_value / p.target * 100).clamp(0, 100).round()}%', style: const TextStyle(fontWeight: FontWeight.w600)),
                ],
              ),
              Slider(value: _value.clamp(0, p.target), max: p.target, onChanged: (v) => setState(() => _value = v), label: fmt(_value)),
              Align(
                alignment: Alignment.centerRight,
                child: FilledButton(onPressed: _busy || _value == p.current ? null : _save, child: Text(_busy ? 'Saving…' : 'Save progress')),
              ),
            ],
            if (m.skillsOrTags.isNotEmpty) ...[
              const SizedBox(height: 12),
              Wrap(spacing: 6, runSpacing: 6, children: [for (final t in m.skillsOrTags) Chip(label: Text(t), visualDensity: VisualDensity.compact)]),
            ],
          ],
        ),
      ),
    );
  }
}

/// An area of the realm: what it holds; tapping one opens its landmark.
class _BiomeSheet extends StatelessWidget {
  const _BiomeSheet({required this.biome, required this.milestones});
  final RealmBiome biome;
  final List<LifeMilestone> milestones;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(biome.name, style: Theme.of(context).textTheme.titleLarge),
            Text(biome.blurb, style: TextStyle(color: c.muted)),
            const SizedBox(height: 8),
            if (milestones.isEmpty) Text('Nothing here yet. Add a milestone and it appears in its area of the map.', style: TextStyle(color: c.muted)),
            for (final m in milestones)
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(m.title),
                trailing: Text(m.year, style: TextStyle(color: c.muted)),
                onTap: () => Navigator.pop(context, m),
              ),
          ],
        ),
      ),
    );
  }
}
