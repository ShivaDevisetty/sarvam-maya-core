import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/material.dart';

import 'screens/login_screen.dart';
import 'services/api_client.dart';
import 'services/session.dart';
import 'shell/app_shell.dart';
import 'theme/app_theme.dart';
import 'theme/tokens.dart';
import 'widgets/common.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await amountsHidden.load();
  runApp(const SarvamApp());
}

/// sarvam-maya-core Flutter client. It signs in to the live site (ADR 0006).
class SarvamApp extends StatefulWidget {
  const SarvamApp({super.key});

  @override
  State<SarvamApp> createState() => _SarvamAppState();
}

class _SarvamAppState extends State<SarvamApp> with WidgetsBindingObserver {
  final _appearance = AppearanceSettings();
  final _messenger = GlobalKey<ScaffoldMessengerState>();
  StreamSubscription<Uri>? _links;
  bool _signedIn = false;
  // Until the kept session (if any) has been checked: nothing signed-in shows before that.
  bool _restoring = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _links = AppLinks().uriLinkStream.listen(_onLink, onError: (_) {});
    ApiClient.instance.ended.addListener(_onEnded);
    _restore();
  }

  Future<void> _restore() async {
    final found = await ApiClient.instance.restore();
    if (!mounted) return;
    setState(() {
      _restoring = false;
      _signedIn = found == Restore.restored || found == Restore.offline;
    });
    if (found == Restore.ended) {
      _messenger.currentState?.showSnackBar(SnackBar(content: Text(SessionEnd.expired.message)));
    }
  }

  // The site confirmed the session is over (it ran out, or was revoked): back to sign-in, saying why.
  void _onEnded() {
    final why = ApiClient.instance.ended.value;
    if (why == null || !_signedIn) return;
    setState(() => _signedIn = false);
    _messenger.currentState?.showSnackBar(SnackBar(content: Text(why.message)));
  }

  // Back from Google's consent page (sarvixcore://oauth/callback?status=connected|cancelled|error&reason=…).
  void _onLink(Uri uri) {
    if (uri.scheme != 'sarvixcore' || uri.host != 'oauth' || !_signedIn) return;
    ApiClient.instance.refreshStorageStatus();
    final text = switch (uri.queryParameters['status']) {
      'connected' => 'Google Drive is connected.',
      'cancelled' => 'Nothing changed: Google sign-in was cancelled.',
      _ => uri.queryParameters['reason'] ?? 'Couldn\'t connect Google Drive.',
    };
    _messenger.currentState?.showSnackBar(SnackBar(content: Text(text)));
  }

  // Also when the app comes back without the link (the web build, or a browser that didn't hand it over).
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed || !_signedIn) return;
    ApiClient.instance.refreshStorageStatus();
    ApiClient.instance.revalidate(); // a session revoked meanwhile ends here; offline, it stands
  }

  // The reduce-motion setting can change while the app is open.
  @override
  void didChangeAccessibilityFeatures() => setState(() {});

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    ApiClient.instance.ended.removeListener(_onEnded);
    _links?.cancel();
    _appearance.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final a11y =
        WidgetsBinding.instance.platformDispatcher.accessibilityFeatures;
    Motion.reduced = a11y.disableAnimations || a11y.reduceMotion;
    return _app();
  }

  Widget _app() => ListenableBuilder(
    listenable: _appearance,
    builder: (context, _) => MaterialApp(
      scaffoldMessengerKey: _messenger,
      title: 'Sarvix Core',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(_appearance.accent, _appearance.style, Brightness.light),
      darkTheme: buildTheme(_appearance.accent, _appearance.style, Brightness.dark),
      themeMode: _appearance.mode,
      themeAnimationDuration: Motion.slow,
      themeAnimationCurve: Motion.easeInOut,
      home: AnimatedSwitcher(
        duration: Motion.slow,
        switchInCurve: Motion.ease,
        child: _restoring
            ? const _Checking(key: ValueKey('checking'))
            : _signedIn
            ? AppShell(
                key: const ValueKey('shell'),
                appearance: _appearance,
                onSignOut: () {
                  ApiClient.instance.signOut();
                  setState(() => _signedIn = false);
                },
              )
            : LoginScreen(
                key: const ValueKey('login'),
                onSignedIn: () {
                  // A real sign-in already cleared it; Look around must too, or its screens would show the
                  // ended session instead of their samples.
                  ApiClient.instance.ended.value = null;
                  setState(() => _signedIn = true);
                },
              ),
      ),
    ),
  );
}

/// While the kept session is checked at launch: the page colour and a spinner, never a signed-in screen.
class _Checking extends StatelessWidget {
  const _Checking({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    body: Center(
      child: Semantics(
        label: 'Checking your session',
        child: CircularProgressIndicator(color: context.colors.accent),
      ),
    ),
  );
}
