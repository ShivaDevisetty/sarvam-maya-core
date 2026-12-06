import 'dart:async';
import 'dart:convert';

import 'package:app_links/app_links.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:quick_actions/quick_actions.dart';

import 'data/category_look.dart';
import 'widgets/sarvix_icon.dart';
import 'screens/ids_screen.dart';
import 'screens/lock_screen.dart';
import 'screens/login_screen.dart';
import 'screens/quick_expense_screen.dart';
import 'services/app_lock.dart';
import 'services/api_client.dart';
import 'services/session.dart';
import 'shell/app_shell.dart';
import 'theme/app_theme.dart';
import 'theme/motion_state.dart';
import 'theme/palettes.dart';
import 'theme/tokens.dart';
import 'widgets/common.dart';

Future<void> main() async {
  // The launch screen stays up until Flutter's first frame; that frame waits for the logo to be decoded (_Checking),
  // so the system's picture hands over to the same picture, never to an empty page (ADR 0031).
  WidgetsFlutterBinding.ensureInitialized().deferFirstFrame();
  _CheckingState.firstFrameHeld = true;
  // The category icon packs' map (data/category_look.dart); without it every tile keeps its Classic picture.
  try {
    CategoryPacks.read(jsonDecode(await rootBundle.loadString('assets/category-packs/manifest.json')) as Map<String, dynamic>);
  } catch (_) {}
  await amountsHidden.load();
  // The interface icons' licence, listed with the packages' in About › Open-source licences (ADR 0030).
  LicenseRegistry.addLicense(() async* {
    yield const LicenseEntryWithLineBreaks(['Solar icons'],
        'Solar by 480 Design (https://github.com/480-Design/Solar-Icon-Set), from @iconify-json/solar 1.2.16.\n'
        'Licensed under Creative Commons Attribution 4.0 International: https://creativecommons.org/licenses/by/4.0/\n'
        'Changes: only the icons the app uses are copied, and each is drawn in the colour the app chooses.');
  });
  PerfMonitor.start(); // O38: measures the first frames; decoration steps back on a slow phone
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
  var _navigator = GlobalKey<NavigatorState>();
  // The launcher shortcut was used and Quick Expense hasn't opened yet (it waits for sign-in and the unlock).
  bool _quickExpenseAsked = false;
  StreamSubscription<Uri>? _links;
  bool _signedIn = false;
  // Until the kept session (if any) has been checked: nothing signed-in shows before that.
  bool _restoring = true;
  // The phone's own unlock in front of the signed-in app (after a restore, and after 5 minutes away).
  final _lock = AppLock();
  // The shell is first built after the first unlock, so nothing loads behind a lock that was never opened.
  bool _shellOpened = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _links = AppLinks().uriLinkStream.listen(_onLink, onError: (_) {});
    ApiClient.instance.ended.addListener(_onEnded);
    _lock.addListener(_onLockChanged);
    // A document number shows only after the phone confirms the person (when it can).
    IdsScreen.confirmReveal = (_) => _lock.confirm('Show the document number');
    _setUpShortcuts();
    _restore();
  }

  // Android's launcher shortcut (quick_actions): long-press the icon, "Quick expense". It opens only once signed in and
  // unlocked; used before that, it waits.
  void _setUpShortcuts() {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return;
    const actions = QuickActions();
    actions.initialize((type) {
      if (type != 'quick_expense') return;
      _quickExpenseAsked = true;
      _openAskedShortcut();
    });
    actions.setShortcutItems(const [ShortcutItem(type: 'quick_expense', localizedTitle: 'Quick expense')]).catchError((_) {});
  }

  void _openAskedShortcut() {
    if (!_quickExpenseAsked || !_signedIn || _restoring || _lock.locked) return;
    _quickExpenseAsked = false;
    WidgetsBinding.instance.addPostFrameCallback((_) => _navigator.currentState?.push(QuickExpenseScreen.route()));
  }

  // Locked: the lock screen covers the whole app, its pages and dialogs included.
  bool get _covered => _signedIn && !_restoring && _lock.locked;

  // A new navigator drops every open page and dialog at once, with no closing animation over the sign-in screen.
  void _dropPages() => _navigator = GlobalKey<NavigatorState>();

  // Android's back while locked leaves the app; it never reaches the pages behind the lock.
  @override
  Future<bool> didPopRoute() async {
    if (!_covered) return false;
    unawaited(SystemNavigator.pop());
    return true;
  }

  void _onLockChanged() {
    setState(() {});
    _openAskedShortcut();
  }

  // From the lock screen: forget the kept session and sign in with the password.
  void _usePassword() {
    _lock.release();
    ApiClient.instance.signOut();
    setState(() {
      _signedIn = false;
      _shellOpened = false;
      _dropPages();
    });
  }

  Future<void> _restore() async {
    final found = await ApiClient.instance.restore();
    if (!mounted) return;
    // A kept session is someone's open account: the phone confirms who is holding it before it shows.
    if (found == Restore.restored || found == Restore.offline) await _lock.lockIfAvailable();
    if (!mounted) return;
    setState(() {
      _restoring = false;
      _signedIn = found == Restore.restored || found == Restore.offline;
    });
    if (found == Restore.restored) ApiClient.instance.refreshCategoryLook(); // the account's shape on a cold start
    // Icons: this phone's last known choice at once (the account's, or Look around's), then the account's own.
    await IconPrefs.loadLocal(signedIn: found == Restore.restored || found == Restore.offline);
    if (found == Restore.restored) ApiClient.instance.refreshIconPrefs();
    _openAskedShortcut();
    if (found == Restore.ended) {
      _messenger.currentState?.showSnackBar(SnackBar(content: Text(SessionEnd.expired.message)));
    }
  }

  // The site confirmed the session is over (it ran out, or was revoked): back to sign-in, saying why.
  void _onEnded() {
    final why = ApiClient.instance.ended.value;
    if (why == null || !_signedIn) return;
    _lock.release();
    setState(() {
      _signedIn = false;
      _shellOpened = false;
      _dropPages();
    });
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
    // Look around (no session) never locks.
    if (!_signedIn || !ApiClient.instance.isSignedIn) return;
    if (state == AppLifecycleState.paused || state == AppLifecycleState.hidden) _lock.wentAway();
    if (state != AppLifecycleState.resumed) return;
    _lock.cameBack();
    ApiClient.instance.refreshStorageStatus();
    ApiClient.instance.refreshCategoryLook();
    ApiClient.instance.refreshIconPrefs();
    ApiClient.instance.revalidate(); // a session revoked meanwhile ends here; offline, it stands
  }

  // The reduce-motion setting can change while the app is open.
  @override
  void didChangeAccessibilityFeatures() => setState(() {});

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    ApiClient.instance.ended.removeListener(_onEnded);
    _lock.removeListener(_onLockChanged);
    _lock.dispose();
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

  /// The shell. Before the first unlock it isn't built at all.
  Widget _signedInView() {
    if (!_lock.locked) _shellOpened = true;
    if (!_shellOpened) return const SizedBox.expand(key: ValueKey('shell'));
    return AppShell(
      key: const ValueKey('shell'),
      appearance: _appearance,
      onSignOut: () {
        _lock.release();
        ApiClient.instance.signOut();
        setState(() {
          _signedIn = false;
          _shellOpened = false;
        });
      },
    );
  }

  /// The app's navigator with the lock screen over it while locked. Locked, nothing behind it is painted, read out,
  /// focused or animated, and what was open or typed there is still there after the unlock.
  Widget _underLock(BuildContext context, Widget? child) => Stack(
    fit: StackFit.expand,
    children: [
      Offstage(
        offstage: _covered,
        child: TickerMode(
          enabled: !_covered,
          child: ExcludeFocus(
            excluding: _covered,
            child: ExcludeSemantics(excluding: _covered, child: child),
          ),
        ),
      ),
      if (_covered) LockScreen(lock: _lock, onUsePassword: _usePassword),
    ],
  );

  Widget _app() => ListenableBuilder(
    listenable: _appearance,
    builder: (context, _) => MaterialApp(
      scaffoldMessengerKey: _messenger,
      navigatorKey: _navigator,
      builder: _underLock,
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
            ? _signedInView()
            : LoginScreen(
                key: const ValueKey('login'),
                onSignedIn: () {
                  // A real sign-in already cleared it; Look around must too, or its screens would show the
                  // ended session instead of their samples.
                  ApiClient.instance.ended.value = null;
                  // Look around keeps its own icon choice on this phone; a real sign-in loads the account's.
                  if (!ApiClient.instance.isSignedIn) IconPrefs.loadLocal(signedIn: false);
                  setState(() => _signedIn = true);
                  _openAskedShortcut();
                },
              ),
      ),
    ),
  );
}

/// While the kept session is checked at launch, never a signed-in screen: the native launch screen's picture (ADR 0031)
/// carried on, the kit mark at [kLaunchMark] on the phone's own page colour, so the hand-over doesn't flash. A spinner
/// joins it only if the check takes a while; nothing here waits on purpose.
class _Checking extends StatefulWidget {
  const _Checking({super.key});

  @override
  State<_Checking> createState() => _CheckingState();
}

class _CheckingState extends State<_Checking> {
  /// main() held back the first frame; the first _Checking lets it go once the logo is ready (at most 500 ms).
  static bool firstFrameHeld = false;
  static const _logo = AssetImage('assets/images/sarvix-logo.png');
  bool _slow = false, _started = false;
  Timer? _wait;

  // The spinner's 800 ms count from when the screen is actually on show, not from while the first frame was held.
  void _startWait() {
    if (!mounted) return;
    _wait = Timer(const Duration(milliseconds: 800), () => setState(() => _slow = true));
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (!firstFrameHeld) return _startWait();
    firstFrameHeld = false;
    Future.any([precacheImage(_logo, context), Future<void>.delayed(const Duration(milliseconds: 500))]).whenComplete(() {
      WidgetsBinding.instance.allowFirstFrame();
      _startWait();
    });
  }

  @override
  void dispose() {
    _wait?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // The native screen follows the phone's light or dark setting, not the app's own choice.
    final page = MediaQuery.platformBrightnessOf(context) == Brightness.dark ? pearlDark.bg : pearlLight.bg;
    return ColoredBox(
      color: page,
      child: Semantics(
        label: 'Checking your session',
        child: Center(
          child: Stack(
          alignment: Alignment.center,
          clipBehavior: Clip.none,
          children: [
            const Image(image: _logo, width: kLaunchMark, height: kLaunchMark, excludeFromSemantics: true),
            if (_slow)
              Transform.translate(
                offset: const Offset(0, kLaunchMark / 2 + 40),
                child: SizedBox.square(dimension: 24, child: CircularProgressIndicator(strokeWidth: 2.5, color: context.colors.accent)),
              ),
          ],
          ),
        ),
      ),
    );
  }
}
