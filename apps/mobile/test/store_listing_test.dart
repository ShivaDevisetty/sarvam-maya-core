import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

// The store listings (fastlane/metadata, files only: publishing is deferred) stay inside each store's limits, carry
// the app's tagline, and make no claim the app doesn't keep.
void main() {
  String read(String path) => File('fastlane/metadata/$path').readAsStringSync().trimRight();
  final tagline = RegExp(r'export const TAGLINE = "([^"]+)";').firstMatch(File('../web/src/components/brand/SarvixLockup.tsx').readAsStringSync())![1]!;

  test('every file fits its store', () {
    for (final (path, max) in [
      ('android/en-US/title.txt', 30),
      ('android/en-US/short_description.txt', 80),
      ('android/en-US/full_description.txt', 4000),
      ('ios/en-US/name.txt', 30),
      ('ios/en-US/subtitle.txt', 30),
      ('ios/en-US/promotional_text.txt', 170),
      ('ios/en-US/description.txt', 4000),
      ('ios/en-US/keywords.txt', 100),
    ]) {
      final text = read(path);
      expect(text, isNotEmpty, reason: path);
      expect(text.runes.length, lessThanOrEqualTo(max), reason: path);
    }
  });

  test("the listings lead with the app's tagline and claim nothing it doesn't do", () {
    expect(tagline, 'Everything That Matters. One Place.');
    for (final path in ['android/en-US/short_description.txt', 'android/en-US/full_description.txt', 'ios/en-US/description.txt', 'ios/en-US/promotional_text.txt']) {
      final text = read(path);
      expect(text, startsWith(tagline), reason: path);
      for (final claim in ['zero-knowledge', 'zero knowledge', 'end-to-end', 'military', 'bank-grade', 'encrypted']) {
        expect(text.toLowerCase().contains(claim), isFalse, reason: '$path must not claim "$claim"');
      }
    }
    expect(read('android/en-US/full_description.txt'), read('ios/en-US/description.txt'));
  });
}
