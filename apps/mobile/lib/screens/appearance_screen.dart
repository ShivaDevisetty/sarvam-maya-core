import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'logo_motion_lab.dart';

import '../widgets/sarvix_icon.dart';
import '../theme/solar_icons.dart';
import '../theme/app_theme.dart';
import '../theme/palettes.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';
import '../widgets/storage_card.dart';

/// Appearance, as Sarvix's settings (like the web app's Settings › Appearance): accent colour, the colourful style, full black
/// dark mode and theme, plus the sidebar's order. The whole app cross-fades between themes.
class AppearanceScreen extends StatelessWidget {
  const AppearanceScreen({super.key, required this.settings, this.onSignOut, this.lead = const []});
  final AppearanceSettings settings;
  // Phones have no sidebar, so Sign out sits at the end of this screen.
  final VoidCallback? onSignOut;
  // What Settings › Appearance adds above the rest, scrolling with it.
  final List<Widget> lead;

  static const _modules = ['Home', 'To-Do', 'My Journey', 'Cashflow', 'Wealth', 'My IDs', 'Files', 'Appearance'];

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final t = Theme.of(context).textTheme;
    return ListenableBuilder(
      listenable: settings,
      builder: (context, _) {
        final you = settings.style != ColourStyle.standard;
        return PageFrame(
          title: 'Appearance',
          subtitle: 'Colours, theme and the sidebar.',
          children: [
            ...lead,
            SurfaceCard(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Column(
                children: [
                  _Row(
                    icon: SIcon.appearance,
                    title: 'Accent colour',
                    subtitle: 'Select a colour theme for the interface',
                    below: Wrap(
                      spacing: 10,
                      runSpacing: 10,
                      children: [
                        for (final colour in [defaultAccent, ...accentPresets])
                          _Swatch(
                            colour: colour,
                            selected: colour == settings.accent,
                            onTap: () => settings.setAccent(colour),
                          ),
                      ],
                    ),
                  ),
                  _Row(
                    icon: SIcon.appearance,
                    title: 'Palette colours',
                    subtitle: 'The earlier two-colour palettes: the sidebar in its colours, the app from its accent',
                    below: Wrap(
                      spacing: 10,
                      runSpacing: 10,
                      children: [
                        for (final p in paletteAccents)
                          _Swatch(
                            colour: p.accent,
                            pair: p.swatch,
                            label: p.name,
                            selected: p.accent == settings.accent,
                            onTap: () => settings.setAccent(p.accent),
                          ),
                      ],
                    ),
                  ),
                  _Row(
                    icon: SIcon.brush,
                    title: 'Colourful style',
                    subtitle: 'Use a colourful interface made from the accent colour',
                    trailing: Switch(
                      value: you,
                      onChanged: (on) {
                        HapticFeedback.selectionClick(); // a tick on a switch (P06)
                        settings.setStyle(on ? ColourStyle.materialYou : ColourStyle.standard);
                      },
                    ),
                  ),
                  _Row(
                    icon: SIcon.theme,
                    title: 'Full black dark mode',
                    subtitle: you ? 'Keep the dark background black with the colourful style on' : 'Turn on the colourful style to use this',
                    trailing: Switch(
                      value: settings.style == ColourStyle.materialYouBlack,
                      onChanged: you
                          ? (on) {
                              HapticFeedback.selectionClick();
                              settings.setStyle(on ? ColourStyle.materialYouBlack : ColourStyle.materialYou);
                            }
                          : null,
                    ),
                  ),
                  _Row(
                    icon: SIcon.themeAuto,
                    title: 'Theme',
                    subtitle: 'Light, dark, or follow this device',
                    below: Segmented<ThemeMode>(
                      options: const [(ThemeMode.light, 'Light'), (ThemeMode.dark, 'Dark'), (ThemeMode.system, 'System')],
                      value: settings.mode,
                      onChanged: settings.setMode,
                    ),
                  ),
                ],
              ),
            ).enter(1),
            const SizedBox(height: 14),
            SurfaceCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(child: Text('Sidebar', style: t.titleMedium)),
                      TextButton.icon(
                        onPressed: settings.order == null ? null : () => settings.setOrder(null),
                        icon: const SarvixIcon(SIcon.reset),
                        label: const Text('Reset'),
                      ),
                    ],
                  ),
                  Text('Drag to reorder the modules.', style: t.bodySmall),
                  const SizedBox(height: 8),
                  ReorderableListView(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    buildDefaultDragHandles: false,
                    onReorderItem: (from, to) {
                      final order = [...(settings.order ?? _modules)];
                      order.insert(to, order.removeAt(from));
                      settings.setOrder(order);
                    },
                    children: [
                      for (final (i, label) in (settings.order ?? _modules).indexed)
                        ListTile(
                          key: ValueKey(label),
                          contentPadding: const EdgeInsets.symmetric(horizontal: 8),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.chip)),
                          title: Text(label, style: const TextStyle(fontSize: 16)),
                          trailing: ReorderableDragStartListener(
                            index: i,
                            child: SarvixIcon(SIcon.dragHandle, color: c.secondary),
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ).enter(2),
            const SizedBox(height: 14),
            const StorageCard().enter(3),
            if (onSignOut != null && MediaQuery.sizeOf(context).width < kWideLayout) ...[
              const SizedBox(height: 14),
              SurfaceCard(
                padding: EdgeInsets.zero,
                child: ListTile(
                  leading: SarvixIcon(SIcon.logout, color: c.expense),
                  title: Text('Sign out', style: TextStyle(color: c.expense, fontWeight: FontWeight.w600)),
                  onTap: onSignOut,
                ),
              ).enter(3),
            ],
            // The startup motion concepts, for the owner's choice (ADR 0031); never in a release build.
            if (kDebugMode) ...[
              const SizedBox(height: 14),
              SurfaceCard(
                padding: EdgeInsets.zero,
                child: ListTile(
                  leading: SarvixIcon(SIcon.play, color: c.secondary),
                  title: const Text('Startup motion (preview)'),
                  subtitle: const Text('Debug builds only'),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const LogoMotionLab())),
                ),
              ).enter(3),
            ],
            const SizedBox(height: 14),
            Text(
              'Changes apply instantly and cross-fade over ${Motion.slow.inMilliseconds} ms.',
              style: TextStyle(color: c.muted, fontSize: 13),
            ).enter(4),
          ],
        );
      },
    );
  }
}

/// One Sarvix settings row: an icon, a title and a description, with a control at the end or below.
class _Row extends StatelessWidget {
  const _Row({required this.icon, required this.title, required this.subtitle, this.trailing, this.below});
  final String icon;
  final String title, subtitle;
  final Widget? trailing, below;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              SarvixIcon(icon, size: 24, color: c.text),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
                    Text(subtitle, style: TextStyle(fontSize: 14, color: c.muted)),
                  ],
                ),
              ),
              if (trailing != null) trailing!,
            ],
          ),
          if (below != null) Padding(padding: const EdgeInsets.only(left: 40, top: 12), child: below),
        ],
      ),
    );
  }
}

class _Swatch extends StatelessWidget {
  const _Swatch({required this.colour, required this.selected, required this.onTap, this.pair, this.label});
  final Color colour;
  final bool selected;
  final VoidCallback onTap;
  /// An old two-tone palette, drawn as a split circle.
  final (Color, Color)? pair;
  final String? label;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final onColour = (pair?.$1 ?? colour).computeLuminance() > .4 ? Colors.black : Colors.white;
    return Semantics(
      button: true,
      selected: selected,
      label: label ?? 'Accent ${colour.toARGB32().toRadixString(16).substring(2).toUpperCase()}',
      child: GestureDetector(
        onTap: onTap,
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          child: AnimatedContainer(
            duration: Motion.fast,
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: pair == null ? colour : null,
              gradient: pair == null
                  ? null
                  : LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, stops: const [.5, .5], colors: [pair!.$1, pair!.$2]),
              shape: BoxShape.circle,
              // A hairline on the split circles so a near-white or near-black half still shows.
              border: selected
                  ? Border.all(color: c.text, width: 3)
                  : Border.all(color: pair == null ? Colors.transparent : c.text.withValues(alpha: .15), width: pair == null ? 3 : 1),
            ),
            child: selected ? SarvixIcon(SIcon.check, size: 20, color: onColour) : null,
          ),
        ),
      ),
    );
  }
}
