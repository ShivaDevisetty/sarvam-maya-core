import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/theme/solar_icons.dart';
import 'package:sarvam_maya_core/widgets/sarvix_icon.dart';
import 'package:sarvam_maya_core/models/task.dart';
import 'package:sarvam_maya_core/screens/todo_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/live_load.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';

// Phase C: signed in, To-Do is the admin's own list from /api/tasks and /api/tasks/lists. Every change goes to the
// site with only the fields the site takes; a refused change is undone with the site's reason; no sample task
// shows. Delete asks first.

/// The site's /api/tasks, in memory, recording every request body.
class _Site {
  final tasks = <Map<String, Object?>>[];
  final lists = ['Tasks', 'Work'];
  final bodies = <(String, Object?)>[]; // (method, decoded body or query)
  http.Response? next; // the next write's answer instead of the normal one
  var seq = 0;

  Map<String, Object?> task(String title,
          {String list = 'Tasks',
          bool done = false,
          bool important = false,
          String? due}) =>
      {
        'id': 't${++seq}',
        'title': title,
        'list': list,
        'notes': null,
        'dueDate': due == null ? null : '${due}T00:00:00.000Z',
        'reminderAt': null,
        'completed': done,
        'important': important,
      };

  http.Response _json(Object body, [int status = 200]) =>
      http.Response(jsonEncode(body), status,
          headers: {'content-type': 'application/json'});

  Future<http.Response> handle(http.Request req) async {
    if (req.url.path == '/api/auth/session') {
      return _json({
        'user': {'role': 'ADMIN'},
        'expires': 'x'
      });
    }
    if (req.url.path == '/api/tasks/lists') return _json({'lists': lists});
    if (req.url.path != '/api/tasks') return _json(<Object>[]);
    if (req.method == 'GET') return _json(tasks);
    final body =
        req.body.isEmpty ? req.url.queryParameters : jsonDecode(req.body);
    bodies.add((req.method, body));
    final answer = next;
    if (answer != null) {
      next = null;
      return answer;
    }
    switch (req.method) {
      case 'POST':
        final b = body as Map<String, dynamic>;
        final t = task(b['title'] as String,
            list: b['list'] as String? ?? 'Tasks',
            important: b['important'] == true,
            due: b['dueDate'] as String?);
        tasks.insert(0, t);
        return _json(t, 201);
      case 'PATCH':
        final b = body as Map<String, dynamic>;
        if (b['order'] != null) return _json({'ok': true});
        final t = tasks.firstWhere((x) => x['id'] == b['id']);
        for (final k in ['title', 'list', 'completed', 'important', 'notes']) {
          if (b.containsKey(k)) t[k] = b[k];
        }
        return _json(t);
      case 'DELETE':
        tasks.removeWhere((x) => x['id'] == (body as Map)['id']);
        return http.Response('', 204);
    }
    return _json({'error': 'no'}, 405);
  }
}

late _Site _site;

void _sent(
    (String, Object?) request, String method, Map<String, Object?> body) {
  expect(request.$1, method);
  expect(request.$2, equals(body));
}

Widget _wrap() => MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
      home: const Scaffold(body: TodoScreen()),
    );

Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 10; i++) {
    await tester.pump(const Duration(milliseconds: 120));
  }
}

Future<void> _open(WidgetTester tester) async {
  tester.view.physicalSize = const Size(390, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  ApiClient.instance = ApiClient(
      signedInForTest: true, client: MockClient((req) => _site.handle(req)));
  await tester.pumpWidget(_wrap());
  await _settle(tester);
}

void main() {
  setUpAll(() async {
    // The tests type in the sheet; no real keyboard plugin.
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.textInput, (_) async => null);
  });
  setUp(() {
    _site = _Site();
    LiveCache.clear();
  });
  tearDown(() {
    ApiClient.instance = ApiClient();
    LiveCache.clear();
  });

  test(
      'a task reads the due day from the site\'s string, never shifted by the zone',
      () {
    final t = LiveTask.fromJson(
        {'id': 'a', 'title': 'x', 'dueDate': '2026-11-25T00:00:00.000Z'});
    expect(t.dueDay, '2026-11-25');
    expect(t.daysUntil(DateTime(2026, 11, 24, 23, 59)), 1);
    expect(t.daysUntil(DateTime(2026, 11, 27)), -2);
    expect(dayKey(DateTime(2026, 1, 5)), '2026-01-05');
  });

  testWidgets(
      'the list comes from the site, with its lists, and no sample task',
      (tester) async {
    _site.tasks.addAll([
      _site.task('Pay rent', list: 'Work', important: true),
      _site.task('Call the bank')
    ]);
    await _open(tester);
    expect(find.text('Pay rent'), findsOneWidget);
    expect(find.text('Call the bank'), findsOneWidget);
    expect(find.text('Book flights'), findsNothing); // a sample task
    expect(find.text('All lists'), findsOneWidget);

    await tester.tap(find.text('Work').first);
    await _settle(tester);
    expect(find.text('Call the bank'), findsNothing);
  });

  testWidgets('an empty list says so', (tester) async {
    await _open(tester);
    expect(find.text('Nothing to do'), findsOneWidget);
  });

  testWidgets('completing and starring send only that field', (tester) async {
    _site.tasks.add(_site.task('Pay rent'));
    await _open(tester);
    await tester.tap(find.bySemanticsLabel('Mark complete'));
    await _settle(tester);
    _sent(_site.bodies.last, 'PATCH', {'completed': true, 'id': 't1'});
    await tester.tap(find.byTooltip('Mark important'));
    await _settle(tester);
    _sent(_site.bodies.last, 'PATCH', {'important': true, 'id': 't1'});
    expect(find.byTooltip('Not important'), findsOneWidget);
  });

  testWidgets('a refused change is undone with the reason', (tester) async {
    _site.tasks.add(_site.task('Pay rent'));
    await _open(tester);
    _site.next = http.Response('{"error":"Nope"}', 500);
    await tester.tap(find.byTooltip('Mark important'));
    await _settle(tester);
    expect(find.byTooltip('Mark important'), findsOneWidget, reason: 'undone');
    expect(find.text("Couldn't save that."), findsOneWidget);
  });

  testWidgets('a task gone on another device reloads the list', (tester) async {
    _site.tasks.add(_site.task('Pay rent'));
    await _open(tester);
    _site.tasks.clear(); // deleted elsewhere
    _site.next = http.Response('{"error":"Task not found"}', 404);
    await tester.tap(find.byTooltip('Mark important'));
    await _settle(tester);
    expect(find.text('That task was changed or deleted on another device.'),
        findsOneWidget);
    expect(find.text('Pay rent'), findsNothing);
    expect(find.text('Nothing to do'), findsOneWidget);
  });

  testWidgets('offline, a change is undone and says so', (tester) async {
    _site.tasks.add(_site.task('Pay rent'));
    await _open(tester);
    ApiClient.instance = ApiClient(
        signedInForTest: true,
        client: MockClient((_) async => throw http.ClientException('offline')));
    // The screen holds the client it opened with; a fresh screen uses the offline one.
    await tester.pumpWidget(const SizedBox());
    await tester.pumpWidget(_wrap());
    await _settle(tester);
    await tester.tap(find.byTooltip('Mark important'));
    await _settle(tester);
    expect(find.text("Couldn't save that. You're offline."), findsOneWidget);
  });

  testWidgets('adding a task sends its fields and shows the site\'s copy',
      (tester) async {
    await _open(tester);
    await tester.tap(find.byTooltip('New task'));
    await _settle(tester);
    await tester.tap(
        find.text('Add task')); // empty: says what is missing, sends nothing
    await tester.pump();
    expect(find.text('A task needs a title.'), findsOneWidget);
    await tester.enterText(find.byType(TextField).first, 'Renew passport');
    await tester.tap(find.widgetWithText(SwitchListTile, 'Important'));
    await tester.pump();
    await tester.tap(find.text('Add task'));
    await _settle(tester);
    _sent(_site.bodies.single, 'POST',
        {'title': 'Renew passport', 'list': 'Tasks', 'important': true});
    expect(find.text('Renew passport'), findsOneWidget);
  });

  testWidgets('a validation error shows the site\'s own words', (tester) async {
    await _open(tester);
    _site.next = http.Response('{"error":"That date is not valid"}', 400);
    await tester.tap(find.byTooltip('New task'));
    await _settle(tester);
    await tester.enterText(find.byType(TextField).first, 'Renew passport');
    await tester.tap(find.text('Add task'));
    await _settle(tester);
    expect(find.text('That date is not valid'), findsOneWidget);
    expect(find.text('Renew passport'), findsNothing);
  });

  testWidgets('editing sends only what changed', (tester) async {
    _site.tasks.add(_site.task('Pay rent'));
    await _open(tester);
    await tester.tap(find.text('Pay rent'));
    await _settle(tester);
    expect(find.text('Edit task'), findsOneWidget);
    await tester.enterText(find.byType(TextField).first, 'Pay the rent');
    await tester.tap(find.text('Work').last);
    await tester.pump();
    await tester.tap(find.text('Save'));
    await _settle(tester);
    _sent(_site.bodies.last, 'PATCH',
        {'title': 'Pay the rent', 'list': 'Work', 'id': 't1'});
    expect(find.text('Pay the rent'), findsOneWidget);
  });

  testWidgets('delete asks first; Keep it sends nothing', (tester) async {
    _site.tasks.add(_site.task('Pay rent'));
    await _open(tester);
    await tester.tap(find.text('Pay rent'));
    await _settle(tester);
    await tester.tap(find.text('Delete task'));
    await _settle(tester);
    expect(find.text('Delete this task?'), findsOneWidget);
    await tester.tap(find.text('Keep it'));
    await _settle(tester);
    expect(_site.bodies, isEmpty);
    expect(find.text('Pay rent'), findsOneWidget);

    await tester.tap(find.text('Pay rent'));
    await _settle(tester);
    await tester.tap(find.text('Delete task'));
    await _settle(tester);
    await tester.tap(find.text('Delete'));
    await _settle(tester);
    _sent(_site.bodies.single, 'DELETE', {'id': 't1'});
    expect(find.text('Pay rent'), findsNothing);
  });

  testWidgets(
      'reordering sends every id in the new order, only with every list shown',
      (tester) async {
    _site.tasks.addAll([
      _site.task('First'),
      _site.task('Second'),
      _site.task('Third', list: 'Work')
    ]);
    await _open(tester);
    final handles = find.byWidgetPredicate((w) => w is SarvixIcon && w.icon == SIcon.dragHandle);
    expect(handles, findsNWidgets(3));
    final drag = await tester.startGesture(tester.getCenter(handles.first));
    await tester.pump(const Duration(milliseconds: 100));
    await drag.moveBy(const Offset(0, 140));
    await tester.pump(const Duration(milliseconds: 100));
    await drag.up();
    await _settle(tester);
    final (method, body) = _site.bodies.last;
    expect(method, 'PATCH');
    expect((body as Map)['order'], hasLength(3));
    expect((body['order'] as List).first, isNot('t1'));

    await tester.tap(find.text('Work').first);
    await _settle(tester);
    expect(find.byWidgetPredicate((w) => w is SarvixIcon && w.icon == SIcon.dragHandle), findsNothing);
  });

  testWidgets('a failed first load says why, with Retry', (tester) async {
    tester.view.physicalSize = const Size(390, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    ApiClient.instance = ApiClient(
        signedInForTest: true,
        client: MockClient((_) => Completer<http.Response>().future));
    await tester.pumpWidget(_wrap());
    await tester.pump(liveTimeout + const Duration(seconds: 1));
    await _settle(tester);
    expect(find.text("Couldn't load your tasks"), findsOneWidget);
    expect(find.text('The site took too long to answer.'), findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);
    expect(find.text('Book flights'), findsNothing);
  });
}
