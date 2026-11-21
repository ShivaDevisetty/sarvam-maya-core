import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/models/identity.dart';
import 'package:sarvam_maya_core/screens/ids_screen.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/live_load.dart';
import 'package:sarvam_maya_core/services/secure_screen.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/widgets/file_preview.dart';

// Phase D: My IDs is read only, masks each document number to its last four characters until shown on purpose (30 s
// at most), never caches or keeps anything, holds the Android screenshot block while open, and opens proofs from
// memory (photos) or on the web (everything else).

const _passport = 'Z1234567N9';
const _recordId = 'cmidrecord0000xyz';

// A 1×1 transparent PNG.
final _png = base64Decode(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=');

Map<String, Object?> _doc(
        {String? expiry,
        String kind = 'date',
        List<Object> proofs = const []}) =>
    {
      'id': _recordId,
      'identityType': 'Passport',
      'idNumber': _passport,
      'issueDate': '2018-03-01T00:00:00.000Z',
      'expiryDate': expiry,
      'expiryKind': kind,
      'status': 'Active',
      'reviewState': 'OK',
      'notes': null,
      'proofs': proofs,
    };

http.Response _json(Object body, [int status = 200]) =>
    http.Response(jsonEncode(body), status,
        headers: {'content-type': 'application/json'});

late List<Object> _records;
int? _identityStatus;

Future<http.Response> _site(http.Request req) async {
  if (req.url.path == '/api/auth/session') {
    return _json({
      'user': {'role': 'ADMIN'},
      'expires': 'x'
    });
  }
  if (req.url.path == '/api/identity') {
    return _identityStatus == null
        ? _json({'records': _records, 'customTypes': []})
        : _json({'error': 'Forbidden'}, _identityStatus!);
  }
  if (req.url.path == '/api/files/photo1') {
    return http.Response.bytes(_png, 200, headers: {
      'content-type': 'image/png',
      'content-length': '${_png.length}'
    });
  }
  return http.Response('', 404);
}

/// The site's /api/files/<id>: streamed, so a declared size can be larger than what's sent.
Future<http.StreamedResponse> _files(http.BaseRequest req) async {
  if (req.url.path == '/api/files/huge') {
    return http.StreamedResponse(Stream.value(Uint8List(10)), 200,
        contentLength: previewLimit + 1);
  }
  final res = await _site(req as http.Request);
  return http.StreamedResponse(Stream.value(res.bodyBytes), res.statusCode,
      contentLength: res.bodyBytes.length, headers: res.headers);
}

/// Real time for the network: the download's stream finishes on the real event loop, not the test's fake clock.
Future<void> _network(WidgetTester tester) async {
  await tester
      .runAsync(() => Future<void>.delayed(const Duration(milliseconds: 200)));
  await _settle(tester);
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

Future<void> _open(WidgetTester tester) async {
  tester.view.physicalSize = const Size(390, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  ApiClient.instance = ApiClient(
      signedInForTest: true,
      client: MockClient.streaming((req, _) => _files(req)));
  await tester.pumpWidget(_wrap(const IdsScreen()));
  await _settle(tester);
}

/// Every string any Text on screen holds.
Iterable<String> _texts(WidgetTester tester) => tester
    .widgetList<Text>(find.byType(Text))
    .map((t) => t.data ?? t.textSpan?.toPlainText() ?? '');

void main() {
  setUp(() {
    SecureScreen.debugReset();
    _records = [_doc(expiry: '2030-11-25T00:00:00.000Z')];
    _identityStatus = null;
    LiveCache.clear();
    IdsScreen.confirmReveal = (_) async => true;
  });
  tearDown(() {
    ApiClient.instance = ApiClient();
    LiveCache.clear();
  });

  test('numbers mask to their last four characters, short ones to dots only',
      () {
    expect(maskNumber(_passport), '•••• 67N9');
    expect(maskNumber('AB12'), '••••');
    expect(maskNumber('1234 5678 9012'), '•••• 9012');
    expect(longDay('2030-11-25'), '25 Nov 2030');
  });

  testWidgets('the number stays masked until shown, and hides itself again',
      (tester) async {
    await _open(tester);
    expect(find.text('Passport'), findsOneWidget);
    expect(find.text('•••• 67N9'), findsOneWidget);
    expect(_texts(tester).any((t) => t.contains(_passport)), isFalse);
    expect(_texts(tester).any((t) => t.contains(_recordId)), isFalse,
        reason: 'the record id is never a number');

    await tester.tap(find.byTooltip('Show number'));
    await tester.pump();
    expect(find.text(_passport), findsOneWidget);
    await tester.pump(const Duration(seconds: 31));
    expect(find.text(_passport), findsNothing);
    expect(find.text('•••• 67N9'), findsOneWidget);
  });

  testWidgets('a refused unlock keeps it masked', (tester) async {
    IdsScreen.confirmReveal = (_) async => false;
    await _open(tester);
    await tester.tap(find.byTooltip('Show number'));
    await tester.pump();
    expect(find.text(_passport), findsNothing);
  });

  testWidgets(
      'leaving clears it: nothing cached, masked again, the screenshot block lifted',
      (tester) async {
    await _open(tester);
    expect(SecureScreen.holds, 1);
    await tester.tap(find.byTooltip('Show number'));
    await tester.pump();
    await tester.pumpWidget(_wrap(const SizedBox()));
    expect(SecureScreen.holds, 0);
    expect(LiveCache.read<List<IdentityDoc>>('ids'), isNull);
    await tester.pumpWidget(_wrap(const IdsScreen()));
    await _settle(tester);
    expect(find.text(_passport), findsNothing);
    expect(find.text('•••• 67N9'), findsOneWidget);
    await tester.pumpWidget(_wrap(const SizedBox()));
  });

  testWidgets('expiry reads as a word, not only a colour', (tester) async {
    final soon = DateTime.now().add(const Duration(days: 10));
    _records = [
      {
        ..._doc(expiry: '2020-01-01T00:00:00.000Z'),
        'id': 'a',
        'identityType': 'Driving licence'
      },
      {
        ..._doc(expiry: '${dayOf(soon)}T00:00:00.000Z'),
        'id': 'b',
        'identityType': 'Visa'
      },
      {..._doc(kind: 'never'), 'id': 'c', 'identityType': 'Aadhaar'},
    ];
    await _open(tester);
    expect(find.text('Expired'), findsOneWidget);
    expect(find.textContaining('Expires in'), findsOneWidget);
    expect(find.text('Never expires'), findsOneWidget);
  });

  testWidgets('a member is refused by the site, and told so', (tester) async {
    _identityStatus = 403;
    await _open(tester);
    expect(find.text("This part of Sarvix Core isn't open to your account."),
        findsOneWidget);
    expect(ApiClient.instance.isSignedIn, isTrue);
  });

  testWidgets('no documents says so', (tester) async {
    _records = [];
    await _open(tester);
    expect(find.text('No IDs yet'), findsOneWidget);
  });

  testWidgets('a photo proof opens from memory; a PDF goes to the web',
      (tester) async {
    _records = [
      _doc(expiry: '2030-11-25T00:00:00.000Z', proofs: [
        {
          'id': 'photo1',
          'fileName': 'passport.png',
          'mimeType': 'image/png',
          'sizeBytes': 68,
          'hidden': false
        },
        {
          'id': 'pdf1',
          'fileName': 'passport.pdf',
          'mimeType': 'application/pdf',
          'sizeBytes': 9000,
          'hidden': false
        },
      ])
    ];
    await _open(tester);
    await tester.tap(find.text('Passport'));
    await _settle(tester);
    await tester.tap(find.text('passport.png'));
    await _settle(tester);
    await _network(tester);
    expect(find.byType(FilePreviewPage), findsOneWidget);
    expect(find.byType(Image), findsOneWidget);
    expect(SecureScreen.holds, 2, reason: 'the preview holds the block too');
    Navigator.of(tester.element(find.byType(FilePreviewPage))).pop();
    await _settle(tester);
    expect(SecureScreen.holds, 1);

    await tester.tap(find.text('passport.pdf'));
    await _settle(tester);
    expect(find.text('Open on the web'), findsOneWidget);
    await tester.tap(find.text('Close'));
    await _settle(tester);
  });

  testWidgets('a file past the limit is not downloaded into the phone',
      (tester) async {
    tester.view.physicalSize = const Size(390, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    ApiClient.instance = ApiClient(
        signedInForTest: true,
        client: MockClient.streaming((req, _) => _files(req)));
    await tester.pumpWidget(_wrap(const FilePreviewPage(
        id: 'huge',
        name: 'scan.png',
        mimeType: 'image/png',
        webPage: '/files')));
    await _settle(tester);
    await _network(tester);
    expect(
        find.textContaining('too large to open on the phone'), findsOneWidget);
    expect(find.text('Retry'), findsNothing);
    await tester.pumpWidget(_wrap(const SizedBox()));
  });

  test('the screenshot block is counted, never below zero', () async {
    TestWidgetsFlutterBinding.ensureInitialized();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
            const MethodChannel('sarvix/secure_screen'), (_) async => null);
    await SecureScreen.hold();
    await SecureScreen.hold();
    await SecureScreen.release();
    expect(SecureScreen.holds, 1);
    await SecureScreen.release();
    await SecureScreen.release();
    expect(SecureScreen.holds, 0);
  });
}

String dayOf(DateTime d) =>
    '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
