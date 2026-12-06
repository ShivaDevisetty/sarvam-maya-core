import 'dart:async';

import 'package:flutter/material.dart';

import '../widgets/sarvix_icon.dart';
import '../theme/solar_icons.dart';
import '../models/identity.dart';
import '../services/api_client.dart';
import '../services/live_load.dart';
import '../services/secure_screen.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';
import '../widgets/expandable_card.dart';
import '../widgets/file_preview.dart';
import '../widgets/live_state.dart';

/// My IDs on the phone, read only (V1): each document's type, its expiry and state, its number masked to the last
/// four characters until shown on purpose (for 30 s at most), and its proof files. The admin's only. Nothing from
/// it is cached or kept: the numbers live in this screen's memory while it is open, and the screen is kept out of
/// screenshots and the app switcher on Android. Changes are made on the web.
class IdsScreen extends StatefulWidget {
  const IdsScreen({super.key});

  /// Asked before a number is shown; true lets it show. Phase F puts the phone's own unlock here.
  static Future<bool> Function(BuildContext context) confirmReveal =
      (_) async => true;

  @override
  State<IdsScreen> createState() => _IdsScreenState();
}

class _IdsScreenState extends State<IdsScreen>
    with LiveLoad<IdsScreen, List<IdentityDoc>> {
  List<IdentityDoc> _docs = const [];
  final _shown = <String>{}; // ids of documents whose number shows now
  final _hideTimers = <String, Timer>{};

  @override
  String get cacheKey => 'ids';

  @override
  bool get cacheable => false; // document numbers never outlive the screen

  @override
  void applyLive(List<IdentityDoc> data) => _docs = data;

  @override
  void initState() {
    super.initState();
    SecureScreen.hold();
    startLive(ApiClient.instance.getIdentity);
  }

  @override
  void dispose() {
    for (final t in _hideTimers.values) {
      t.cancel();
    }
    _shown.clear();
    _docs = const [];
    SecureScreen.release();
    super.dispose();
  }

  Future<void> _load() => refreshLive(ApiClient.instance.getIdentity);

  Future<void> _toggleNumber(IdentityDoc d) async {
    if (_shown.contains(d.id)) return _hide(d.id);
    if (!await IdsScreen.confirmReveal(context) || !mounted) return;
    setState(() => _shown.add(d.id));
    _hideTimers[d.id]?.cancel();
    _hideTimers[d.id] = Timer(const Duration(seconds: 30), () => _hide(d.id));
  }

  void _hide(String id) {
    _hideTimers.remove(id)?.cancel();
    if (mounted) setState(() => _shown.remove(id));
  }

  @override
  Widget build(BuildContext context) {
    final today = DateTime.now();
    return PageFrame(
      title: 'My IDs',
      subtitle: 'Read only on the phone · change them on the web',
      onRefresh: _load,
      children: [
        LiveStatus(
            loadedAt: loadedAt,
            failure: failure,
            loading: loading,
            onRetry: _load),
        if (awaitingFirst) ...[
          const SkeletonCard(rows: 2, label: 'Loading My IDs'),
          const SizedBox(height: 12),
          const SkeletonCard(rows: 2, label: 'Loading My IDs'),
        ] else if (failedFirst)
          LoadFailedCard(failure: failure!, onRetry: _load, what: 'My IDs')
        else if (_docs.isEmpty)
          const EmptyNote(
            icon: SIcon.security,
            title: 'No IDs yet',
            body:
                'Add your passport, licence and other documents in My IDs on the web.',
          ).enter(1)
        else
          for (final (i, d) in _docs.indexed)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: _IdCard(
                doc: d,
                today: today,
                shown: _shown.contains(d.id),
                onToggleNumber: () => _toggleNumber(d),
              ).enter(i + 1),
            ),
      ],
    );
  }
}

class _IdCard extends StatelessWidget {
  const _IdCard(
      {required this.doc,
      required this.today,
      required this.shown,
      required this.onToggleNumber});
  final IdentityDoc doc;
  final DateTime today;
  final bool shown;
  final VoidCallback onToggleNumber;

  (String, Color)? _status(AppColors c) {
    if (doc.expiryKind == 'never') return ('Never expires', c.muted);
    if (doc.expiryKind == 'na') return ('No expiry', c.muted);
    final days = doc.daysToExpiry(today);
    if (days == null) return null;
    if (days < 0) return ('Expired', AppColors.danger);
    if (days == 0) return ('Expires today', AppColors.danger);
    if (days <= 60) {
      return (
        'Expires in $days ${days == 1 ? 'day' : 'days'}',
        AppColors.warning
      );
    }
    return ('Valid', AppColors.success);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final status = _status(c);
    final number = doc.idNumber;
    final hasDetails = doc.issueDay != null ||
        doc.expiryDay != null ||
        doc.reviewState != null ||
        doc.notes != null ||
        doc.proofs.isNotEmpty;
    return ExpandableCard(
      header: Row(
        children: [
          Expanded(
              child: Text(doc.type,
                  style: Theme.of(context).textTheme.titleMedium)),
          if (status != null) ...[
            const SizedBox(width: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
              decoration: BoxDecoration(
                color: status.$2.withValues(alpha: .14),
                borderRadius: BorderRadius.circular(Radii.pill),
              ),
              // The words in the text colour (amber or red text on its own tint is hard to read), the status
              // colour in the dot and the fill.
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                      width: 7,
                      height: 7,
                      decoration: BoxDecoration(color: status.$2, shape: BoxShape.circle)),
                  const SizedBox(width: 6),
                  Text(status.$1,
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: c.text)),
                ],
              ),
            ),
          ],
        ],
      ),
      body: (_) => Row(
        children: [
          Expanded(
            child: Semantics(
              label: number == null
                  ? 'No number saved'
                  : shown
                      ? 'Number $number'
                      : maskNumber(number) == '••••'
                          ? 'Number hidden'
                          : 'Number hidden, ends in ${maskNumber(number).substring(5)}',
              excludeSemantics: true,
              child: Row(
                children: [
                  Text('Number',
                      style: TextStyle(color: c.muted, fontSize: 13)),
                  const SizedBox(width: 12),
                  Flexible(
                    child: Text(
                      number == null
                          ? 'Not saved'
                          : (shown ? number : maskNumber(number)),
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        letterSpacing: shown ? .5 : 1.5,
                        color: number == null ? c.muted : c.text,
                        fontFeatures: const [FontFeature.tabularFigures()],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (number != null)
            IconButton(
              tooltip: shown ? 'Hide number' : 'Show number',
              onPressed: onToggleNumber,
              icon: SarvixIcon(
                  shown
                      ? SIcon.eyeOff
                      : SIcon.eye,
                  color: c.muted),
            ),
        ],
      ),
      details: !hasDetails
          ? null
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (doc.issueDay != null)
                  DetailRow('Issued', longDay(doc.issueDay!)),
                if (doc.expiryKind == 'date' && doc.expiryDay != null)
                  DetailRow('Expires', longDay(doc.expiryDay!)),
                if (doc.reviewState != null)
                  DetailRow('State', doc.reviewState!),
                if (doc.notes != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Text(doc.notes!,
                        style: TextStyle(color: c.muted, fontSize: 13)),
                  ),
                if (doc.proofs.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Text('Proofs',
                      style: TextStyle(color: c.muted, fontSize: 13)),
                  for (final p in doc.proofs)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: SarvixIcon(
                          p.isImage
                              ? SIcon.image
                              : SIcon.document,
                          color: c.accent),
                      title: Text(p.name,
                          maxLines: 1, overflow: TextOverflow.ellipsis),
                      subtitle: Text(canPreview(p.mimeType, p.size)
                          ? 'Opens here'
                          : 'Opens on the web'),
                      onTap: () => openFile(context,
                          id: p.id,
                          name: p.name,
                          mimeType: p.mimeType,
                          size: p.size,
                          webPage: '/identity'),
                    ),
                ],
              ],
            ),
    );
  }
}
