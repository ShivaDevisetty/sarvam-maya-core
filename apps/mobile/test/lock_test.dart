import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/main.dart';
import 'package:sarvam_maya_core/screens/ids_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/app_lock.dart';
import 'package:sarvam_maya_core/services/live_load.dart';
import 'package:sarvam_maya_core/services/session.dart';

// Phase F: with a kept session, the app is locked behind the phone's own unlock (a fake here) before anything
// signed-in shows, and again after 5 minutes in the background. Cancelling, a failed try or a lockout keep it
// locked; a phone with no screen lock never locks, so nobody is shut out; the password is always offered and
// forgets the kept session.

class _FakeUnlock implements LocalUnlock {
  bool canUnlock = true;
  final answers = <UnlockResult>[];
  final reasons = <String>[];

  @override
  Future<bool> available() async => canUnlock;

  @override
  Future<UnlockResult> unlock(String reason) async {
    reasons.add(reason);
    return answers.isEmpty ? UnlockResult.unlocked : answers.removeAt(0);
  }
}

class _MemoryStore implements SessionStore {
  String? raw = const StoredSession(
          cookies: {'__Secure-next-auth.session-token': 'kept'}, role: 'ADMIN')
      .encode();
  @override
  Future<StoredSession?> read() async => StoredSession.decode(raw);
  @override
  Future<void> write(StoredSession s) async => raw = s.encode();
  @override
  Future<void> clear() async => raw = null;
}

http.Response _json(Object body) => http.Response(jsonEncode(body), 200,
    headers: {'content-type': 'application/json'});

late _FakeUnlock _unlock;
late _MemoryStore _store;
var _now = DateTime(2026, 11, 21, 9);

Future<void> _launch(WidgetTester tester, {bool keptSession = true}) async {
  tester.view.physicalSize = const Size(1440, 1000);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  if (!keptSession) _store.raw = null;
  ApiClient.instance = ApiClient(
    store: _store,
    client: MockClient((req) async => switch (req.url.path) {
          '/api/auth/session' => _json({
              'user': {'role': 'ADMIN', 'email': 'admin@example.test'},
              'expires': 'x'
            }),
          '/api/auth/signout' => _json({}),
          _ => _json(<Object>[]),
        }),
  );
  await tester.pumpWidget(const SarvamApp());
  await tester.pump();
  await tester.pump(const Duration(seconds: 1));
}

Finder get _locked => find.text('Sarvix Core is locked');
Finder get _shell => find.text('Cashflow');

void main() {
  setUp(() {
    _unlock = _FakeUnlock();
    _store = _MemoryStore();
    LocalUnlock.instance = _unlock;
    _now = DateTime(2026, 11, 21, 9);
    AppLock.clock = () => _now;
    LiveCache.clear();
  });
  tearDown(() {
    ApiClient.instance = ApiClient();
    LocalUnlock.instance = const NoUnlock();
    AppLock.clock = DateTime.now;
  });

  testWidgets(
      'a kept session opens locked; nothing signed-in is built until it unlocks',
      (tester) async {
    _unlock.answers
        .add(UnlockResult.cancelled); // the prompt shown at once is closed
    await _launch(tester);
    expect(_locked, findsOneWidget);
    expect(_shell, findsNothing,
        reason: 'the shell is not built behind a lock never opened');
    expect(find.text('Unlock to carry on, or sign in with your password.'),
        findsOneWidget);

    await tester.tap(find.text('Unlock'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(_locked, findsNothing);
    expect(_shell, findsWidgets);
    expect(_unlock.reasons.last, 'Unlock Sarvix Core');
  });

  testWidgets('a failed try and a lockout stay locked and say why',
      (tester) async {
    _unlock.answers.addAll([UnlockResult.failed, UnlockResult.lockedOut]);
    await _launch(tester);
    expect(find.text('That wasn\'t recognised. Try again.'), findsOneWidget);
    await tester.tap(find.text('Unlock'));
    await tester.pump();
    expect(
        find.text(
            'Too many tries. Wait a moment, or sign in with your password.'),
        findsOneWidget);
    expect(_shell, findsNothing);
  });

  testWidgets('the password instead forgets the kept session', (tester) async {
    _unlock.answers.add(UnlockResult.cancelled);
    await _launch(tester);
    await tester.tap(find.text('Sign in with your password instead'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    await ApiClient.instance.storeIdle;
    expect(find.text('Sign in'), findsWidgets);
    expect(_store.raw, isNull);
  });

  testWidgets('a phone whose screen lock was removed is not a dead end',
      (tester) async {
    _unlock.answers.add(UnlockResult.unavailable);
    await _launch(tester);
    expect(find.textContaining('no screen lock any more'), findsOneWidget);
    expect(find.text('Unlock'), findsNothing);
    expect(find.text('Sign in with your password instead'), findsOneWidget);
  });

  testWidgets('a phone with no way to confirm the person never locks',
      (tester) async {
    _unlock.canUnlock = false;
    await _launch(tester);
    expect(_locked, findsNothing);
    expect(_shell, findsWidgets);
  });

  testWidgets('a fresh sign-in is not locked; Look around never locks',
      (tester) async {
    await _launch(tester, keptSession: false);
    expect(_locked, findsNothing);
    await tester.tap(find.text('Look around with sample data'));
    await tester.pump(const Duration(seconds: 1));
    final binding = tester.binding;
    for (final s in [
      AppLifecycleState.inactive,
      AppLifecycleState.hidden,
      AppLifecycleState.paused
    ]) {
      binding.handleAppLifecycleStateChanged(s);
    }
    _now = _now.add(const Duration(hours: 1));
    for (final s in [
      AppLifecycleState.hidden,
      AppLifecycleState.inactive,
      AppLifecycleState.resumed
    ]) {
      binding.handleAppLifecycleStateChanged(s);
    }
    await tester.pump();
    expect(_locked, findsNothing);
    await tester.pump(const Duration(seconds: 2));
  });

  testWidgets(
      'back after 5 minutes away locks before anything shows; sooner does not',
      (tester) async {
    await _launch(tester); // unlocks at once
    expect(_shell, findsWidgets);
    final binding = tester.binding;

    binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
    _now = _now.add(const Duration(minutes: 4, seconds: 59));
    binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pump();
    expect(_locked, findsNothing);

    _unlock.answers.add(UnlockResult.cancelled);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
    _now = _now.add(const Duration(minutes: 5));
    binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pump(); // the very next frame
    expect(_locked, findsOneWidget);
    expect(find.text('Cashflow', skipOffstage: true), findsNothing,
        reason: 'the shell is offstage, not painted');
    await tester.pump(const Duration(seconds: 1));
  });

  test('showing a document number asks the phone, and only when it can',
      () async {
    final unlock = _FakeUnlock()..answers.add(UnlockResult.failed);
    final lock = AppLock(unlock: unlock);
    expect(await lock.confirm('Show the document number'), isFalse);
    expect(unlock.reasons.single, 'Show the document number');
    expect(await lock.confirm('Show the document number'), isTrue);
    unlock.canUnlock = false;
    expect(await lock.confirm('x'), isTrue,
        reason: 'no screen lock: not a dead end');
  });

  testWidgets('the app wires the number reveal to the phone\'s unlock',
      (tester) async {
    await _launch(tester);
    _unlock.answers.add(UnlockResult.failed);
    final element = tester.element(find.byType(Scaffold).first);
    expect(await IdsScreen.confirmReveal(element), isFalse);
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 5));
  });

  test('nothing biometric is kept: the store holds only the session', () {
    final kept = StoredSession.decode(_MemoryStore().raw)!;
    expect(kept.cookies.keys, ['__Secure-next-auth.session-token']);
    expect(_MemoryStore().raw, isNot(contains('biometric')));
  });
}
