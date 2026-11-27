import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:sarvam_maya_core/app_info.dart';

void main() {
  test('About shows the version pubspec.yaml builds', () {
    final pubspec = File('pubspec.yaml').readAsStringSync();
    final version = RegExp(r'^version:\s*(\S+)', multiLine: true).firstMatch(pubspec)?.group(1);
    expect(kAppVersion, version);
  });
}
