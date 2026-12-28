import 'package:flutter_test/flutter_test.dart';
import 'package:movix_driver/core/app_updater_service.dart';

void main() {
  test('normalizeVersion strips v and mobile-v prefixes and build numbers', () {
    expect(normalizeVersion('v1.2.3'), '1.2.3');
    expect(normalizeVersion('mobile-v2.0.1'), '2.0.1');
    expect(normalizeVersion('mobile-0.5.0+4'), '0.5.0');
    expect(normalizeVersion('0.1.0'), '0.1.0');
  });

  test('isNewerVersion compares semantic versions accurately', () {
    expect(isNewerVersion('v1.0.1', '1.0.0'), true);
    expect(isNewerVersion('mobile-v1.2.0', '1.1.9'), true);
    expect(isNewerVersion('v1.0.0', '1.0.0'), false);
    expect(isNewerVersion('v0.9.9', '1.0.0'), false);
    expect(isNewerVersion('v2.0', '1.9.9'), true);
  });
}
