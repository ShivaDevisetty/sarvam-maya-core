import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../widgets/sarvix_icon.dart';
import '../../theme/solar_icons.dart';
import '../../app_info.dart';
import '../../data/category_look.dart';
import '../../models/account_settings.dart';
import '../../services/api_client.dart';
import '../../services/app_lock.dart';
import '../../shell/phone_navigation.dart' show openOnWeb;
import '../../theme/app_theme.dart';
import '../../theme/palettes.dart';
import '../../theme/tokens.dart';
import '../../widgets/category.dart';
import '../../widgets/storage_card.dart';
import '../appearance_screen.dart';
import 'info_pages.dart';
import 'settings_screen.dart';

/// '#RRGGBB' for an accent, as the web app stores it.
String hexOf(Color c) => '#${(c.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0').toUpperCase()}';

Color? colorOf(String? hex) {
  final m = RegExp(r'^#([0-9a-fA-F]{6})$').firstMatch(hex ?? '');
  return m == null ? null : Color(0xFF000000 | int.parse(m.group(1)!, radix: 16));
}

String themeOf(ThemeMode m) => switch (m) { ThemeMode.light => 'light', ThemeMode.dark => 'dark', ThemeMode.system => 'system' };
ThemeMode? modeOf(String? theme) => switch (theme) { 'light' => ThemeMode.light, 'dark' => ThemeMode.dark, 'system' => ThemeMode.system, _ => null };

/// The account's theme and accent (account-wide, set here or on the web) applied on this phone.
void applyAccountAppearance(AppearanceSettings appearance, AccountSettings s) {
  final mode = modeOf(s.theme);
  if (mode != null) appearance.setMode(mode);
  final accent = colorOf(s.accentColor);
  if (accent != null) appearance.setAccent(accent);
}

/// The section pages behind Settings' rows, built with what Settings loaded.
class SettingsPages {
  const SettingsPages({required this.appearance, required this.settings, required this.admin, required this.signedIn, required this.onSignOut});
  final AppearanceSettings appearance;
  final AccountSettings? settings;
  final bool admin;
  final bool signedIn;
  final VoidCallback onSignOut;

  Widget editProfile() => EditProfilePage(settings: settings, admin: admin);
  Widget region() => RegionPage(settings: settings, admin: admin);
  Widget appearancePage() => AppearancePage(appearance: appearance, syncs: signedIn, categoryLook: admin && signedIn);
  Widget notifications() => NotificationsPage(settings: settings, admin: admin);
  Widget security() => SecurityPage(onSignOut: onSignOut);
  Widget dataStorage() => const DataStoragePage();
  Widget syncBackup() => SyncBackupPage(admin: admin);
  Widget help() => HelpPage(admin: admin, signedIn: signedIn);
  Widget membership() => const MembershipPage();
  Widget planned() => const PlannedPage();
  Widget about() => AboutPage(admin: admin);
}

/// A section page: Settings' app bar with a back arrow, then the content.
class SettingsPage extends StatelessWidget {
  const SettingsPage({super.key, required this.title, required this.children});
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Scaffold(
      backgroundColor: c.bg,
      appBar: AppBar(title: Text(title), backgroundColor: c.bg, surfaceTintColor: Colors.transparent),
      body: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 28), children: children),
    );
  }
}

/// A short paragraph in the muted text colour.
class Note extends StatelessWidget {
  const Note(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 0, 4, 14),
        child: Text(text, style: TextStyle(fontSize: 13.5, height: 1.4, color: context.colors.muted)),
      );
}

void _say(BuildContext context, String text) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
String _reason(Object e) => e is HttpException ? e.message : "Couldn't reach the site. Check your connection and try again.";

// ── Edit profile ─────────────────────────────────────────────────────────────────────────────────────────────────

class EditProfilePage extends StatefulWidget {
  const EditProfilePage({super.key, required this.settings, required this.admin});
  final AccountSettings? settings;
  final bool admin;
  @override
  State<EditProfilePage> createState() => _EditProfilePageState();
}

class _EditProfilePageState extends State<EditProfilePage> {
  final _form = GlobalKey<FormState>();
  late final _name = TextEditingController(text: widget.settings?.name ?? '');
  late final _nickname = TextEditingController(text: widget.settings?.nickname ?? '');
  late final _phone = TextEditingController(text: widget.settings?.phoneNumber ?? '');
  bool _saving = false;

  @override
  void dispose() {
    _name.dispose();
    _nickname.dispose();
    _phone.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!(_form.currentState?.validate() ?? false)) return;
    setState(() => _saving = true);
    try {
      await ApiClient.instance.patchSettings({'name': _name.text.trim(), 'nickname': _nickname.text.trim(), if (widget.admin) 'phoneNumber': _phone.text.trim()});
      if (!mounted) return;
      _say(context, 'Profile saved');
      Navigator.of(context).pop();
    } catch (e) {
      if (mounted) _say(context, _reason(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.settings;
    if (s == null) {
      final email = ApiClient.instance.account.value?.email ?? '';
      return SettingsPage(title: 'Edit profile', children: [
        SettingsGroup(children: [
          ListTile(title: const Text('Email'), subtitle: Text(email.isEmpty ? '—' : email)),
          ListTile(title: const Text('Role'), subtitle: Text(widget.admin ? 'Administrator' : 'Member')),
        ]),
        const Note("Your profile couldn't be loaded. Go back and pull down to try again."),
      ]);
    }
    return SettingsPage(title: 'Edit profile', children: [
      Form(
        key: _form,
        child: SettingsGroup(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
            child: Column(children: [
              TextFormField(
                controller: _name,
                decoration: const InputDecoration(labelText: 'Full name'),
                textInputAction: TextInputAction.next,
                maxLength: widget.admin ? 120 : 80,
                validator: (v) => (v ?? '').trim().length < (widget.admin ? 1 : 2) ? 'Enter your name' : null,
              ),
              TextFormField(controller: _nickname, decoration: const InputDecoration(labelText: 'Display name / nickname'), maxLength: 60),
              if (widget.admin) TextFormField(controller: _phone, decoration: const InputDecoration(labelText: 'Phone number'), keyboardType: TextInputType.phone, maxLength: 30),
              TextFormField(initialValue: s.email, enabled: false, decoration: const InputDecoration(labelText: 'Email')),
            ]),
          ),
        ]),
      ),
      FilledButton(onPressed: _saving ? null : _save, child: Text(_saving ? 'Saving…' : 'Save')),
      const SizedBox(height: 14),
      if (widget.admin)
        SettingsGroup(children: [
          SettingsRow(
            label: 'Change photo',
            icon: 'profile',
            subtitle: 'Opens on the web: photos come from your Files',
            trailing: const SarvixIcon(SIcon.external, size: 18),
            onTap: () => openOnWeb(context, '/settings?section=account', 'Edit profile'),
          ),
        ])
      else ...[
        const SettingsGroup(children: [UnavailableRow(label: 'Profile photo', icon: 'camera', reason: 'Set by your administrator')]),
        const Note('Your email is your sign-in; the administrator can change it.'),
      ],
    ]);
  }
}

// ── Region & Formats ─────────────────────────────────────────────────────────────────────────────────────────────

/// Region & Formats on the phone (2026-12-04): the web's fields, saved where the web saves them (the admin's Settings, or a
/// member's own Account), so either shows the other's change. Number formats and the first day stay on the web.
class RegionPage extends StatefulWidget {
  const RegionPage({super.key, required this.settings, required this.admin});
  final AccountSettings? settings;
  final bool admin;
  @override
  State<RegionPage> createState() => _RegionPageState();
}

class _RegionPageState extends State<RegionPage> {
  static const _zones = ['Asia/Kolkata', 'UTC', 'America/New_York', 'Europe/London', 'Asia/Singapore'];
  static const _currencies = ['INR', 'USD', 'EUR', 'GBP', 'AUD'];
  static const _dates = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'];
  static const _times = ['24h', '12h'];
  late final _country = TextEditingController(text: widget.settings?.country ?? '');
  late String _zone = widget.settings?.timezone ?? 'Asia/Kolkata';
  late String _currency = widget.settings?.currency ?? 'INR';
  late String _date = widget.settings?.dateFormat ?? 'DD/MM/YYYY';
  late String _time = widget.settings?.timeFormat ?? '24h';
  bool _saving = false;

  @override
  void dispose() {
    _country.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      await ApiClient.instance.patchSettings({'country': _country.text.trim(), 'timezone': _zone, 'currency': _currency, 'dateFormat': _date, 'timeFormat': _time});
      if (mounted) _say(context, 'Saved');
    } catch (e) {
      if (mounted) _say(context, _reason(e)); // what was chosen stays, to save again
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (widget.settings == null) {
      return const SettingsPage(title: 'Region & Formats', children: [Note("Your settings couldn't be loaded. Go back and pull down to try again.")]);
    }
    // A value set elsewhere that isn't on a list stays, rather than turning into the list's first.
    List<String> withCurrent(List<String> list, String current) => list.contains(current) ? list : [current, ...list];
    Widget pick(String label, String value, List<String> options, void Function(String) set) => DropdownButtonFormField<String>(
              icon: const SarvixIcon(SIcon.chevronDown),
          initialValue: value,
          isExpanded: true,
          decoration: InputDecoration(labelText: label),
          items: [for (final o in withCurrent(options, value)) DropdownMenuItem(value: o, child: Text(o))],
          onChanged: _saving ? null : (v) => setState(() => set(v!)),
        );
    return SettingsPage(title: 'Region & Formats', children: [
      SettingsGroup(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
          child: Column(children: [
            TextField(controller: _country, enabled: !_saving, decoration: const InputDecoration(labelText: 'Country / region'), maxLength: 60),
            pick('Time zone', _zone, _zones, (v) => _zone = v),
            const SizedBox(height: 10),
            pick('Primary currency', _currency, _currencies, (v) => _currency = v),
            const SizedBox(height: 10),
            pick('Date format', _date, _dates, (v) => _date = v),
            const SizedBox(height: 10),
            pick('Time format', _time, _times, (v) => _time = v),
          ]),
        ),
      ]),
      FilledButton(onPressed: _saving ? null : _save, child: Text(_saving ? 'Saving…' : 'Save')),
      const SizedBox(height: 14),
      const SettingsGroupTitle('Language'),
      const SettingsGroup(children: [UnavailableRow(label: 'App language', icon: 'language', reason: 'English only for now')]),
      const Note('Number formats and the first day of the week are on the web.'),
    ]);
  }
}

// ── Appearance ───────────────────────────────────────────────────────────────────────────────────────────────────

/// The app's Appearance page. Signed in, a change of theme or accent is also saved to the account (as on the web), so the
/// web app and other phones pick it up; the colourful style, full black and the sidebar order stay on this phone. Category
/// pictures are the admin's to choose.
class AppearancePage extends StatefulWidget {
  const AppearancePage({super.key, required this.appearance, required this.syncs, required this.categoryLook});
  final AppearanceSettings appearance;
  final bool syncs;
  final bool categoryLook;
  @override
  State<AppearancePage> createState() => _AppearancePageState();
}

class _AppearancePageState extends State<AppearancePage> {
  // What the account has now, read up front (a lazy field would first be read after the change, and miss it).
  late ThemeMode _mode;
  late Color _accent;

  @override
  void initState() {
    super.initState();
    _mode = widget.appearance.mode;
    _accent = widget.appearance.accent;
    widget.appearance.addListener(_changed);
  }

  @override
  void dispose() {
    widget.appearance.removeListener(_changed);
    super.dispose();
  }

  Future<void> _changed() async {
    final a = widget.appearance;
    if (a.mode == _mode && a.accent == _accent) return;
    _mode = a.mode;
    _accent = a.accent;
    if (!widget.syncs) return;
    try {
      await ApiClient.instance.patchSettings({'theme': themeOf(_mode), 'accentColor': hexOf(_accent)});
    } catch (e) {
      if (mounted) _say(context, 'Saved on this phone only: ${_reason(e)}');
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Scaffold(
      backgroundColor: c.bg,
      appBar: AppBar(title: const Text('Appearance'), backgroundColor: c.bg, surfaceTintColor: Colors.transparent),
      body: AppearanceScreen(settings: widget.appearance, lead: [
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 0, 4, 12),
          child: Text(
            widget.syncs
                ? 'Theme, accent and icons are saved to your account, so the web app uses them too. The rest is this phone only.'
                : 'Saved on this phone only.',
            style: TextStyle(fontSize: 13, color: c.muted),
          ),
        ),
        const _IconStylePicker(),
        if (widget.categoryLook) const _CategoryShapePicker(),
      ]),
    );
  }
}

const _styleLabels = {
  'broken': 'Broken', 'line-duotone': 'Line duotone', 'linear': 'Linear', 'outline': 'Outline', 'bold': 'Bold', 'bold-duotone': 'Bold duotone',
};
const _colorLabels = {'colorful': 'Colorful', 'monochrome': 'Monochrome', 'adaptive': 'Theme adaptive'};
const _preview = [(SIcon.home, true), (SIcon.notes, true), (SIcon.cashflow, true), (SIcon.vault, true), (SIcon.search, false), (SIcon.notification, false), (SIcon.settings, false), (SIcon.add, false)];

/// Settings › Appearance › Icons (ADR 0030): Solar's six styles and three colour modes, applied at once everywhere.
/// Signed in they're the account's (the web app uses them too); in Look around, this phone's.
class _IconStylePicker extends StatelessWidget {
  const _IconStylePicker();

  Future<void> _save(BuildContext context, {String? style, String? color}) async {
    try {
      await ApiClient.instance.saveIconPrefs(style: style, color: color);
    } catch (e) {
      if (context.mounted) _say(context, _reason(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    Widget label(String text) => Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 8),
          child: Text(text, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: c.muted)),
        );
    return ListenableBuilder(
      listenable: Listenable.merge([IconPrefs.style, IconPrefs.color]),
      builder: (context, _) {
        final style = IconPrefs.style.value, colour = IconPrefs.color.value;
        final isDefault = style == defaultSolarStyle && colour == defaultIconColor;
        return Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            label('Icons'),
            Semantics(
              label: 'Icon preview: ${_styleLabels[style]}, ${_colorLabels[colour]}',
              child: Wrap(spacing: 8, runSpacing: 8, children: [
                for (final (icon, module) in _preview)
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(14)),
                    alignment: Alignment.center,
                    child: SarvixIcon(icon, size: 24, color: module ? null : c.text, module: module),
                  ),
              ]),
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              key: ValueKey('icon-style-$style'), // shows a change made elsewhere (Reset, another device)
              initialValue: style,
              decoration: const InputDecoration(labelText: 'Icon style'),
              isExpanded: true, // large text on a narrow phone: the choice shortens instead of overflowing
              icon: const SarvixIcon(SIcon.chevronDown),
              items: [for (final id in solarStyles) DropdownMenuItem(value: id, child: Text(_styleLabels[id]!, overflow: TextOverflow.ellipsis))],
              onChanged: (v) => v == null ? null : _save(context, style: v),
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              key: ValueKey('icon-colour-$colour'),
              initialValue: colour,
              decoration: const InputDecoration(labelText: 'Icon colour', helperText: 'Colorful gives each place its own colour. Warnings keep theirs.', helperMaxLines: 2),
              isExpanded: true,
              icon: const SarvixIcon(SIcon.chevronDown),
              items: [for (final id in iconColors) DropdownMenuItem(value: id, child: Text(_colorLabels[id]!, overflow: TextOverflow.ellipsis))],
              onChanged: (v) => v == null ? null : _save(context, color: v),
            ),
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: TextButton(
                onPressed: isDefault ? null : () => _save(context, style: defaultSolarStyle, color: defaultIconColor),
                child: const Text('Reset icons'),
              ),
            ),
          ]),
        );
      },
    );
  }
}

/// Settings › Appearance › Category icons on the phone: the six background shapes, saved to the account like the web
/// app's, so both draw category pictures the same way, and the artwork pack (Classic or an open-licence emoji pack).
class _CategoryShapePicker extends StatelessWidget {
  const _CategoryShapePicker();

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 8),
          child: Text('Category icon pack', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: c.muted)),
        ),
        ValueListenableBuilder<String?>(
          valueListenable: ApiClient.instance.categoryPack,
          builder: (context, chosen, _) => Wrap(spacing: 8, runSpacing: 8, children: [
            for (final entry in categoryPackNames.entries)
              ChoiceChip(
                avatar: CategoryTile(icon: 'shopping', colour: categoryColours[3], size: 24, pack: entry.key), // a picture every pack draws
                label: Text(entry.value),
                selected: (chosen ?? 'classic') == entry.key,
                onSelected: (_) async {
                  try {
                    await ApiClient.instance.saveCategoryPack(entry.key == 'classic' ? null : entry.key);
                  } catch (e) {
                    if (context.mounted) _say(context, _reason(e));
                  }
                },
              ),
          ]),
        ),
        const SizedBox(height: 14),
        Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 8),
          child: Text('Category icon shape', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: c.muted)),
        ),
        ValueListenableBuilder<String?>(
          valueListenable: ApiClient.instance.categoryShape,
          builder: (context, chosen, _) => Wrap(spacing: 8, runSpacing: 8, children: [
            for (final shape in categoryShapes)
              Semantics(
                label: categoryShapeLabels[shape],
                selected: chosen == shape,
                button: true,
                child: InkWell(
                  borderRadius: BorderRadius.circular(14),
                  onTap: () async {
                    try {
                      await ApiClient.instance.saveCategoryShape(shape);
                    } catch (e) {
                      if (context.mounted) _say(context, _reason(e));
                    }
                  },
                  child: Ink(
                    width: 52,
                    height: 52,
                    decoration: BoxDecoration(
                      color: chosen == shape ? c.container : c.surface2,
                      borderRadius: BorderRadius.circular(14),
                      border: chosen == shape ? Border.all(color: c.accent, width: 2) : null,
                    ),
                    child: Center(child: CategoryTile(icon: 'groceries', colour: categoryColours[3], size: 34, shape: shape)),
                  ),
                ),
              ),
          ]),
        ),
      ]),
    );
  }
}

// ── Notifications ────────────────────────────────────────────────────────────────────────────────────────────────

class NotificationsPage extends StatefulWidget {
  const NotificationsPage({super.key, required this.settings, required this.admin});
  final AccountSettings? settings;
  final bool admin;
  @override
  State<NotificationsPage> createState() => _NotificationsPageState();
}

class _NotificationsPageState extends State<NotificationsPage> {
  late bool _reminder = widget.settings?.txReminder ?? false;
  late bool _bills = widget.settings?.bills?.enabled ?? true;
  late bool _ids = widget.settings?.notifyIdExpiry ?? false;
  late bool _tasks = widget.settings?.notifyTaskReminders ?? false;
  String? _saving;

  // Each switch saves at once, the same fields the web's Settings › Notifications saves.
  Future<void> _set(String key, Map<String, Object?> change, VoidCallback apply, VoidCallback undo) async {
    setState(() {
      apply();
      _saving = key;
    });
    try {
      await ApiClient.instance.patchSettings(change);
    } catch (e) {
      if (!mounted) return;
      setState(undo);
      _say(context, _reason(e));
    } finally {
      if (mounted) setState(() => _saving = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.admin || widget.settings == null) {
      return SettingsPage(title: 'Notifications', children: [
        Note(widget.admin
            ? "Notifications couldn't be loaded. Go back and pull down to try again."
            : "Alerts are the admin's to set; a member account has none to change."),
      ]);
    }
    final timing = widget.settings!.bills?.timingHours ?? 24;
    Widget toggle(String key, String title, String sub, bool value, void Function(bool) onChanged) => SwitchListTile(
          title: Text(title),
          subtitle: Text(sub),
          value: value,
          onChanged: _saving != null
              ? null
              : (v) {
                  HapticFeedback.selectionClick(); // a tick on a switch (P06)
                  onChanged(v);
                },
        );
    return SettingsPage(title: 'Notifications', children: [
      SettingsGroup(children: [
        toggle('reminder', 'Transaction reminder', 'A nudge to add the day’s transactions.', _reminder,
            (on) => _set('reminder', {'txReminder': on}, () => _reminder = on, () => _reminder = !on)),
        toggle('bills', 'Upcoming bills', 'Bills and subscriptions due in the next 3 days.', _bills, (on) => _set(
            'bills',
            {'notifications': [{'module': 'BILLS', 'enabled': on, 'timingHours': timing, 'quietHoursStart': null, 'quietHoursEnd': null}]},
            () => _bills = on,
            () => _bills = !on)),
        toggle('ids', 'My IDs expiring', 'A week before a document expires.', _ids,
            (on) => _set('ids', {'notifyIdExpiry': on}, () => _ids = on, () => _ids = !on)),
        toggle('tasks', 'To-Do reminders', 'For reminder times in the evening (India time).', _tasks,
            (on) => _set('tasks', {'notifyTaskReminders': on}, () => _tasks = on, () => _tasks = !on)),
      ]),
      const Note('These are your account’s alerts, the same as on the web. They arrive as web push in browsers where '
          'alerts are turned on (web Settings › Notifications › This device); the phone app doesn’t receive push itself yet. '
          'The reminder type and time are set on the web.'),
    ]);
  }
}

// ── Privacy & Security ───────────────────────────────────────────────────────────────────────────────────────────

class SecurityPage extends StatefulWidget {
  const SecurityPage({super.key, required this.onSignOut});
  final VoidCallback onSignOut;
  @override
  State<SecurityPage> createState() => _SecurityPageState();
}

class _SecurityPageState extends State<SecurityPage> {
  final _form = GlobalKey<FormState>();
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _again = TextEditingController();
  bool _busy = false;
  static const _min = 8; // MIN_PASSWORD_LENGTH in the web app's lib/admins.ts; the server checks it again

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    _again.dispose();
    super.dispose();
  }

  // Both actions end every session, this one too, so the app signs out after telling the person why.
  Future<void> _endAndSignOut(String title, String text) async {
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (d) => AlertDialog(title: Text(title), content: Text(text), actions: [
        FilledButton(onPressed: () => Navigator.pop(d), child: const Text('Sign in again')),
      ]),
    );
    if (!mounted) return;
    Navigator.of(context).popUntil((route) => route.isFirst);
    widget.onSignOut();
  }

  Future<void> _change() async {
    if (!(_form.currentState?.validate() ?? false)) return;
    setState(() => _busy = true);
    try {
      await ApiClient.instance.changePassword(_current.text, _next.text);
      await _endAndSignOut('Password changed', 'Every session has ended, this one too. Sign in with your new password.');
    } catch (e) {
      if (mounted) _say(context, _reason(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _everywhere() async {
    final sure = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Sign out everywhere?'),
        content: const Text('Every browser and phone signed in to this account is signed out, this one too.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(d, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(d, true), child: const Text('Sign out everywhere')),
        ],
      ),
    );
    if (sure != true) return;
    setState(() => _busy = true);
    try {
      await ApiClient.instance.signOutEverywhere();
      await _endAndSignOut('Signed out everywhere', 'Sign in again to keep using the app.');
    } catch (e) {
      if (mounted) _say(context, _reason(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return SettingsPage(title: 'Privacy & Security', children: [
      Form(
        key: _form,
        child: SettingsGroup(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text('Change password', style: TextStyle(fontWeight: FontWeight.w600, color: context.colors.text)),
              TextFormField(controller: _current, obscureText: true, decoration: const InputDecoration(labelText: 'Current password'),
                  validator: (v) => (v ?? '').isEmpty ? 'Enter your current password' : null),
              TextFormField(controller: _next, obscureText: true, decoration: const InputDecoration(labelText: 'New password'),
                  validator: (v) => (v ?? '').length < _min ? 'Use at least $_min characters' : v == _current.text ? 'Choose a different password' : null),
              TextFormField(controller: _again, obscureText: true, decoration: const InputDecoration(labelText: 'New password again'),
                  validator: (v) => v != _next.text ? "The two don't match" : null),
              const SizedBox(height: 12),
              FilledButton(onPressed: _busy ? null : _change, child: Text(_busy ? 'Working…' : 'Change password')),
            ]),
          ),
        ]),
      ),
      SettingsGroup(children: [
        SettingsRow(label: 'Sign out everywhere', icon: 'signout', subtitle: 'Every browser and phone, this one too', onTap: _busy ? () {} : _everywhere),
      ]),
      FutureBuilder<bool>(
        future: LocalUnlock.instance.available(),
        builder: (context, snap) => Note(snap.data == true
            ? 'App lock (this phone only): when you come back after 5 minutes away, the app asks for your fingerprint, face or phone PIN.'
            : 'App lock (this phone only): needs a screen lock or fingerprint set up on this phone.'),
      ),
      const SettingsGroupTitle('Not available yet'),
      const SettingsGroup(children: [
        UnavailableRow(label: 'Two-step sign-in', icon: 'lock', reason: 'A second step after your password. On Planned Features'),
        UnavailableRow(label: 'Delete my account', icon: 'delete', reason: 'On Planned Features'),
      ]),
      const Note('Vault passwords and the view password are set in the web app (Vault and Settings › Privacy & Security).'),
    ]);
  }
}

// ── Data & Storage ───────────────────────────────────────────────────────────────────────────────────────────────

class DataStoragePage extends StatelessWidget {
  const DataStoragePage({super.key});
  @override
  Widget build(BuildContext context) => const SettingsPage(title: 'Data & Storage', children: [
        StorageCard(),
        SizedBox(height: 14),
        Note('Files are kept in your own Google Drive. Space used, uploads, cleanup and CSV exports are in the web app’s '
            'Settings › Data & Storage.'),
      ]);
}

// ── Sync & Backup ────────────────────────────────────────────────────────────────────────────────────────────────

class SyncBackupPage extends StatefulWidget {
  const SyncBackupPage({super.key, required this.admin});
  final bool admin;
  @override
  State<SyncBackupPage> createState() => _SyncBackupPageState();
}

class _SyncBackupPageState extends State<SyncBackupPage> {
  BackupStatus? _status;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    if (widget.admin) _check();
  }

  Future<void> _check() async {
    try {
      final s = await ApiClient.instance.getBackupStatus();
      if (mounted) setState(() => _status = s);
    } catch (e) {
      if (mounted) setState(() => _error = _reason(e));
    }
  }

  Future<void> _run() async {
    setState(() => _busy = true);
    try {
      final s = await ApiClient.instance.runBackup();
      if (!mounted) return;
      setState(() => _status = s);
      _say(context, 'Backed up to your Google Drive');
    } catch (e) {
      if (mounted) _say(context, _reason(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.admin) {
      return const SettingsPage(title: 'Sync & Backup', children: [
        Note('Backups are the admin’s: one copy of the whole app goes to the admin’s Google Drive. Your files are '
            'already in your own Drive.'),
      ]);
    }
    final s = _status;
    final last = s?.lastAt;
    final line = _error ??
        (s == null
            ? 'Checking…'
            : !s.connected
                ? 'Google Drive isn’t connected, so there’s nowhere to back up to yet.'
                : s.error ?? (last == null ? 'No backup yet.' : 'Last backup ${MaterialLocalizations.of(context).formatMediumDate(last.toLocal())} · ${((s.lastSize ?? 0) / 1048576).toStringAsFixed(1)} MB'));
    return SettingsPage(title: 'Sync & Backup', children: [
      SettingsGroup(children: [
        ListTile(
          title: const Text('Back up to Google Drive'),
          subtitle: Text(line),
          trailing: s?.connected == true
              ? FilledButton(onPressed: _busy ? null : _run, child: Text(_busy ? 'Backing up…' : 'Back up now'))
              : null,
        ),
      ]),
      if (s != null && !s.connected)
        SettingsGroup(children: [
          SettingsRow(label: 'Connect Google Drive', icon: 'files', onTap: () async {
            try {
              final url = await ApiClient.instance.driveConnectUrl();
              if (context.mounted) await openOnWeb(context, url.toString(), 'Google Drive');
            } catch (e) {
              if (context.mounted) _say(context, _reason(e));
            }
          }),
        ]),
      SettingsGroup(children: [
        SettingsRow(
          label: 'Export & import',
          icon: 'backup',
          subtitle: 'Opens on the web: the full archive download',
          trailing: const SarvixIcon(SIcon.external, size: 18),
          onTap: () => openOnWeb(context, '/settings?section=sync', 'Sync & Backup'),
        ),
        SettingsRow(
          label: 'Calendar sync',
          icon: 'calendar',
          subtitle: 'Opens on the web: the feed for Google Calendar and iPhones',
          trailing: const SarvixIcon(SIcon.external, size: 18),
          onTap: () => openOnWeb(context, '/settings?section=modules&module=calendar', 'Calendar sync'),
        ),
      ]),
    ]);
  }
}

// ── Help & Support ───────────────────────────────────────────────────────────────────────────────────────────────

class HelpPage extends StatefulWidget {
  const HelpPage({super.key, this.admin = false, this.signedIn = true});
  final bool admin, signedIn;
  @override
  State<HelpPage> createState() => _HelpPageState();
}

class _HelpPageState extends State<HelpPage> {
  final _form = GlobalKey<FormState>();
  final _subject = TextEditingController();
  final _message = TextEditingController();
  bool _sending = false;
  // The kind goes in front of the subject, as the web's form does, so the Support inbox shows it.
  String _kind = '';
  static const _kinds = {'': 'Message', 'Bug: ': 'Report a bug', 'Idea: ': 'Suggest a feature'};

  @override
  void dispose() {
    _subject.dispose();
    _message.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (!(_form.currentState?.validate() ?? false)) return;
    setState(() => _sending = true);
    try {
      final text = _message.text.trim();
      await ApiClient.instance.sendSupport('$_kind${_subject.text.trim()}', _kind == 'Bug: ' ? '$text\n\nPhone app $kAppVersion' : text);
      if (!mounted) return;
      _subject.clear();
      _message.clear();
      _say(context, 'Sent. The reply shows in Support on the web.');
    } catch (e) {
      if (mounted) _say(context, _reason(e));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return SettingsPage(title: 'Help & Support', children: [
      if (widget.signedIn) ...[const SettingsGroupTitle('Contact us'), Form(
        key: _form,
        child: SettingsGroup(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Wrap(spacing: 8, runSpacing: 4, children: [
                for (final MapEntry(:key, :value) in _kinds.entries)
                  ChoiceChip(label: Text(value), selected: _kind == key, onSelected: (_) => setState(() => _kind = key)),
              ]),
              TextFormField(controller: _subject, maxLength: 110, decoration: const InputDecoration(labelText: 'Subject'),
                  validator: (v) => (v ?? '').trim().isEmpty ? 'Add a subject' : null),
              TextFormField(controller: _message, maxLength: 1900, minLines: 4, maxLines: 8, decoration: const InputDecoration(labelText: 'Message'),
                  validator: (v) => (v ?? '').trim().isEmpty ? 'Write a message' : null),
              const SizedBox(height: 8),
              FilledButton(onPressed: _sending ? null : _send, child: Text(_sending ? 'Sending…' : 'Send')),
            ]),
          ),
        ]),
      ),
      const Note('Messages go to the app’s Support inbox; replies show in Support on the web.'),
      ],
      HelpGuides(admin: widget.admin),
    ]);
  }
}

// ── About ────────────────────────────────────────────────────────────────────────────────────────────────────────

class AboutPage extends StatelessWidget {
  const AboutPage({super.key, required this.admin});
  final bool admin;
  @override
  Widget build(BuildContext context) {
    return SettingsPage(title: 'About SARVIX CORE', children: [
      SettingsGroup(children: [
        const ListTile(title: Text('Version'), subtitle: Text(kAppVersion)),
        // Solar's licence (CC BY 4.0, ADR 0030) asks for its credit where the icons are used.
        const ListTile(title: Text('Icons'), subtitle: Text('Solar by 480 Design, CC BY 4.0')),
        SettingsRow(
          label: 'Open-source licences',
          icon: 'info',
          // The licences page heads itself with the app's icon: Brand Kit V3.2's transparent mark.
          onTap: () => showLicensePage(
            context: context,
            applicationName: 'SARVIX CORE',
            applicationVersion: kAppVersion,
            applicationIcon: Padding(
              padding: const EdgeInsets.all(8),
              child: Image.asset('assets/images/sarvix-logo.png', width: 56, height: 56, excludeFromSemantics: true),
            ),
          ),
        ),
        if (admin)
          SettingsRow(
            label: 'Credits',
            icon: 'help',
            subtitle: 'Opens on the web',
            trailing: const SarvixIcon(SIcon.external, size: 18),
            onTap: () => openOnWeb(context, '/settings?section=credits', 'Credits'),
          ),
      ]),
    ]);
  }
}
