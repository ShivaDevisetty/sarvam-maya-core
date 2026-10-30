import 'package:flutter/material.dart';

import 'screens/login_screen.dart';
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
  bool _signedIn = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  // The reduce-motion setting can change while the app is open.
  @override
  void didChangeAccessibilityFeatures() => setState(() {});

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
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
      title: 'Sarvam Maya Core',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(_appearance.accent, _appearance.style, Brightness.light),
      darkTheme: buildTheme(_appearance.accent, _appearance.style, Brightness.dark),
      themeMode: _appearance.mode,
      themeAnimationDuration: Motion.slow,
      themeAnimationCurve: Motion.easeInOut,
      home: AnimatedSwitcher(
        duration: Motion.slow,
        switchInCurve: Motion.ease,
        child: _signedIn
            ? AppShell(
                key: const ValueKey('shell'),
                appearance: _appearance,
                onSignOut: () => setState(() => _signedIn = false),
              )
            : LoginScreen(
                key: const ValueKey('login'),
                onSignedIn: () => setState(() => _signedIn = true),
              ),
      ),
    ),
  );
}
