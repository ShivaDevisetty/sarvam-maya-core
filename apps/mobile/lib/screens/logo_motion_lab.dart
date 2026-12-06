import 'package:flutter/material.dart';

import '../theme/palettes.dart';
import '../theme/solar_icons.dart';
import '../theme/tokens.dart';
import '../widgets/logo_motion.dart';
import '../widgets/sarvix_icon.dart';

/// The four startup motion concepts side by side for the owner's choice (ADR 0031). Reached only from Appearance in
/// debug builds; the app's real startup doesn't use any of them. Replay, pause, scrub, skip, light or dark, and reduced
/// motion (which shows the finished mark at once, as a real startup would).
class LogoMotionLab extends StatefulWidget {
  const LogoMotionLab({super.key, this.data});

  /// Already loaded (tests); otherwise the lab loads and later disposes its own.
  final LogoMotionData? data;

  @override
  State<LogoMotionLab> createState() => _LogoMotionLabState();
}

class _LogoMotionLabState extends State<LogoMotionLab> with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  LogoMotionData? _data;
  late final AnimationController _play = AnimationController(vsync: this);
  LogoConcept _concept = LogoConcept.continuum;
  bool? _dark;
  bool _reduced = Motion.reduced;
  String? _failed;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _play.addListener(() => setState(() {}));
    final given = widget.data;
    if (given != null) {
      _ready(given);
    } else {
      LogoMotionData.load().then((d) {
        if (!mounted) return d.dispose();
        _ready(d);
      }, onError: (Object e) {
        if (mounted) setState(() => _failed = '$e');
      });
    }
  }

  void _ready(LogoMotionData d) {
    _play.duration = Duration(milliseconds: d.totalMs);
    setState(() => _data = d);
    _replay();
  }

  void _replay() {
    if (_reduced) {
      _play.value = 1;
    } else {
      _play.forward(from: 0);
    }
  }

  // Backgrounded: the preview stops where it is (a real startup would never replay on resume).
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed) _play.stop();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _play.dispose();
    if (widget.data == null) _data?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final d = _data;
    final dark = _dark ?? Theme.of(context).brightness == Brightness.dark;
    final ms = _play.value * (d?.totalMs ?? 1);
    final canSkip = d != null && _play.isAnimating && ms >= d.skipAfterMs;
    return Scaffold(
      appBar: AppBar(title: const Text('Startup motion (preview)')),
      body: d == null
          ? Center(
              child: _failed == null
                  ? const CircularProgressIndicator()
                  : Padding(
                      padding: const EdgeInsets.all(24),
                      child: Text("Couldn't load the motion files (assets/brand/motion): $_failed", textAlign: TextAlign.center),
                    ),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
              children: [
                // One row per concept (rows wrap at any text size; chips can't), the chosen one with its summary.
                for (final k in LogoConcept.values)
                  ListTile(
                    contentPadding: const EdgeInsets.symmetric(horizontal: 12),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.chip)),
                    selected: k == _concept,
                    selectedTileColor: c.container,
                    selectedColor: c.onContainer,
                    title: Text(d.names[k]!, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: k == _concept ? Text(d.summaries[k]!) : null,
                    trailing: k == _concept ? SarvixIcon(SIcon.check, color: c.onContainer) : null,
                    onTap: () {
                      setState(() => _concept = k);
                      _replay();
                    },
                  ),
                const SizedBox(height: 12),
                ClipRRect(
                  borderRadius: BorderRadius.circular(Radii.card),
                  child: Container(
                    key: const ValueKey('logo-motion-stage'),
                    height: 420,
                    color: (dark ? pearlDark : pearlLight).bg,
                    alignment: Alignment.center,
                    child: Semantics(
                      label: '${d.names[_concept]} animation, ${(ms / 1000).toStringAsFixed(1)} seconds',
                      child: LogoMotionFrame(data: d, concept: _concept, ms: ms, dark: dark),
                    ),
                  ),
                ),
                Slider(
                  value: _play.value,
                  semanticFormatterCallback: (v) => '${(v * d.totalMs / 1000).toStringAsFixed(1)} s',
                  onChanged: (v) {
                    _play.stop();
                    _play.value = v;
                  },
                ),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  alignment: WrapAlignment.center,
                  children: [
                    FilledButton(onPressed: _replay, child: const Text('Replay')),
                    OutlinedButton(
                      onPressed: () => _play.isAnimating
                          ? _play.stop()
                          : _play.forward(from: _play.value >= 1 ? 0 : _play.value),
                      child: Text(_play.isAnimating ? 'Pause' : 'Play'),
                    ),
                    OutlinedButton(onPressed: canSkip ? () => _play.value = 1 : null, child: const Text('Skip')),
                  ],
                ),
                const SizedBox(height: 8),
                SwitchListTile(
                  title: const Text('Dark'),
                  value: dark,
                  onChanged: (v) => setState(() => _dark = v),
                ),
                SwitchListTile(
                  title: const Text('Reduced motion'),
                  subtitle: const Text('Shows the finished mark at once'),
                  value: _reduced,
                  onChanged: (v) {
                    setState(() => _reduced = v);
                    _replay();
                  },
                ),
                Text('${d.totalMs / 1000} s in all, skip after ${d.skipAfterMs / 1000} s. Preview only: startup is unchanged.',
                    style: TextStyle(color: c.muted, fontSize: 12)),
              ],
            ),
    );
  }
}
