import 'package:flutter/material.dart';

import '../widgets/sarvix_icon.dart';
import '../theme/solar_icons.dart';
import '../models/account.dart';
import '../models/payday.dart';
import '../services/api_client.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

/// Statement reconciliation on the phone, the same as the web's: the statement's closing balance and date against
/// Sarvix's balance on that day. A period is confirmed only when they agree to the cent, and nothing here adds, changes or
/// removes a transaction. Reopening asks first; the history of each period stays (ADR 0027).
class ReconcileScreen extends StatefulWidget {
  const ReconcileScreen({super.key, required this.accounts, this.today, this.check, this.history, this.reopen});

  final List<ExpenseAccount> accounts;
  final DateTime? today;
  final Future<StatementCheck> Function(String accountId, String periodEnd, double balance, {bool confirm})? check;
  final Future<ReconciliationHistory> Function(String accountId)? history;
  final Future<void> Function(String id)? reopen;

  static Route<void> route(List<ExpenseAccount> accounts) => MaterialPageRoute(builder: (_) => ReconcileScreen(accounts: accounts));

  @override
  State<ReconcileScreen> createState() => _ReconcileScreenState();
}

class _ReconcileScreenState extends State<ReconcileScreen> with RebuildsOnAmountsHidden {
  late String _accountId = widget.accounts.first.id;
  late DateTime _date = widget.today ?? DateTime.now();
  final _balance = TextEditingController();
  StatementCheck? _result;
  List<ReconciledPeriod>? _periods;
  List<ReconciliationEvent> _events = const [];
  bool _busy = false;
  String? _error;

  ExpenseAccount get _account => widget.accounts.firstWhere((a) => a.id == _accountId);
  bool get _card => _account.kind == 'CREDIT';
  String _money(double v) => money(v, symbol: currencySymbol(_account.currency));

  @override
  void initState() {
    super.initState();
    _loadHistory(); // reading the list holds nothing up
  }

  @override
  void dispose() {
    _balance.dispose();
    super.dispose();
  }

  // One thing at a time: while a check, a confirm or a reopen is on its way (and the list is read again) every control is
  // off, so an answer can only be about what's on screen.
  Future<void> _whileBusy(Future<void> Function() work) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    await work();
    if (mounted) setState(() => _busy = false);
  }

  int _question = 0;

  // Only the newest reading shows: an older one may be another account's, or from before a confirm or a reopen.
  Future<void> _loadHistory() async {
    final asked = ++_question;
    try {
      final rows = await (widget.history ?? ApiClient.instance.getReconciliations)(_accountId);
      if (mounted && asked == _question) setState(() { _periods = rows.periods; _events = rows.events; });
    } catch (_) {
      // Beside, never instead of, what went wrong before it.
      const failed = 'The earlier periods didn\'t load.';
      if (mounted && asked == _question) setState(() => _error = _error == null ? failed : '$_error $failed');
    }
  }

  Future<void> _send({bool confirm = false}) async {
    final text = _balance.text.replaceAll(',', '').trim();
    if (!RegExp(r'^-?\d+(\.\d{1,2})?$').hasMatch(text)) {
      setState(() => _error = 'Enter the statement\'s closing balance, like 42310 or 42310.50.');
      return;
    }
    await _whileBusy(() async {
      try {
        final result = await (widget.check ?? ApiClient.instance.checkStatement)(_accountId, dayKey(_date), double.parse(text), confirm: confirm);
        if (mounted) setState(() => _result = result);
      } catch (e) {
        if (!mounted) return;
        setState(() => _error = e is HttpException
            ? e.message
            : confirm
                ? 'The connection was lost, so it may have been recorded. Check the list below before trying again.'
                : 'No connection. Nothing was saved: try again.');
      }
      if (confirm) await _loadHistory(); // it may have been recorded although the answer was lost
    });
  }

  Future<void> _reopen(ReconciledPeriod period) async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: const Text('Reopen this period?'),
        content: Text('The period to ${period.periodEnd} stops counting as reconciled. Its history stays, and no transaction changes. To close it again, check the same statement.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialog, false), child: const Text('Keep it')),
          FilledButton(onPressed: () => Navigator.pop(dialog, true), child: const Text('Reopen')),
        ],
      ),
    );
    if (yes != true || !mounted) return;
    await _whileBusy(() async {
      try {
        await (widget.reopen ?? ApiClient.instance.reopenReconciliation)(period.id);
        if (mounted && period.periodEnd == dayKey(_date)) setState(() => _result = null); // it no longer says "Reconciled."
      } catch (_) {
        if (mounted) setState(() => _error = 'Couldn\'t reopen that period. Try again.');
      }
      await _loadHistory();
    });
  }

  void _stale() {
    if (_result != null) setState(() => _result = null);
  }

  Future<void> _pickDate() async {
    final today = widget.today ?? DateTime.now();
    final picked = await showDatePicker(context: context, initialDate: _date, firstDate: DateTime(today.year - 10), lastDate: today);
    if (picked != null && mounted) setState(() { _date = picked; _result = null; });
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final result = _result;
    return Scaffold(
      appBar: AppBar(title: const Text('Reconcile a statement')),
      body: SafeArea(
        child: ListView(padding: const EdgeInsets.all(20), keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag, children: [
          DropdownButtonFormField<String>(
              icon: const SarvixIcon(SIcon.chevronDown),
            initialValue: _accountId,
            isExpanded: true,
            decoration: const InputDecoration(labelText: 'Account'),
            items: [for (final a in widget.accounts) DropdownMenuItem(value: a.id, child: Text('${a.name} · ${a.currency}', overflow: TextOverflow.ellipsis))],
            onChanged: _busy ? null : (id) {
              setState(() {
                _accountId = id!;
                _result = null;
                _periods = null;
                _events = const [];
                _error = null;
              });
              _whileBusy(_loadHistory);
            },
          ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: _busy ? null : _pickDate,
            style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
            icon: const SarvixIcon(SIcon.calendar),
            label: Text('Statement date: ${dayKey(_date)}'),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _balance,
            enabled: !_busy,
            keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
            decoration: InputDecoration(labelText: _card ? 'Amount owed (${_account.currency})' : 'Closing balance (${_account.currency})'),
            onChanged: (_) => _stale(),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _busy ? null : _send,
            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
            child: Text(_busy ? 'Working…' : 'Check'),
          ),
          if (result != null) ...[
            const SizedBox(height: 16),
            Semantics(
              liveRegion: true,
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(color: result.difference == 0 ? c.tintMint : c.tintPeach, borderRadius: BorderRadius.circular(16)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Statement ${_money(result.statement)}'),
                  Text('Sarvix on ${dayKey(_date)}: ${_money(result.sarvix)}'),
                  Text('Difference ${_money(result.difference)}', style: const TextStyle(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 6),
                  Text(result.confirmed
                      ? 'Reconciled.'
                      : result.difference == 0
                          ? 'They match. Confirm to record this period as reconciled.'
                          : 'Nothing changes on its own: fix the transaction that\'s different, then check again.', style: const TextStyle(fontSize: 13)),
                  for (final t in result.candidates)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text('${t.description} · ${t.date}${t.afterStatement ? ' · after the statement date' : ''} · ${_money(t.amount)}', style: const TextStyle(fontSize: 13)),
                    ),
                ]),
              ),
            ),
            if (result.difference == 0 && !result.confirmed) ...[
              const SizedBox(height: 12),
              FilledButton(
                onPressed: _busy ? null : () => _send(confirm: true),
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                child: const Text('Confirm reconciled'),
              ),
            ],
          ],
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Semantics(liveRegion: true, child: Text(_error!, style: TextStyle(color: c.expense)))),
          if (_periods != null && _periods!.isNotEmpty) ...[
            const SizedBox(height: 24),
            Semantics(header: true, child: const Text('Reconciled periods', style: TextStyle(fontWeight: FontWeight.w600))),
            for (final p in _periods!)
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${p.periodEnd} · ${_money(p.statement)}'),
                  Text(p.needsReview ? 'Needs review: Sarvix now shows ${_money(p.sarvixNow)}' : 'Reconciled', style: TextStyle(fontSize: 13, color: p.needsReview ? c.expense : c.muted)),
                  TextButton(onPressed: _busy ? null : () => _reopen(p), child: const Text('Reopen')),
                ]),
              ),
          ],
          if (_events.isNotEmpty) ...[
            const SizedBox(height: 16),
            ExpansionTile(
              tilePadding: EdgeInsets.zero,
              shape: const Border(),
              title: const Text('History', style: TextStyle(fontWeight: FontWeight.w600)),
              expandedCrossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final e in _events)
                  MergeSemantics(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('${e.confirmed ? 'Confirmed' : 'Reopened'} · period to ${e.periodEnd}'),
                        Text('${dayKey(e.at)} · statement ${_money(e.statement)} · Sarvix ${_money(e.sarvix)}', style: TextStyle(fontSize: 13, color: c.muted)),
                        if (!e.confirmed && e.changes > 0) Text('${e.changes} transaction${e.changes == 1 ? '' : 's'} added or edited since it was confirmed', style: TextStyle(fontSize: 13, color: c.muted)),
                      ]),
                    ),
                  ),
              ],
            ),
          ],
        ]),
      ),
    );
  }
}
