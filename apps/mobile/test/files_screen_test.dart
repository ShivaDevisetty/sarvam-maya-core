import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/models/file_item.dart';
import 'package:sarvam_maya_core/screens/files_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/live_load.dart';
import 'package:sarvam_maya_core/services/secure_screen.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/widgets/file_preview.dart';

// Phase E: Files is read only. The list comes from GET /api/files without hidden files; search and shelves filter
// it; photos and text open from memory with progress and Cancel; other kinds, or files past 25 MB, go to the web;
// a Drive that isn't connected, a missing file and a member's refusal each say so.

Map<String, Object?> _file(String id, String name, String mime, String shelf,
        {int size = 1200, String? folder, bool hidden = false}) =>
    {
      'id': id,
      'fileName': name,
      'mimeType': mime,
      'category': shelf,
      'sizeBytes': size,
      'folder': folder,
      'hidden': hidden,
      'createdAt': '2026-11-20T10:00:00.000Z',
      'providerPath': 'drive-secret-id', // in the row, never shown
      'deletedAt': null,
    };

late List<Object> _files;
int _filesStatus = 200;
bool _driveConnected = true;
Completer<void>? _slow; // holds the file download open until completed

final _text = utf8.encode('Line one\nLine two');

http.Response _json(Object body, [int status = 200]) =>
    http.Response(jsonEncode(body), status,
        headers: {'content-type': 'application/json'});

Future<http.StreamedResponse> _site(http.BaseRequest req) async {
  http.StreamedResponse from(http.Response r) =>
      http.StreamedResponse(Stream.value(r.bodyBytes), r.statusCode,
          contentLength: r.bodyBytes.length, headers: r.headers);
  switch (req.url.path) {
    case '/api/auth/session':
      return from(_json({
        'user': {'role': 'ADMIN'},
        'expires': 'x'
      }));
    case '/api/storage/status':
      return from(
          _json({'connected': _driveConnected, 'provider': 'GOOGLE_DRIVE'}));
    case '/api/files':
      return from(_filesStatus == 200
          ? _json(_files)
          : _json({'error': 'Unauthorized'}, _filesStatus));
    case '/api/files/notes1':
      final slow = _slow;
      if (slow == null) return from(http.Response.bytes(_text, 200));
      // Half the file, then the rest only when the test says.
      final c = StreamController<List<int>>();
      c.add(_text.sublist(0, 5));
      slow.future.then((_) {
        c.add(_text.sublist(5));
        c.close();
      });
      return http.StreamedResponse(c.stream, 200, contentLength: _text.length);
    case '/api/files/gone':
      return from(_json({'error': 'The file is missing from storage'}, 404));
    case '/api/files/nodrive':
      return from(_json(
          {'code': 'STORAGE_NOT_CONFIGURED', 'message': 'x', 'error': 'x'},
          400));
  }
  return from(http.Response('', 404));
}

Widget _wrap(Widget child) => MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
      home: Scaffold(body: child),
    );

Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 8; i++) {
    await tester.pump(const Duration(milliseconds: 120));
  }
}

/// Real time for the network: a download's stream finishes on the real event loop, not the test's fake clock.
Future<void> _network(WidgetTester tester) async {
  await tester
      .runAsync(() => Future<void>.delayed(const Duration(milliseconds: 200)));
  await _settle(tester);
}

Future<void> _open(WidgetTester tester) async {
  tester.view.physicalSize = const Size(390, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  ApiClient.instance = ApiClient(
      signedInForTest: true,
      client: MockClient.streaming((req, _) => _site(req)));
  await tester.pumpWidget(_wrap(const FilesScreen()));
  await _settle(tester);
}

void main() {
  setUpAll(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.textInput, (_) async => null);
  });
  setUp(() {
    _files = [
      _file('photo1', 'Beach.jpg', 'image/jpeg', 'PHOTO', folder: 'Trips'),
      _file('notes1', 'notes.txt', 'text/plain', 'DOCUMENT', size: 17),
      _file('pdf1', 'Lease.pdf', 'application/pdf', 'DOCUMENT', size: 90000),
      _file('vid1', 'Diwali.mp4', 'video/mp4', 'VIDEO', size: 80 << 20),
      _file('hid1', 'Secret.png', 'image/png', 'PHOTO', hidden: true),
    ];
    _filesStatus = 200;
    _driveConnected = true;
    _slow = null;
    LiveCache.clear();
    SecureScreen.debugReset();
  });
  tearDown(() {
    ApiClient.instance = ApiClient();
    LiveCache.clear();
  });

  test(
      'only what the phone shows is read; hidden and trashed files are left out',
      () {
    expect(
        FileItem.fromJson(_file('a', 'a', 'image/png', 'PHOTO', hidden: true)),
        isNull);
    expect(
        FileItem.fromJson({
          ..._file('a', 'a', 'image/png', 'PHOTO'),
          'deletedAt': '2026-11-01'
        }),
        isNull);
    expect(fileSize(17), '17 B');
    expect(fileSize(90000), '88 KB');
    expect(fileSize(80 << 20), '80.0 MB');
    expect(canPreview('image/jpeg', 1000), isTrue);
    expect(canPreview('application/pdf', 1000), isFalse);
    expect(canPreview('image/png', previewLimit + 1), isFalse);
  });

  testWidgets(
      'the list shows each file with its size, folder and date, never storage details',
      (tester) async {
    await _open(tester);
    expect(find.text('Beach.jpg'), findsOneWidget);
    expect(find.text('Secret.png'), findsNothing, reason: 'hidden');
    expect(find.textContaining('Trips'), findsOneWidget);
    expect(find.textContaining('20 Nov 2026'), findsWidgets);
    expect(find.textContaining('drive-secret-id'), findsNothing);
    expect(find.text('4 files · read only on the phone'), findsOneWidget);
  });

  testWidgets('search and shelves filter the list', (tester) async {
    await _open(tester);
    await tester.enterText(find.byType(TextField), 'lea');
    await tester.pump();
    expect(find.text('Lease.pdf'), findsOneWidget);
    expect(find.text('Beach.jpg'), findsNothing);
    await tester.tap(find.byTooltip('Clear search'));
    await tester.pump();
    await tester.tap(find.text('Videos'));
    await tester.pump();
    expect(find.text('Diwali.mp4'), findsOneWidget);
    expect(find.text('notes.txt'), findsNothing);
    await tester.enterText(find.byType(TextField), 'zzz');
    await tester.pump();
    expect(find.text('No file matches "zzz".'), findsOneWidget);
  });

  testWidgets(
      'a text file downloads with progress, can be cancelled, and opens from memory',
      (tester) async {
    _slow = Completer<void>();
    await _open(tester);
    await tester.tap(find.text('notes.txt'));
    await _network(tester);
    expect(find.byType(FilePreviewPage), findsOneWidget);
    expect(find.text('5 B of 17 B'), findsOneWidget);
    expect(SecureScreen.holds, 1);
    await tester.tap(find.text('Cancel'));
    await _settle(tester);
    expect(find.byType(FilePreviewPage), findsNothing);
    expect(SecureScreen.holds, 0);

    _slow = null;
    await tester.tap(find.text('notes.txt'));
    await _settle(tester);
    await _network(tester);
    expect(find.textContaining('Line two'), findsOneWidget);
  });

  testWidgets('a PDF, or a video past the limit, goes to the web',
      (tester) async {
    await _open(tester);
    await tester.tap(find.text('Lease.pdf'));
    await _settle(tester);
    expect(find.text('Open on the web'), findsOneWidget);
    expect(find.textContaining("can't show this kind of file"), findsOneWidget);
    await tester.tap(find.text('Close'));
    await _settle(tester);
    await tester.tap(find.text('Diwali.mp4'));
    await _settle(tester);
    expect(
        find.textContaining('too large to open on the phone'), findsOneWidget);
    await tester.tap(find.text('Close'));
    await _settle(tester);
  });

  testWidgets('a missing file and a Drive that isn\'t connected say so',
      (tester) async {
    tester.view.physicalSize = const Size(390, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    ApiClient.instance = ApiClient(
        signedInForTest: true,
        client: MockClient.streaming((req, _) => _site(req)));
    await tester.pumpWidget(_wrap(const FilePreviewPage(
        id: 'gone', name: 'a.png', mimeType: 'image/png', webPage: '/files')));
    await _network(tester);
    expect(find.textContaining('no longer in Files'), findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);
    await tester.pumpWidget(
        _wrap(const SizedBox())); // a new page, not the same one updated
    await tester.pumpWidget(_wrap(const FilePreviewPage(
        id: 'nodrive',
        name: 'b.png',
        mimeType: 'image/png',
        webPage: '/files')));
    await _network(tester);
    expect(
        find.textContaining('Google Drive isn\'t connected'), findsOneWidget);
    await tester.pumpWidget(_wrap(const SizedBox()));
  });

  testWidgets('the list says when Drive isn\'t connected', (tester) async {
    _driveConnected = false;
    await _open(tester);
    expect(find.text('Google Drive isn\'t connected'), findsOneWidget);
  });

  testWidgets('a member refused by the site is told so, not signed out',
      (tester) async {
    _filesStatus = 401;
    await _open(tester);
    expect(find.text("This part of Sarvix Core isn't open to your account."),
        findsOneWidget);
    expect(ApiClient.instance.isSignedIn, isTrue);
  });

  testWidgets('a long list shows the first 200 and says how to find the rest',
      (tester) async {
    _files = [
      for (var i = 0; i < 250; i++)
        _file('f$i', 'Scan $i.jpg', 'image/jpeg', 'PHOTO')
    ];
    await _open(tester);
    expect(find.byType(ListTile), findsNWidgets(200));
    final note = find
        .text('Showing 200 of 250. Search or pick a shelf to find the rest.');
    await tester.scrollUntilVisible(note, 2000,
        scrollable: find.byType(Scrollable).first);
    expect(note, findsOneWidget);
  });

  testWidgets('no files says so', (tester) async {
    _files = [];
    await _open(tester);
    expect(find.text('No files yet'), findsOneWidget);
  });

  test('a download past the limit stops without keeping the bytes', () async {
    final api = ApiClient(
      signedInForTest: true,
      client: MockClient.streaming((req, _) async => http.StreamedResponse(
          Stream.fromIterable([Uint8List(600), Uint8List(600)]),
          200)), // no length: counted as it comes
    );
    await expectLater(
        api.fetchFile('x', maxBytes: 1000), throwsA(isA<FileTooLarge>()));
  });

  test('a cancelled download stops', () async {
    final stop = Completer<void>();
    final body = StreamController<List<int>>();
    final api = ApiClient(
      signedInForTest: true,
      client: MockClient.streaming((req, _) async =>
          http.StreamedResponse(body.stream, 200, contentLength: 100)),
    );
    final got = api.fetchFile('x', cancel: stop.future);
    body.add(Uint8List(10));
    stop.complete();
    await expectLater(got, throwsA(isA<DownloadCancelled>()));
    await body.close();
  });
}
