import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../services/api_client.dart';
import '../theme/tokens.dart';
import '../widgets/duo_icon.dart';

/// Phones (docs/mobile-ui/README.md, the same rules as the web app's lib/mobileNav.ts): a floating capsule with
/// Home · Notes · Cashflow · Vault · Menu on those four pages; Menu, or a swipe right from the left edge, opens the
/// drawer of the other eight modules; a module, the Account page and Appearance open full screen.
const kPrimary = ['Home', 'Notes', 'Cashflow', 'Vault'];
const kDrawer = ['To-Do', 'Calendar', 'Fitness', 'My Journey', 'Wealth', 'Travel', 'Files', 'My IDs'];

/// The Menu mark: a diamond, a triangle, a circle and a square in a 2 by 2 grid (the web's MuseMark).
class MuseMenuIcon extends StatelessWidget {
  const MuseMenuIcon({super.key, required this.color, this.size = 24});
  final Color color;
  final double size;
  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: _MusePainter(color));
}

class _MusePainter extends CustomPainter {
  const _MusePainter(this.color);
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 24);
    final p = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeJoin = StrokeJoin.round;
    canvas.drawPath(Path()..moveTo(7, 2.5)..lineTo(11, 6.5)..lineTo(7, 10.5)..lineTo(3, 6.5)..close(), p);
    canvas.drawPath(Path()..moveTo(17, 3)..lineTo(21, 10)..lineTo(13, 10)..close(), p);
    canvas.drawCircle(const Offset(7, 17), 3.6, p);
    canvas.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(13.4, 13.4, 7.2, 7.2), const Radius.circular(1.2)), p);
  }

  @override
  bool shouldRepaint(_MusePainter old) => old.color != color;
}

/// One capsule entry: the module's label, its Two-colour icon name, and whether it's the open page.
class CapsuleItem {
  const CapsuleItem(this.label, this.icon, {required this.selected});
  final String label;
  final String icon;
  final bool selected;
}

/// The floating capsule above the home indicator. [items] are the primary pages this account may open.
class PhoneCapsule extends StatelessWidget {
  const PhoneCapsule({super.key, required this.items, required this.onSelect, required this.onMenu, required this.menuOpen});
  final List<CapsuleItem> items;
  final ValueChanged<String> onSelect;
  final VoidCallback onMenu;
  final bool menuOpen;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return SafeArea(
      top: false,
      minimum: const EdgeInsets.only(bottom: 10),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12),
        // heightFactor 1: Scaffold's bottom slot is loosely constrained, and a plain Center would fill the screen.
        child: Align(
          heightFactor: 1,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 448),
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: c.navBg,
                border: Border.all(color: c.line),
                borderRadius: BorderRadius.circular(Radii.pill),
                boxShadow: c.cardShadow,
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4),
                child: Row(children: [
                  for (final item in items)
                    Expanded(
                      child: _CapsuleButton(
                        label: item.label,
                        selected: item.selected && !menuOpen,
                        icon: DuoIcon(item.icon, accent: c.accent, selected: item.selected && !menuOpen),
                        onTap: () => onSelect(item.label),
                      ),
                    ),
                  Expanded(
                    child: _CapsuleButton(
                      label: 'Menu',
                      semantics: 'Menu: more modules',
                      selected: menuOpen,
                      icon: MuseMenuIcon(color: menuOpen ? c.onContainer : c.text),
                      onTap: onMenu,
                    ),
                  ),
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _CapsuleButton extends StatelessWidget {
  const _CapsuleButton({required this.label, required this.icon, required this.selected, required this.onTap, this.semantics});
  final String label;
  final Widget icon;
  final bool selected;
  final VoidCallback onTap;
  final String? semantics;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Semantics(
      button: true,
      selected: selected,
      label: semantics ?? label,
      excludeSemantics: true,
      child: InkWell(
        borderRadius: BorderRadius.circular(Radii.pill),
        onTap: onTap,
        child: SizedBox(
          height: 64,
          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
            AnimatedContainer(
              duration: Motion.fast,
              curve: Motion.ease,
              width: 52,
              height: 30,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: selected ? c.navIndicator : Colors.transparent,
                borderRadius: BorderRadius.circular(Radii.pill),
              ),
              child: icon,
            ),
            const SizedBox(height: 3),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 12, color: c.text, fontWeight: selected ? FontWeight.w600 : FontWeight.w400),
            ),
          ]),
        ),
      ),
    );
  }
}

/// The left drawer: the eight modules this account may open, and nothing else (Account and Settings sit behind the
/// photo at the top right). Scaffold opens it from Menu or an edge swipe, and closes it on Back, a tap outside or a
/// swipe left.
class ModuleDrawer extends StatelessWidget {
  const ModuleDrawer({super.key, required this.items, required this.current, required this.onSelect});
  final List<({String label, String icon})> items;
  final String current;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Drawer(
      backgroundColor: c.surface,
      width: (MediaQuery.sizeOf(context).width - 48).clamp(240.0, 320.0),
      child: SafeArea(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 8, 10),
            child: Row(children: [
              Expanded(child: Text('SARVIX CORE', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600, color: c.text, letterSpacing: .6))),
              IconButton(tooltip: 'Close menu', icon: Icon(Icons.close_rounded, color: c.text), onPressed: () => Scaffold.of(context).closeDrawer()),
            ]),
          ),
          Expanded(
            child: ListView(padding: const EdgeInsets.symmetric(horizontal: 10), children: [
              for (final item in items)
                Padding(
                  padding: const EdgeInsets.only(bottom: 2),
                  child: ListTile(
                    selected: item.label == current,
                    selectedTileColor: c.container,
                    selectedColor: c.onContainer,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.pill)),
                    leading: DuoIcon(item.icon, accent: c.accent, selected: item.label == current),
                    title: Text(item.label, style: TextStyle(color: item.label == current ? c.onContainer : c.text)),
                    trailing: Icon(Icons.chevron_right_rounded, color: c.muted),
                    onTap: () {
                      Scaffold.of(context).closeDrawer();
                      onSelect(item.label);
                    },
                  ),
                ),
            ]),
          ),
        ]),
      ),
    );
  }
}

/// Opens a page of the web app in the browser, where the account signs in (and the Vault unlocks) as usual: the
/// app's session isn't shared with it, and nothing is shown inside the app.
Future<void> openOnWeb(BuildContext context, String path, String what) async {
  final uri = Uri.parse(ApiClient.instance.baseUrl).resolve(path);
  final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
  if (!ok && context.mounted) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text("Couldn't open $what.")));
  }
}

/// A module the phone app doesn't have yet (Notes, Vault, Calendar, Fitness, Travel): said plainly, with a button to
/// open it on the web. No sample data and no web view.
class WebModuleScreen extends StatelessWidget {
  const WebModuleScreen({super.key, required this.label, required this.icon, required this.path});
  final String label;
  final String icon;
  final String path;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Container(
              width: 72,
              height: 72,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: c.container, borderRadius: BorderRadius.circular(Radii.card)),
              child: DuoIcon(icon, accent: c.accent, selected: true, size: 34),
            ),
            const SizedBox(height: 18),
            Text(label, style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, color: c.text)),
            const SizedBox(height: 8),
            Text(
              "$label isn't in the phone app yet. Open it on the web: you sign in there as usual, and nothing from it is kept on this phone.",
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 15, height: 1.4, color: c.muted),
            ),
            const SizedBox(height: 20),
            FilledButton.icon(
              onPressed: () => openOnWeb(context, path, label),
              icon: const Icon(Icons.open_in_new_rounded, size: 18),
              label: Text('Open $label on the web'),
            ),
          ]),
        ),
      ),
    );
  }
}

/// The account's photo spot at the top right of every phone page: the email's first letter (the app knows the
/// account's email and role, not its photo). Opens [AccountScreen].
class AccountButton extends StatelessWidget {
  const AccountButton({super.key, required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final email = ApiClient.instance.account.value?.email ?? '';
    final initial = email.isEmpty ? '?' : email.characters.first.toUpperCase();
    return Semantics(
      button: true,
      label: email.isEmpty ? 'Account' : 'Account: $email',
      excludeSemantics: true,
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: Container(
          width: 44,
          height: 44,
          alignment: Alignment.center,
          decoration: BoxDecoration(color: c.container, shape: BoxShape.circle),
          child: Text(initial, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: c.onContainer)),
        ),
      ),
    );
  }
}

/// The full-screen Account page: the account at the top, then grouped rows. Appearance opens in the app; the rest are
/// the web app's own Settings pages (the admin's) or Account page (a member's), opened in the browser and marked so.
class AccountScreen extends StatelessWidget {
  const AccountScreen({super.key, required this.onAppearance, required this.onSignOut});
  final VoidCallback onAppearance;
  final VoidCallback onSignOut;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final account = ApiClient.instance.account.value;
    final admin = account?.isAdmin ?? false;
    final signedIn = ApiClient.instance.isSignedIn; // false in Look around (sample data, no account)
    final email = account?.email ?? '';
    Widget row(String label, String icon, VoidCallback onTap, {bool web = false}) => ListTile(
          minVerticalPadding: 12,
          leading: Container(
            width: 36,
            height: 36,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: c.container, borderRadius: BorderRadius.circular(12)),
            child: DuoIcon(icon, accent: c.accent, size: 20),
          ),
          title: Text(label, style: TextStyle(color: c.text)),
          subtitle: web ? Text('Opens on the web', style: TextStyle(fontSize: 12, color: c.muted)) : null,
          trailing: Icon(web ? Icons.open_in_new_rounded : Icons.chevron_right_rounded, size: 18, color: c.muted),
          onTap: onTap,
        );
    // A Material, not a coloured box, so each row's tap ripple shows.
    Widget group(List<Widget> rows) => Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: Material(
            color: c.surface,
            clipBehavior: Clip.antiAlias,
            borderRadius: BorderRadius.circular(Radii.card),
            child: Column(children: [
            for (var i = 0; i < rows.length; i++) ...[
              if (i > 0) Divider(height: 1, indent: 64, color: c.line),
              rows[i],
            ],
          ]),
          ),
        );
    void web(String path, String what) => openOnWeb(context, path, what);
    return Scaffold(
      backgroundColor: c.bg,
      appBar: AppBar(title: const Text('Account'), backgroundColor: c.bg, surfaceTintColor: Colors.transparent),
      body: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
        Center(
          child: Container(
            width: 88,
            height: 88,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: c.container, shape: BoxShape.circle),
            child: Text(email.isEmpty ? '?' : email.characters.first.toUpperCase(),
                style: TextStyle(fontSize: 36, fontWeight: FontWeight.w600, color: c.onContainer)),
          ),
        ),
        const SizedBox(height: 10),
        if (email.isNotEmpty) Text(email, textAlign: TextAlign.center, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: c.text)),
        Text(!signedIn ? 'Look around: sample data' : admin ? 'Administrator' : 'Member', textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: c.muted)),
        if (admin) ...[
          const SizedBox(height: 10),
          Center(child: OutlinedButton(onPressed: () => web('/settings?section=account', 'your profile'), child: const Text('Edit profile on the web'))),
        ],
        const SizedBox(height: 18),
        if (!signedIn) ...[
          group([row('Appearance', 'appearance', onAppearance)]),
        ] else if (admin) ...[
          group([
            row('My Profile', 'profile', () => web('/settings?section=account', 'My Profile'), web: true),
            row('Sync & Backup', 'backup', () => web('/settings?section=data', 'Sync & Backup'), web: true),
            row('Notifications', 'notification', () => web('/settings?section=notifications', 'Notifications'), web: true),
          ]),
          group([
            row('Appearance', 'appearance', onAppearance),
            row('Security & Privacy', 'security', () => web('/settings?section=security', 'Security & Privacy'), web: true),
            row('Settings', 'settings', () => web('/settings', 'Settings'), web: true),
          ]),
          group([
            row('Help & Support', 'help', () => web('/settings?section=contact', 'Help & Support'), web: true),
            row('About SARVIX CORE', 'info', () => web('/settings?section=about', 'About'), web: true),
          ]),
        ] else ...[
          // A member has no Settings: their password, storage and contact form are on the web's Account page.
          group([
            row('Appearance', 'appearance', onAppearance),
            row('Security & Privacy', 'security', () => web('/account#account-password', 'Security & Privacy'), web: true),
            row('Sync & Backup', 'backup', () => web('/account#account-storage', 'Sync & Backup'), web: true),
          ]),
          group([row('Help & Support', 'help', () => web('/account#account-contact', 'Help & Support'), web: true)]),
        ],
        group([
          ListTile(
            minVerticalPadding: 12,
            leading: Icon(Icons.logout_rounded, color: c.expense),
            title: Text(signedIn ? 'Sign out' : 'Leave Look around', style: TextStyle(color: c.expense, fontWeight: FontWeight.w600)),
            onTap: () {
              Navigator.pop(context);
              onSignOut();
            },
          ),
        ]),
      ]),
    );
  }
}
