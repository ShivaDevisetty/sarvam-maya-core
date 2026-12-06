import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sarvam_maya_core/services/api_client.dart';
import 'package:sarvam_maya_core/services/session.dart';
import 'package:sarvam_maya_core/theme/app_theme.dart';
import 'package:sarvam_maya_core/theme/palettes.dart';
import 'package:sarvam_maya_core/theme/solar_icons.dart';
import 'package:sarvam_maya_core/theme/tokens.dart';
import 'package:sarvam_maya_core/widgets/sarvix_icon.dart';
import 'package:shared_preferences/shared_preferences.dart';

// Solar icons (ADR 0030): the generated assets, the widget's colours and mirroring, and the icon style and colour
// preferences, synced to the account when signed in and kept on the phone in Look around.
void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
    IconPrefs.style.value = defaultSolarStyle;
    IconPrefs.color.value = defaultIconColor;
  });
  tearDown(() => ApiClient.instance = ApiClient());

  test('every style asset has every icon the registry names', () {
    final ids = RegExp(r"static const \w+ = '([a-z0-9-]+)';").allMatches(File('lib/theme/solar_icons.dart').readAsStringSync()).map((m) => m[1]!).toSet();
    expect(ids, isNotEmpty);
    expect(solarStyles, ['broken', 'line-duotone', 'linear', 'outline', 'bold', 'bold-duotone']);
    for (final style in solarStyles) {
      final icons = (jsonDecode(File('assets/icons/solar/$style.json').readAsStringSync()) as Map).cast<String, String>();
      expect(icons.keys.toSet(), ids, reason: style);
      for (final MapEntry(key: id, value: body) in icons.entries) {
        expect(body, contains('currentColor'), reason: '$style $id draws in the text colour');
        expect(body.contains('http'), isFalse, reason: '$style $id never links out');
      }
    }
    for (final id in moduleHues.keys) {
      expect(ids, contains(id));
    }
  });

  test('unknown or missing preferences fall back to Bold duotone and Colorful', () {
    expect(IconPrefs.toStyle('bold'), 'bold');
    expect(IconPrefs.toStyle('neon'), 'bold-duotone');
    expect(IconPrefs.toStyle(null), 'bold-duotone');
    expect(IconPrefs.toColor('adaptive'), 'adaptive');
    expect(IconPrefs.toColor(42), 'colorful');
  });

  test('every module hue reads at 3:1 on cards and on the page, light and dark', () {
    for (final brightness in Brightness.values) {
      final c = AppColors.from(defaultAccent, ColourStyle.standard, brightness);
      for (final id in moduleHues.keys) {
        final hue = SarvixIcon.moduleHue(id, c);
        expect(contrastRatio(hue, c.surface), greaterThanOrEqualTo(3), reason: '$id on cards, ${brightness.name}');
        expect(contrastRatio(hue, c.bg), greaterThanOrEqualTo(3), reason: '$id on the page, ${brightness.name}');
      }
    }
  });

  Future<void> pumpIcon(WidgetTester tester, Widget icon, {TextDirection dir = TextDirection.ltr}) async {
    await tester.runAsync(() => SolarIcons.load(IconPrefs.style.value));
    await tester.pumpWidget(MaterialApp(
      theme: buildTheme(defaultAccent, ColourStyle.standard, Brightness.light),
      home: Directionality(textDirection: dir, child: Scaffold(body: Center(child: IconTheme(data: const IconThemeData(color: Color(0xFF123456)), child: icon)))),
    ));
    await tester.pump();
  }

  SvgPicture picture(WidgetTester tester) => tester.widget<SvgPicture>(find.byType(SvgPicture));
  Color? tint(WidgetTester tester) => (picture(tester).bytesLoader as SvgLoader).theme?.currentColor;

  testWidgets('a place takes its module hue in Colorful, the accent in Theme adaptive and the text colour in Monochrome', (tester) async {
    final c = AppColors.from(defaultAccent, ColourStyle.standard, Brightness.light);
    await pumpIcon(tester, const SarvixIcon(SIcon.notes, module: true));
    expect(tint(tester), SarvixIcon.moduleHue(SIcon.notes, c));
    IconPrefs.color.value = 'adaptive';
    await tester.pump();
    expect(tint(tester), c.accent);
    IconPrefs.color.value = 'monochrome';
    await tester.pump();
    expect(tint(tester), const Color(0xFF123456));
  });

  testWidgets('an everyday icon keeps the surrounding colour, and a given colour (a warning) always wins', (tester) async {
    await pumpIcon(tester, const SarvixIcon(SIcon.search));
    expect(tint(tester), const Color(0xFF123456));
    await pumpIcon(tester, const SarvixIcon(SIcon.warning, color: AppColors.danger, module: true));
    expect(tint(tester), AppColors.danger);
  });

  testWidgets('a new style shows at once, and direction arrows turn around in right-to-left text', (tester) async {
    await pumpIcon(tester, const SarvixIcon(SIcon.arrowLeft));
    final before = picture(tester).bytesLoader;
    expect(find.descendant(of: find.byType(SarvixIcon), matching: find.byType(Transform)), findsNothing);
    await tester.runAsync(() => SolarIcons.load('linear'));
    IconPrefs.style.value = 'linear';
    await tester.pump();
    expect(picture(tester).bytesLoader, isNot(before));
    await pumpIcon(tester, const SarvixIcon(SIcon.arrowLeft), dir: TextDirection.rtl);
    expect(find.descendant(of: find.byType(SarvixIcon), matching: find.byType(Transform)), findsOneWidget);
  });

  testWidgets('an id the registry does not have draws "more", never an empty space', (tester) async {
    await tester.runAsync(() => SolarIcons.load(IconPrefs.style.value));
    expect(SolarIcons.body(IconPrefs.style.value, 'no-such-icon'), SolarIcons.body(IconPrefs.style.value, SIcon.more));
  });

  testWidgets('decorative unless labelled', (tester) async {
    final semantics = tester.ensureSemantics();
    await pumpIcon(tester, const SarvixIcon(SIcon.vault, semanticLabel: 'Vault'));
    expect(find.bySemanticsLabel('Vault'), findsOneWidget);
    semantics.dispose();
  });

  group('preferences', () {
    final calls = <(String, String, Object?)>[];
    ApiClient client({required String role, int status = 200}) {
      calls.clear();
      final api = ApiClient(
        signedInForTest: true,
        client: MockClient((req) async {
          calls.add((req.method, req.url.path, req.body.isEmpty ? null : jsonDecode(req.body)));
          if (status != 200) return http.Response('{"error":"no"}', status);
          final display = {'iconStyle': 'outline', 'iconColor': 'monochrome', 'direction': 'ltr'};
          return http.Response(jsonEncode(req.url.path == '/api/account' ? {'profile': {}, 'display': display} : display), 200);
        }),
      );
      api.account.value = Account(role: role);
      return ApiClient.instance = api;
    }

    test("signed in, the admin's change saves only what changed to its display settings", () async {
      final api = client(role: 'ADMIN');
      await api.saveIconPrefs(style: 'broken');
      expect([calls.single.$1, calls.single.$2], ['PATCH', '/api/preferences/display']);
      expect(calls.single.$3, {'iconStyle': 'broken'});
      expect(IconPrefs.style.value, 'broken');
    });

    test("a member's goes through its own account route", () async {
      final api = client(role: 'MEMBER');
      await api.saveIconPrefs(color: 'adaptive');
      expect([calls.single.$1, calls.single.$2], ['PATCH', '/api/account']);
      expect(calls.single.$3, {'display': {'iconColor': 'adaptive'}});
    });

    test("the account's choice arrives from the site, and stays on the phone for an offline start", () async {
      final api = client(role: 'MEMBER');
      await api.refreshIconPrefs();
      expect((IconPrefs.style.value, IconPrefs.color.value), ('outline', 'monochrome'));
      IconPrefs.style.value = defaultSolarStyle;
      await IconPrefs.loadLocal(signedIn: true);
      expect(IconPrefs.style.value, 'outline');
    });

    test("a refused save goes back to what's saved", () async {
      final api = client(role: 'ADMIN', status: 500);
      await expectLater(api.saveIconPrefs(style: 'bold'), throwsA(anything));
      expect(IconPrefs.style.value, defaultSolarStyle);
    });

    test("Look around keeps its own choice on this phone, apart from any account's, and signing out forgets the account's", () async {
      ApiClient.instance = ApiClient(client: MockClient((_) async => http.Response('[]', 200)));
      await ApiClient.instance.saveIconPrefs(style: 'line-duotone');
      IconPrefs.style.value = defaultSolarStyle;
      await IconPrefs.loadLocal(signedIn: false);
      expect(IconPrefs.style.value, 'line-duotone');
      await IconPrefs.loadLocal(signedIn: true);
      expect(IconPrefs.style.value, defaultSolarStyle, reason: "Look around's choice is never an account's");
      final api = client(role: 'ADMIN');
      await api.refreshIconPrefs();
      await IconPrefs.forgetAccount();
      expect((IconPrefs.style.value, IconPrefs.color.value), (defaultSolarStyle, defaultIconColor));
      await IconPrefs.loadLocal(signedIn: true);
      expect(IconPrefs.style.value, defaultSolarStyle);
    });
  });
}
