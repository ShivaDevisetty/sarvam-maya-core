import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../theme/tokens.dart';
import 'settings_pages.dart';
import 'settings_screen.dart';

/// The reading pages' words: the web app's own (data/appContent.json), carried in the app so they open without a
/// connection. The web's check:content fails when the two differ.
class AppContent {
  const AppContent(this._json);
  final Map<String, dynamic> _json;

  static AppContent? _loaded;

  /// Tests set the words themselves.
  static set forTest(AppContent? value) => _loaded = value;

  static Future<AppContent> load() async =>
      _loaded ??= AppContent(jsonDecode(await rootBundle.loadString('assets/app_content.json')) as Map<String, dynamic>);

  List<Map<String, dynamic>> list(String key) => (_json[key] as List).cast();
  Map<String, dynamic> map(String key) => _json[key] as Map<String, dynamic>;
}

/// Shows [builder] once the words are read from the app (a moment, the first time only).
class _WithContent extends StatefulWidget {
  const _WithContent(this.builder);
  final Widget Function(BuildContext context, AppContent content) builder;

  @override
  State<_WithContent> createState() => _WithContentState();
}

class _WithContentState extends State<_WithContent> {
  AppContent? _content = AppContent._loaded;

  @override
  void initState() {
    super.initState();
    if (_content == null) {
      AppContent.load().then((c) {
        if (mounted) setState(() => _content = c);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final content = _content;
    return content == null ? const SizedBox(height: 120) : widget.builder(context, content);
  }
}

const _pad = EdgeInsets.fromLTRB(16, 12, 16, 12);
const _strong = TextStyle(fontSize: 15, fontWeight: FontWeight.w600);

class _Answer extends StatelessWidget {
  const _Answer(this.title, this.text);
  final String title, text;

  @override
  Widget build(BuildContext context) => ExpansionTile(
        shape: const Border(),
        collapsedShape: const Border(),
        title: Text(title, style: _strong),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        expandedCrossAxisAlignment: CrossAxisAlignment.start,
        children: [Text(text)],
      );
}

/// Getting started, guides, answers and what's new. The guides about the Vault and backups are the admin's.
class HelpGuides extends StatelessWidget {
  const HelpGuides({super.key, required this.admin});
  final bool admin;

  @override
  Widget build(BuildContext context) => _WithContent((context, content) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const SettingsGroupTitle('Getting started'),
        SettingsGroup(children: [
          for (final (i, step) in content.list('gettingStarted').indexed)
            Padding(
              padding: _pad,
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Text('${i + 1}. ${step['title']}', style: _strong),
                const SizedBox(height: 2),
                Text('${step['text']}'),
              ]),
            ),
        ]),
        const SettingsGroupTitle('Guides'),
        SettingsGroup(children: [
          for (final guide in content.list('guides'))
            if (admin || guide['admin'] != true) _Answer('${guide['title']}', '${guide['text']}'),
        ]),
        const SettingsGroupTitle('Questions'),
        SettingsGroup(children: [for (final item in content.list('faq')) _Answer('${item['q']}', '${item['a']}')]),
        const SettingsGroupTitle('What\'s new'),
        SettingsGroup(children: [
          for (final month in content.list('whatsNew'))
            _Answer('${month['date']}', [for (final item in month['items'] as List) '• $item'].join('\n')),
        ]),
      ]));
}

/// The plan (Free, for everyone) and what a Plus plan could be. It informs only: there is no button, price or form.
class MembershipPage extends StatelessWidget {
  const MembershipPage({super.key});

  @override
  Widget build(BuildContext context) => SettingsPage(title: 'Membership', children: [
        _WithContent((context, content) {
          final c = context.colors;
          final m = content.map('membership');
          return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Container(
              padding: const EdgeInsets.all(16),
              margin: const EdgeInsets.only(bottom: 14),
              decoration: BoxDecoration(color: c.tintMint, borderRadius: BorderRadius.circular(Radii.card)),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('Your plan', style: TextStyle(fontWeight: FontWeight.w600)),
                Text('${m['current']}', style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w600)),
                const SizedBox(height: 4),
                Text('${m['note']}'),
              ]),
            ),
            const SettingsGroupTitle('Free and Plus (an idea)'),
            SettingsGroup(children: [
              for (final row in (m['compare'] as List).cast<Map<String, dynamic>>())
                MergeSemantics(
                  child: Padding(
                    padding: _pad,
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                      Text('${row['label']}', style: _strong),
                      const SizedBox(height: 2),
                      if ('${row['free']}'.isNotEmpty) Text('Free: ${row['free']}'),
                      Text('Plus: ${row['plus']}'),
                    ]),
                  ),
                ),
            ]),
            SettingsGroup(children: [
              Padding(
                padding: _pad,
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Semantics(header: true, child: Text('${m['unavailableTitle']}', style: _strong)),
                  const SizedBox(height: 2),
                  Text('${m['unavailableNote']}'),
                  const SizedBox(height: 8),
                  for (final item in m['unavailable'] as List) Text('• $item'),
                ]),
              ),
            ]),
            const SettingsGroupTitle('Questions'),
            SettingsGroup(children: [for (final item in (m['faq'] as List).cast<Map<String, dynamic>>()) _Answer('${item['q']}', '${item['a']}')]),
          ]);
        }),
      ]);
}

/// Ideas that may follow, grouped. No dates, and nothing to press.
class PlannedPage extends StatelessWidget {
  const PlannedPage({super.key});

  @override
  Widget build(BuildContext context) => SettingsPage(title: 'Planned Features', children: [
        _WithContent((context, content) {
          final planned = content.map('planned');
          return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Padding(padding: const EdgeInsets.fromLTRB(16, 4, 16, 16), child: Text('${planned['note']}')),
            for (final group in (planned['groups'] as List).cast<Map<String, dynamic>>()) ...[
              SettingsGroupTitle('${group['title']}'),
              SettingsGroup(children: [
                for (final item in (group['items'] as List).cast<Map<String, dynamic>>())
                  MergeSemantics(
                    child: Padding(
                      padding: _pad,
                      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                        Text('${item['title']}', style: _strong),
                        const SizedBox(height: 2),
                        Text('${item['text']}', style: TextStyle(color: context.colors.muted)),
                      ]),
                    ),
                  ),
              ]),
            ],
          ]);
        }),
      ]);
}
