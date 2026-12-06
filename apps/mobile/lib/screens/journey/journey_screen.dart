import 'package:flutter/material.dart';

import '../../widgets/sarvix_icon.dart';
import '../../theme/solar_icons.dart';
import '../../models/life_milestone.dart';
import '../../services/api_client.dart';
import '../../services/live_load.dart';
import '../../theme/tokens.dart';
import '../../widgets/common.dart';
import '../../widgets/expandable_card.dart';
import '../../widgets/live_state.dart';
import 'realm_map.dart';

/// My Journey on the phone: the Living Realm (the map, as on the web app) or the Chronicles (the asset goals with
/// their progress, then every chapter, filtered into a few groups). Add a milestone, or log progress on a goal (+10 g
/// of gold, the next stage of the house), from bottom sheets. File attachments are on the web app for now.
class JourneyScreen extends StatefulWidget {
  const JourneyScreen({super.key});

  @override
  State<JourneyScreen> createState() => _JourneyScreenState();
}

class _JourneyScreenState extends State<JourneyScreen>
    with LiveLoad<JourneyScreen, List<LifeMilestone>> {
  List<LifeMilestone>? _milestones;
  JourneyFilter _filter = JourneyFilter.all;
  bool _realm = true;
  Atmosphere _atmosphere = Atmosphere.dawn;

  @override
  String get cacheKey => 'journey';

  @override
  void applyLive(List<LifeMilestone> data) => _milestones = data;

  @override
  void initState() {
    super.initState();
    startLive(_fetch);
  }

  Future<void> _load() => refreshLive(_fetch);

  static Future<List<LifeMilestone>> _fetch() async {
    final list = await ApiClient.instance.getJourney();
    list.sort((a, b) => a.startYear != b.startYear
        ? a.startYear.compareTo(b.startYear)
        : a.sortOrder.compareTo(b.sortOrder));
    return list;
  }

  Future<void> _add() async {
    final added = await showModalBottomSheet<LifeMilestone>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) => const _AddSheet(),
    );
    if (added != null) {
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('${added.title} added to your journey.')));
      }
    }
  }

  Future<void> _logProgress(LifeMilestone m) async {
    final updated = await showModalBottomSheet<LifeMilestone>(
      context: context,
      showDragHandle: true,
      builder: (context) => _ProgressSheet(milestone: m),
    );
    if (updated != null) await _load();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final all = _milestones;
    final shown =
        all?.where(_filter.matches).toList() ?? const <LifeMilestone>[];
    final goals = shown
        .where((m) =>
            m.progress != null ||
            LifeMilestone.progressKeys.containsKey(m.subCategory))
        .toList();
    final rest = shown.where((m) => !goals.contains(m)).toList();
    return PageFrame(
      title: 'My Journey',
      subtitle: 'Every chapter, from first school to the next horizon.',
      onRefresh: _load,
      // Signed out there is nowhere to save a milestone, so there is no Add.
      fab: isLive ? Fab(label: 'Add milestone', onPressed: _add) : null,
      children: [
        if (isLive)
          LiveStatus(
              loadedAt: loadedAt,
              failure: failure,
              loading: loading,
              onRetry: _load),
        Segmented<bool>(
          options: const [(true, 'The Living Realm'), (false, 'Chronicles')],
          value: _realm,
          onChanged: (v) => setState(() => _realm = v),
        ).enter(1),
        const SizedBox(height: 12),
        if (_realm && all != null) ...[
          Segmented<Atmosphere>(
            options: [for (final a in Atmosphere.values) (a, a.label)],
            value: _atmosphere,
            onChanged: (a) => setState(() => _atmosphere = a),
          ),
          const SizedBox(height: 12),
          RealmMap(milestones: all, atmosphere: _atmosphere, onChanged: _load)
              .enter(2),
          const SizedBox(height: 8),
          Text(
              'Tap a marker for its story, or an area\'s name for everything in it. Pinch to zoom.',
              style: TextStyle(color: c.muted, fontSize: 13)),
          const SizedBox(height: 80),
        ],
        if (!_realm) ...[
          // Every group's name doesn't fit on a phone: the bar scrolls sideways.
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Segmented<JourneyFilter>(
              options: [for (final f in JourneyFilter.values) (f, f.label)],
              value: _filter,
              onChanged: (f) => setState(() => _filter = f),
            ),
          ),
          const SizedBox(height: 14),
        ],
        if (!isLive)
          const EmptyNote(
            icon: SIcon.journey,
            title: 'Your journey shows here once you sign in',
            body: 'The sample data has no journey of its own.',
          ),
        if (awaitingFirst) ...[
          const SkeletonCard(block: 220, label: 'Loading your journey'),
          const SizedBox(height: 12),
          const SkeletonCard(rows: 2, label: 'Loading your journey'),
        ],
        if (failedFirst)
          LoadFailedCard(
              failure: failure!, onRetry: _load, what: 'your journey'),
        if (all != null && all.isEmpty)
          SurfaceCard(
            child: Column(
              children: [
                SarvixIcon(SIcon.journey, size: 36, color: c.accent),
                const SizedBox(height: 8),
                Text('Your journey starts here',
                    style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 4),
                Text(
                    'Add your first school, a degree, a job, a dream home or the gold you\'re saving towards.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: c.muted)),
              ],
            ),
          ),
        if (!_realm) ...[
          if (all != null && all.isNotEmpty && shown.isEmpty)
            Text('Nothing in this part of your journey yet.',
                style: TextStyle(color: c.muted)),
          for (final (i, m) in goals.indexed)
            Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: _GoalCard(milestone: m, onLog: () => _logProgress(m))
                    .enter(i + 2)),
          for (final (i, m) in rest.indexed)
            Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child:
                    _MilestoneCard(milestone: m).enter(goals.length + i + 2)),
          const SizedBox(height: 80),
        ],
      ],
    );
  }
}

String _categoryLabel(LifeMilestone m) {
  final cat = journeyCategories[m.category];
  if (cat == null) return m.category;
  for (final (value, label) in cat.$2) {
    if (value == m.subCategory) return label;
  }
  return cat.$1;
}

String _statusLabel(String value) => journeyStatuses
    .firstWhere((s) => s.$1 == value, orElse: () => (value, value))
    .$2;

String _amount(double v) =>
    v == v.roundToDouble() ? v.toStringAsFixed(0) : v.toStringAsFixed(1);

class _Chips extends StatelessWidget {
  const _Chips({required this.milestone});
  final LifeMilestone milestone;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Row(
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
          decoration: BoxDecoration(
              color: c.container,
              borderRadius: BorderRadius.circular(Radii.pill)),
          child: Text(_categoryLabel(milestone),
              style: TextStyle(
                  color: c.onContainer,
                  fontSize: 12,
                  fontWeight: FontWeight.w600)),
        ),
        const SizedBox(width: 6),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
          decoration: BoxDecoration(
              color: c.surface2,
              borderRadius: BorderRadius.circular(Radii.pill)),
          child: Text(_statusLabel(milestone.status),
              style: TextStyle(color: c.text, fontSize: 12)),
        ),
        const Spacer(),
        Text(milestone.year,
            style: TextStyle(
                color: c.muted,
                fontWeight: FontWeight.w600,
                fontFeatures: const [FontFeature.tabularFigures()])),
      ],
    );
  }
}

/// An asset goal (home, car, gold, savings): its progress bar and a button to log progress.
class _GoalCard extends StatelessWidget {
  const _GoalCard({required this.milestone, required this.onLog});
  final LifeMilestone milestone;
  final VoidCallback onLog;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final p = milestone.progress;
    final unit = milestone.subCategory == 'GOLD' ? ' g' : '';
    return SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _Chips(milestone: milestone),
          const SizedBox(height: 8),
          Text(milestone.title, style: Theme.of(context).textTheme.titleMedium),
          if (milestone.institutionOrOrg != null)
            Text(milestone.institutionOrOrg!, style: TextStyle(color: c.muted)),
          const SizedBox(height: 10),
          if (p != null) ...[
            Row(
              children: [
                Expanded(
                    child: Text(
                        '${_amount(p.current)}$unit of ${_amount(p.target)}$unit',
                        style: TextStyle(color: c.muted, fontSize: 13))),
                Text('${(p.ratio * 100).round()}%',
                    style: const TextStyle(fontWeight: FontWeight.w600)),
              ],
            ),
            const SizedBox(height: 6),
            ClipRRect(
              borderRadius: BorderRadius.circular(Radii.pill),
              child: LinearProgressIndicator(
                  value: p.ratio,
                  minHeight: 8,
                  backgroundColor: c.surface3,
                  color: c.accent),
            ),
          ] else
            Text('Set a target to see progress.',
                style: TextStyle(color: c.muted, fontSize: 13)),
          const SizedBox(height: 8),
          Align(
            alignment: Alignment.centerRight,
            child: FilledButton.tonalIcon(
                onPressed: onLog,
                icon: const SarvixIcon(SIcon.investment, size: 18),
                label: const Text('Log progress')),
          ),
        ],
      ),
    );
  }
}

/// A chapter of the journey. With more to tell (a description longer than two lines, tags or a file) it opens to
/// show all of it; closed it shows the description's first two lines. With nothing more it is a plain card, without
/// the open arrow.
class _MilestoneCard extends StatelessWidget {
  const _MilestoneCard({required this.milestone});
  final LifeMilestone milestone;

  /// Room the description has beside ExpandableCard's padding and arrow (20 + 14 + 8 + 24).
  static const _chrome = 66.0;

  /// Whether [text] needs more than two lines at [width] in the card's body style.
  static bool clipsAtTwoLines(BuildContext context, String text, double width) {
    final painter = TextPainter(
      text: TextSpan(text: text, style: Theme.of(context).textTheme.bodyMedium),
      maxLines: 2,
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
    )..layout(maxWidth: width);
    final clipped = painter.didExceedMaxLines;
    painter.dispose();
    return clipped;
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final m = milestone;
    final place =
        [m.institutionOrOrg, m.location].whereType<String>().join(' · ');
    final header = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _Chips(milestone: m),
        const SizedBox(height: 8),
        Text(m.title, style: Theme.of(context).textTheme.titleMedium),
        if (place.isNotEmpty) Text(place, style: TextStyle(color: c.muted)),
      ],
    );
    final hasExtras = m.skillsOrTags.isNotEmpty || m.driveFileName != null;
    return LayoutBuilder(builder: (context, box) {
      final clipped = m.description.isNotEmpty &&
          clipsAtTwoLines(context, m.description, box.maxWidth - _chrome);
      if (!hasExtras && !clipped) {
        return SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              header,
              if (m.description.isNotEmpty) ...[
                const SizedBox(height: 6),
                Text(m.description),
              ],
            ],
          ),
        );
      }
      return ExpandableCard(
        header: header,
        // One text that grows in place (no crossfade of two copies), then the tags and file below it.
        body: m.description.isEmpty
            ? null
            : (open) => ExpandingText(m.description, open: open),
        details: !hasExtras
            ? null
            : Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (m.skillsOrTags.isNotEmpty) ...[
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        for (final t in m.skillsOrTags)
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 2),
                            decoration: BoxDecoration(
                                color: c.surface2,
                                borderRadius: BorderRadius.circular(Radii.pill)),
                            child: Text(t, style: const TextStyle(fontSize: 12)),
                          ),
                      ],
                    ),
                  ],
                  if (m.driveFileName != null) ...[
                    const SizedBox(height: 6),
                    Row(children: [
                      SarvixIcon(SIcon.attachment, size: 16, color: c.muted),
                      const SizedBox(width: 4),
                      Expanded(
                          child: Text(m.driveFileName!,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(color: c.muted, fontSize: 13)))
                    ]),
                  ],
                ],
              ),
      );
    });
  }
}

/// Log progress on a goal: add to (or take from) its current value, e.g. +10 g of gold or the next house stage.
class _ProgressSheet extends StatefulWidget {
  const _ProgressSheet({required this.milestone});
  final LifeMilestone milestone;

  @override
  State<_ProgressSheet> createState() => _ProgressSheetState();
}

class _ProgressSheetState extends State<_ProgressSheet> {
  late final _keys = LifeMilestone.progressKeys[widget.milestone.subCategory]!;
  late final _amount = TextEditingController(
      text: widget.milestone.subCategory == 'GOLD' ? '10' : '1');
  late final _target = TextEditingController(
      text: '${widget.milestone.metrics[_keys.$2] ?? ''}');
  bool _busy = false;

  @override
  void dispose() {
    _amount.dispose();
    _target.dispose();
    super.dispose();
  }

  Future<void> _save(int sign) async {
    final step = double.tryParse(_amount.text.trim());
    final target = double.tryParse(_target.text.trim());
    if (step == null || step <= 0) return;
    final current = (widget.milestone.progress?.current ??
            double.tryParse('${widget.milestone.metrics[_keys.$1]}') ??
            0) +
        sign * step;
    setState(() => _busy = true);
    try {
      final metrics = {
        ...widget.milestone.metrics,
        _keys.$1: current < 0 ? 0 : current,
        if (target != null) _keys.$2: target
      };
      final updated = await ApiClient.instance
          .updateMilestone(widget.milestone.id, {'metrics': metrics});
      if (mounted) Navigator.pop(context, updated);
    } catch (e) {
      if (mounted) {
        setState(() => _busy = false);
        showApiError(context, e, 'Couldn\'t save the progress. Try again.');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final gold = widget.milestone.subCategory == 'GOLD';
    final home = widget.milestone.subCategory == 'HOME';
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
            24, 0, 24, 20 + MediaQuery.viewInsetsOf(context).bottom),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Log progress: ${widget.milestone.title}',
                style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 16),
            TextField(
                controller: _amount,
                keyboardType:
                    const TextInputType.numberWithOptions(decimal: true),
                decoration: InputDecoration(
                    labelText: gold
                        ? 'Grams'
                        : home
                            ? 'Stages'
                            : 'Amount')),
            const SizedBox(height: 12),
            TextField(
                controller: _target,
                keyboardType:
                    const TextInputType.numberWithOptions(decimal: true),
                decoration: InputDecoration(
                    labelText: gold
                        ? 'Target (grams)'
                        : home
                            ? 'Total stages'
                            : 'Target')),
            const SizedBox(height: 20),
            Row(
              children: [
                Expanded(
                    child: OutlinedButton(
                        onPressed: _busy ? null : () => _save(-1),
                        child: const Text('Take away'))),
                const SizedBox(width: 12),
                Expanded(
                    child: FilledButton(
                        onPressed: _busy ? null : () => _save(1),
                        child: const Text('Add'))),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// Add a milestone or an asset goal from the phone (attach files on the web app).
class _AddSheet extends StatefulWidget {
  const _AddSheet();

  @override
  State<_AddSheet> createState() => _AddSheetState();
}

class _AddSheetState extends State<_AddSheet> {
  final _title = TextEditingController();
  final _year = TextEditingController(text: '${DateTime.now().year}');
  final _org = TextEditingController();
  final _current = TextEditingController();
  final _target = TextEditingController();
  String _category = 'EDUCATION';
  String? _sub;
  String _status = 'COMPLETED';
  bool _busy = false;

  @override
  void dispose() {
    for (final c in [_title, _year, _org, _current, _target]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (_title.text.trim().isEmpty) return;
    final keys = LifeMilestone.progressKeys[_sub];
    final metrics = <String, Object>{
      if (keys != null && double.tryParse(_current.text.trim()) != null)
        keys.$1: double.parse(_current.text.trim()),
      if (keys != null && double.tryParse(_target.text.trim()) != null)
        keys.$2: double.parse(_target.text.trim()),
    };
    setState(() => _busy = true);
    try {
      final added = await ApiClient.instance.createMilestone(LifeMilestone(
        id: '',
        title: _title.text.trim(),
        category: _category,
        subCategory: _sub,
        year: _year.text.trim(),
        status: _status,
        institutionOrOrg: _org.text.trim().isEmpty ? null : _org.text.trim(),
        metrics: metrics,
      ).toJson());
      if (mounted) Navigator.pop(context, added);
    } catch (e) {
      if (mounted) {
        setState(() => _busy = false);
        showApiError(context, e, 'Couldn\'t add the milestone. Try again.');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final subs = journeyCategories[_category]!.$2;
    final keys = LifeMilestone.progressKeys[_sub];
    return SafeArea(
      child: SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(
            24, 0, 24, 20 + MediaQuery.viewInsetsOf(context).bottom),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Add a milestone or asset goal',
                style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 16),
            DropdownButtonFormField<String>(
              icon: const SarvixIcon(SIcon.chevronDown),
              initialValue: _category,
              decoration: const InputDecoration(labelText: 'Category'),
              items: [
                for (final e in journeyCategories.entries)
                  DropdownMenuItem(value: e.key, child: Text(e.value.$1))
              ],
              onChanged: (v) => setState(() {
                _category = v!;
                _sub = null;
              }),
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String?>(
              icon: const SarvixIcon(SIcon.chevronDown),
              key: ValueKey(_category),
              initialValue: _sub,
              decoration: const InputDecoration(labelText: 'Kind'),
              items: [
                const DropdownMenuItem<String?>(
                    value: null, child: Text('Any')),
                for (final (v, l) in subs)
                  DropdownMenuItem<String?>(value: v, child: Text(l))
              ],
              onChanged: (v) => setState(() => _sub = v),
            ),
            const SizedBox(height: 12),
            TextField(
                controller: _title,
                decoration: const InputDecoration(labelText: 'Title'),
                textCapitalization: TextCapitalization.sentences),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                    child: TextField(
                        controller: _year,
                        decoration: const InputDecoration(
                            labelText: 'Year or years',
                            hintText: '2016-2020'))),
                const SizedBox(width: 12),
                Expanded(
                  child: DropdownButtonFormField<String>(
              icon: const SarvixIcon(SIcon.chevronDown),
                    initialValue: _status,
                    decoration: const InputDecoration(labelText: 'Status'),
                    items: [
                      for (final (v, l) in journeyStatuses)
                        DropdownMenuItem(value: v, child: Text(l))
                    ],
                    onChanged: (v) => setState(() => _status = v!),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextField(
                controller: _org,
                decoration: const InputDecoration(
                    labelText: 'School, employer or brand')),
            if (keys != null) ...[
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                      child: TextField(
                          controller: _current,
                          keyboardType: const TextInputType.numberWithOptions(
                              decimal: true),
                          decoration: InputDecoration(
                              labelText: _sub == 'GOLD'
                                  ? 'Gold held (g)'
                                  : _sub == 'HOME'
                                      ? 'Stages done'
                                      : 'Saved so far'))),
                  const SizedBox(width: 12),
                  Expanded(
                      child: TextField(
                          controller: _target,
                          keyboardType: const TextInputType.numberWithOptions(
                              decimal: true),
                          decoration: InputDecoration(
                              labelText: _sub == 'GOLD'
                                  ? 'Target (g)'
                                  : _sub == 'HOME'
                                      ? 'Total stages'
                                      : 'Target'))),
                ],
              ),
            ],
            const SizedBox(height: 20),
            FilledButton(
                onPressed: _busy ? null : _save, child: const Text('Save')),
          ],
        ),
      ),
    );
  }
}
