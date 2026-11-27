import 'package:flutter/material.dart';

import '../../models/account_settings.dart';
import '../../services/api_client.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.dart';
import '../../widgets/duo_icon.dart';
import 'settings_pages.dart';

/// Settings on the phone (docs/settings-redesign): the account at the top, then grouped rows, each opening its own page,
/// and Sign out apart. The same sections as the web app's Settings, on the same routes, so an account-wide change on
/// either shows on the other. The admin's fields come from GET /api/settings; a member's from what the app knows (email
/// and role), since that route is the admin's.
class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, required this.appearance, required this.onSignOut});
  final AppearanceSettings appearance;
  final VoidCallback onSignOut;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  AccountSettings? _settings;
  bool _loading = false;
  String? _error;

  bool get _signedIn => ApiClient.instance.isSignedIn;
  bool get _admin => ApiClient.instance.account.value?.isAdmin ?? false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!_signedIn || !_admin) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final s = await ApiClient.instance.getSettings();
      if (!mounted) return;
      // The account's theme and accent (set here or on the web) apply on this phone too.
      applyAccountAppearance(widget.appearance, s);
      setState(() => _settings = s);
    } on HttpException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = "Couldn't reach the site. Check your connection and try again.");
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _open(Widget page) async {
    await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => page));
    if (mounted) _load(); // what changed there shows here
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final account = ApiClient.instance.account.value;
    final s = _settings;
    final email = s?.email ?? account?.email ?? '';
    final name = s?.name ?? '';
    final role = !_signedIn ? 'Look around: sample data' : _admin ? 'Administrator' : 'Member';
    final pages = SettingsPages(
      appearance: widget.appearance,
      settings: s,
      admin: _admin,
      signedIn: _signedIn,
      onSignOut: widget.onSignOut,
    );

    Widget row(String label, String icon, Widget page) => SettingsRow(label: label, icon: icon, onTap: () => _open(page));

    return Scaffold(
      backgroundColor: c.bg,
      appBar: AppBar(title: const Text('Settings'), backgroundColor: c.bg, surfaceTintColor: Colors.transparent),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 28), children: [
          ProfileHeader(name: name, email: email, role: role, photoUrl: s?.profilePhotoUrl),
          if (_signedIn) ...[
            const SizedBox(height: 10),
            Center(
              child: FilledButton.tonal(
                onPressed: () => _open(pages.editProfile()),
                child: const Text('Edit profile'),
              ),
            ),
          ],
          if (_loading) const Padding(padding: EdgeInsets.only(top: 12), child: Center(child: CircularProgressIndicator())),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Text(_error!, textAlign: TextAlign.center, style: TextStyle(color: c.expense)),
            ),
          const SizedBox(height: 18),
          SettingsGroup(children: [
            row('Appearance', 'appearance', pages.appearancePage()),
            if (_signedIn) row('Notifications', 'notification', pages.notifications()),
            if (_signedIn) row('Privacy & Security', 'security', pages.security()),
          ]),
          if (_signedIn)
            SettingsGroup(children: [
              row('Data & Storage', 'files', pages.dataStorage()),
              row('Sync & Backup', 'backup', pages.syncBackup()),
            ]),
          SettingsGroup(children: [
            if (_signedIn) row('Help & Support', 'help', pages.help()),
            row('About SARVIX CORE', 'info', pages.about()),
          ]),
          SettingsGroup(children: [
            ListTile(
              minVerticalPadding: 12,
              leading: Icon(Icons.logout_rounded, color: c.expense),
              title: Text(_signedIn ? 'Sign out' : 'Leave Look around', style: TextStyle(color: c.expense, fontWeight: FontWeight.w600)),
              onTap: () {
                Navigator.of(context).pop();
                widget.onSignOut();
              },
            ),
          ]),
        ]),
      ),
    );
  }
}

/// The account at the top of Settings: photo (or the first letter), name, email and role.
class ProfileHeader extends StatelessWidget {
  const ProfileHeader({super.key, required this.name, required this.email, required this.role, this.photoUrl});
  final String name;
  final String email;
  final String role;
  final String? photoUrl;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final shown = name.isNotEmpty ? name : (email.isNotEmpty ? email : 'Account');
    final initial = shown.characters.first.toUpperCase();
    // Built-in avatars are public files on the site; a photo from Files needs the web session, so the letter shows.
    final url = photoUrl?.split('#').first;
    final public = url != null && url.startsWith('/avatars/');
    final letter = Text(initial, style: TextStyle(fontSize: 36, fontWeight: FontWeight.w600, color: c.onContainer));
    return Column(children: [
      Container(
        width: 92,
        height: 92,
        clipBehavior: Clip.antiAlias,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: c.container, shape: BoxShape.circle),
        child: public
            ? Image.network('${ApiClient.instance.baseUrl}$url', fit: BoxFit.cover, width: 92, height: 92,
                errorBuilder: (_, __, ___) => letter)
            : letter,
      ),
      const SizedBox(height: 10),
      if (name.isNotEmpty) Text(name, textAlign: TextAlign.center, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600, color: c.text)),
      if (email.isNotEmpty) Text(email, textAlign: TextAlign.center, style: TextStyle(fontSize: 14, color: c.muted)),
      const SizedBox(height: 4),
      Text(role, textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: c.muted)),
    ]);
  }
}

/// A rounded card of rows with hairlines between them (a Material, so each row's ripple shows).
class SettingsGroup extends StatelessWidget {
  const SettingsGroup({super.key, required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    if (children.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Material(
        color: c.surface,
        clipBehavior: Clip.antiAlias,
        borderRadius: BorderRadius.circular(Radii.card),
        child: Column(children: [
          for (var i = 0; i < children.length; i++) ...[
            if (i > 0) Divider(height: 1, indent: 64, color: c.line),
            children[i],
          ],
        ]),
      ),
    );
  }
}

/// A settings row: the section's icon on a tinted tile, its name, and a chevron.
class SettingsRow extends StatelessWidget {
  const SettingsRow({super.key, required this.label, required this.icon, required this.onTap, this.subtitle, this.trailing});
  final String label;
  final String icon;
  final VoidCallback onTap;
  final String? subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return ListTile(
      minVerticalPadding: 12,
      leading: Container(
        width: 36,
        height: 36,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: c.container, borderRadius: BorderRadius.circular(12)),
        child: DuoIcon(icon, accent: c.accent, size: 20),
      ),
      title: Text(label, style: TextStyle(color: c.text)),
      subtitle: subtitle == null ? null : Text(subtitle!, style: TextStyle(fontSize: 12, color: c.muted)),
      trailing: trailing ?? Icon(Icons.chevron_right_rounded, color: c.muted),
      onTap: onTap,
    );
  }
}
