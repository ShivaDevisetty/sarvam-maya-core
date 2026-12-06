import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/solar_icons.dart';
import '../widgets/sarvix_icon.dart';
import '../data/regional_presets.dart';
import '../models/account.dart';
import '../models/expense_category.dart';
import '../models/transaction.dart';
import '../services/api_client.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

/// Quick Expense (B3), the phone's version of the web app's (components/budget/QuickExpense.tsx): the amount has
/// focus; the account with its currency and how it was paid show before Save; merchant, note and reference are
/// optional. One save key per entry, so a double tap or a retry after a lost response saves once. "Saved" shows only
/// after the server has the transaction; a failed save keeps everything typed. Opened from Cashflow and from the
/// Android launcher shortcut (main.dart), always behind the app's own unlock.
class QuickExpenseScreen extends StatefulWidget {
  const QuickExpenseScreen({super.key, this.loadAccounts, this.loadCategories, this.loadPresets, this.loadCountry, this.save});

  static MaterialPageRoute<bool> route() => MaterialPageRoute<bool>(builder: (_) => const QuickExpenseScreen());

  // Tests pass their own; the app uses the live site.
  final Future<List<ExpenseAccount>> Function()? loadAccounts;
  final Future<List<ExpenseCategory>> Function()? loadCategories;
  final Future<RegionalPresets> Function()? loadPresets;
  final Future<String?> Function()? loadCountry;
  final Future<ExpenseTransaction> Function(ExpenseTransactionInput input)? save;

  @override
  State<QuickExpenseScreen> createState() => _QuickExpenseScreenState();
}

String _newKey() {
  final random = Random.secure();
  return List.generate(24, (_) => 'abcdefghijklmnopqrstuvwxyz0123456789'[random.nextInt(36)]).join();
}

class _QuickExpenseScreenState extends State<QuickExpenseScreen> {
  final _amount = TextEditingController();
  final _merchant = TextEditingController();
  final _note = TextEditingController();
  final _reference = TextEditingController();
  final _otherMethod = TextEditingController();
  final _amountFocus = FocusNode();

  List<ExpenseAccount>? _accounts;
  List<ExpenseCategory> _categories = const [];
  RegionalPresets? _presets;
  String? _country;
  String? _loadError;
  String? _accountId;
  String? _categoryId;
  String? _method;
  bool _other = false;
  String? _app;
  String _key = _newKey();
  bool _saving = false;
  String? _error;
  ExpenseTransaction? _saved;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final api = ApiClient.instance;
      final results = await Future.wait([
        (widget.loadAccounts ?? api.getAccounts)(),
        (widget.loadCategories ?? api.getCategories)(),
        (widget.loadPresets ?? RegionalPresets.load)(),
        (widget.loadCountry ?? api.ownCountry)(),
      ]);
      if (!mounted) return;
      final accounts = (results[0] as List<ExpenseAccount>).where((a) => !a.archived).toList();
      setState(() {
        _accounts = accounts;
        _categories = (results[1] as List<ExpenseCategory>).where((c) => !c.isIncome).toList();
        _presets = results[2] as RegionalPresets;
        _country = results[3] as String?;
        _accountId = accounts.isEmpty ? null : accounts.first.id;
        _method = _region?.methods.first;
      });
    } catch (_) {
      if (mounted) setState(() => _loadError = 'Couldn\'t load your accounts. Check your connection and try again.');
    }
  }

  ExpenseAccount? get _account => _accounts?.where((a) => a.id == _accountId).firstOrNull;
  Region? get _region => _presets?.forAccount(_account?.currency, _country);
  double? get _value {
    final text = _amount.text.replaceAll(',', '').trim();
    if (!RegExp(r'^\d+(\.\d{1,2})?$').hasMatch(text)) return null;
    final value = double.parse(text);
    return value > 0 ? value : null;
  }

  void _pickAccount(String? id) {
    setState(() {
      _accountId = id;
      final region = _region;
      if (!_other && region != null && !region.methods.contains(_method)) _method = region.methods.first;
      if (!(region?.appsFor(_method).contains(_app) ?? false)) _app = null;
    });
  }

  Future<void> _submit() async {
    if (_saving) return;
    final account = _account;
    final value = _value;
    if (account == null) return;
    if (value == null || _categoryId == null) {
      setState(() => _error = _categoryId == null ? 'Choose a category.' : 'Enter an amount, like 450 or 25.50.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    final merchant = _merchant.text.trim();
    final method = (_other ? _otherMethod.text : _method ?? '').trim();
    final category = _categories.where((c) => c.id == _categoryId).firstOrNull;
    final input = ExpenseTransactionInput(
      type: 'EXPENSE',
      description: merchant.isNotEmpty ? merchant : category?.name ?? 'Expense',
      merchant: merchant.isEmpty ? null : merchant,
      categoryId: _categoryId,
      currency: account.currency,
      amount: value,
      date: DateTime.now(),
      accountId: account.id,
      notes: _note.text.trim().isEmpty ? null : _note.text.trim(),
      paymentMethod: method.isEmpty ? null : method,
      paymentApp: _app,
      paymentRef: _reference.text.trim().isEmpty ? null : _reference.text.trim(),
      clientKey: _key,
    );
    try {
      final saved = await (widget.save ?? ApiClient.instance.createTransaction)(input);
      if (!mounted) return;
      setState(() {
        _saving = false;
        _saved = saved;
        HapticFeedback.lightImpact(); // P06: a light tick once the server confirms the save (devices that support it)
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = e is HttpException ? e.message : 'Couldn\'t save. Your entry is still here: try again.';
      });
    }
  }

  void _another() {
    setState(() {
      _saved = null;
      _amount.clear();
      _merchant.clear();
      _note.clear();
      _reference.clear();
      _key = _newKey();
    });
    _amountFocus.requestFocus();
  }

  @override
  void dispose() {
    for (final c in [_amount, _merchant, _note, _reference, _otherMethod]) {
      c.dispose();
    }
    _amountFocus.dispose();
    super.dispose();
  }

  /// U23: typed but not saved. Back (the button, the gesture or predictive back) then asks before throwing it away.
  bool get _dirty =>
      _saved == null &&
      !_saving &&
      [_amount, _merchant, _note, _reference, _otherMethod].any((t) => t.text.trim().isNotEmpty);

  Future<void> _askToLeave() async {
    final discard = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: const Text('Discard your changes?'),
        content: const Text("What you typed here hasn't been saved."),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialog, false), child: const Text('Keep editing')),
          TextButton(onPressed: () => Navigator.pop(dialog, true), child: const Text('Discard')),
        ],
      ),
    );
    if (discard == true && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return ListenableBuilder(
      listenable: Listenable.merge([_amount, _merchant, _note, _reference, _otherMethod]),
      builder: (context, _) => PopScope(
        canPop: !_dirty,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) _askToLeave();
        },
        child: Scaffold(
          appBar: AppBar(title: const Text('Quick expense')),
          body: SafeArea(child: _body(c)),
        ),
      ),
    );
  }

  Widget _body(AppColors c) {
    if (_loadError != null) return Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(_loadError!, textAlign: TextAlign.center)));
    final accounts = _accounts;
    if (accounts == null) return Center(child: CircularProgressIndicator(color: c.accent));
    if (accounts.isEmpty) {
      return const Padding(
        padding: EdgeInsets.all(24),
        child: Text('Add an account in Cashflow › Accounts first: every expense is paid from one.'),
      );
    }
    final saved = _saved;
    if (saved != null) {
      return ListView(padding: const EdgeInsets.all(20), children: [
        Semantics(
          liveRegion: true,
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: c.tintMint, borderRadius: BorderRadius.circular(16)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Saved', style: TextStyle(fontWeight: FontWeight.w600)),
              const SizedBox(height: 4),
              Text(money(saved.amount, symbol: currencySymbol(saved.currency)), style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w600)),
              const SizedBox(height: 4),
              Text([saved.description, _account?.name, if (_method != null && !_other) _method].whereType<String>().join(' · ')),
            ]),
          ),
        ),
        const SizedBox(height: 16),
        Row(children: [
          Expanded(child: OutlinedButton(onPressed: _another, child: const Text('Add another'))),
          const SizedBox(width: 12),
          Expanded(child: FilledButton(onPressed: () => Navigator.of(context).pop(true), child: const Text('Done'))),
        ]),
      ]);
    }
    final account = _account!;
    final region = _region;
    final apps = region?.appsFor(_other ? null : _method) ?? const <String>[];
    return ListView(padding: const EdgeInsets.all(20), children: [
      TextField(
        controller: _amount,
        focusNode: _amountFocus,
        autofocus: true,
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        textInputAction: TextInputAction.next,
        style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w600),
        decoration: InputDecoration(labelText: 'Amount', prefixText: '${account.currency} '),
        onChanged: (_) => setState(() {}),
      ),
      const SizedBox(height: 16),
      DropdownButtonFormField<String>(
              icon: const SarvixIcon(SIcon.chevronDown),
        initialValue: _categoryId,
        isExpanded: true,
        decoration: const InputDecoration(labelText: 'Category'),
        items: [for (final cat in _categories) DropdownMenuItem(value: cat.id, child: Text(cat.name, overflow: TextOverflow.ellipsis))],
        onChanged: (id) => setState(() => _categoryId = id),
      ),
      const SizedBox(height: 16),
      DropdownButtonFormField<String>(
              icon: const SarvixIcon(SIcon.chevronDown),
        initialValue: _accountId,
        isExpanded: true,
        decoration: const InputDecoration(labelText: 'Paid from'),
        items: [for (final a in accounts) DropdownMenuItem(value: a.id, child: Text('${a.name} · ${a.currency}', overflow: TextOverflow.ellipsis))],
        onChanged: _pickAccount,
      ),
      const SizedBox(height: 16),
      Text('Paid with', style: TextStyle(fontWeight: FontWeight.w600, color: c.text)),
      const SizedBox(height: 8),
      Wrap(spacing: 8, runSpacing: 8, children: [
        for (final m in region?.methods ?? const <String>[])
          ChoiceChip(label: Text(m), selected: !_other && _method == m, onSelected: (_) => setState(() {
            _other = false;
            _method = m;
            if (!(region?.appsFor(m).contains(_app) ?? false)) _app = null;
          })),
        ChoiceChip(label: const Text('Other'), selected: _other, onSelected: (_) => setState(() {
          _other = true;
          _app = null;
        })),
      ]),
      if (_other) ...[
        const SizedBox(height: 8),
        TextField(controller: _otherMethod, maxLength: 40, decoration: const InputDecoration(labelText: 'How you paid')),
      ],
      if (apps.isNotEmpty) ...[
        const SizedBox(height: 8),
        DropdownButtonFormField<String?>(
              icon: const SarvixIcon(SIcon.chevronDown),
          initialValue: _app,
          isExpanded: true,
          decoration: InputDecoration(labelText: '$_method app (optional)'),
          items: [
            const DropdownMenuItem<String?>(value: null, child: Text('None')),
            for (final a in apps) DropdownMenuItem<String?>(value: a, child: Text(a)),
          ],
          onChanged: (a) => setState(() => _app = a),
        ),
      ],
      const SizedBox(height: 8),
      ExpansionTile(
        tilePadding: EdgeInsets.zero,
        title: const Text('Merchant, note, reference'),
        children: [
          TextField(controller: _merchant, maxLength: 80, decoration: const InputDecoration(labelText: 'Merchant (optional)')),
          TextField(controller: _note, maxLength: 500, decoration: const InputDecoration(labelText: 'Note (optional)')),
          TextField(controller: _reference, maxLength: 64, decoration: const InputDecoration(labelText: 'Reference, like a UPI or SPEI reference (optional)')),
        ],
      ),
      if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: TextStyle(color: c.expense))),
      const SizedBox(height: 16),
      FilledButton(
        onPressed: _saving ? null : _submit,
        style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52)),
        child: Text(_saving ? 'Saving…' : _value != null ? 'Save ${money(_value!, symbol: currencySymbol(account.currency))}' : 'Save'),
      ),
    ]);
  }
}
