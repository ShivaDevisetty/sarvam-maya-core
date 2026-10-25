import 'package:flutter/material.dart';

import '../theme/app_theme.dart';
import '../theme/palettes.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

/// Appearance: pick a palette and light/dark/system. The whole app cross-fades between themes.
class AppearanceScreen extends StatelessWidget {
  const AppearanceScreen({super.key, required this.settings});
  final AppearanceSettings settings;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return ListenableBuilder(
      listenable: settings,
      builder: (context, _) => ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const PageHeader(
            title: 'Appearance',
            subtitle: 'Palettes and dark mode. The prototype has 3 of the web app’s 30 palettes.',
            icon: Icons.palette_outlined,
          ),
          const SizedBox(height: 18),
          SurfaceCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Mode', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 12),
                SegmentedButton<ThemeMode>(
                  segments: const [
                    ButtonSegment(
                      value: ThemeMode.light,
                      label: Text('Light'),
                      icon: Icon(Icons.light_mode_outlined),
                    ),
                    ButtonSegment(
                      value: ThemeMode.dark,
                      label: Text('Dark'),
                      icon: Icon(Icons.dark_mode_outlined),
                    ),
                    ButtonSegment(
                      value: ThemeMode.system,
                      label: Text('System'),
                      icon: Icon(Icons.brightness_auto_outlined),
                    ),
                  ],
                  selected: {settings.mode},
                  onSelectionChanged: (s) => settings.setMode(s.first),
                ),
              ],
            ),
          ).enter(1),
          const SizedBox(height: 14),
          SurfaceCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Palette', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 14,
                  runSpacing: 14,
                  children: [
                    for (final p in palettes)
                      _PaletteTile(
                        palette: p,
                        selected: p.id == settings.palette.id,
                        onTap: () => settings.setPalette(p),
                      ),
                  ],
                ),
              ],
            ),
          ).enter(2),
          const SizedBox(height: 14),
          Text(
            'Changes apply instantly and cross-fade over ${Motion.slow.inMilliseconds} ms.',
            style: TextStyle(color: c.muted, fontSize: 12.5),
          ).enter(3),
        ],
      ),
    );
  }
}

class _PaletteTile extends StatelessWidget {
  const _PaletteTile({
    required this.palette,
    required this.selected,
    required this.onTap,
  });
  final Palette palette;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = palette.light;
    return GestureDetector(
      onTap: onTap,
      child: MouseRegion(
        cursor: SystemMouseCursors.click,
        child: AnimatedContainer(
          duration: Motion.medium,
          curve: Motion.ease,
          width: 190,
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: c.surface2,
            borderRadius: BorderRadius.circular(Radii.chip),
            border: Border.all(
              color: selected ? c.accent : c.line,
              width: selected ? 2 : 1,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: SizedBox(
                  height: 56,
                  child: Row(
                    children: [
                      Expanded(flex: 2, child: ColoredBox(color: l.sidebar.bg)),
                      Expanded(
                        flex: 5,
                        child: ColoredBox(
                          color: l.main.bg,
                          child: Center(
                            child: Container(
                              width: 46,
                              height: 16,
                              decoration: BoxDecoration(
                                color: l.main.accent,
                                borderRadius: BorderRadius.circular(8),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      palette.name,
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 13,
                      ),
                    ),
                  ),
                  AnimatedScale(
                    duration: Motion.medium,
                    curve: Motion.ease,
                    scale: selected ? 1 : 0,
                    child: Icon(
                      Icons.check_circle_rounded,
                      size: 18,
                      color: c.accent,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
