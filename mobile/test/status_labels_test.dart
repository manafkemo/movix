import 'package:flutter_test/flutter_test.dart';
import 'package:movix_driver/core/status_labels.dart';

void main() {
  test('driver workflow contains exact 8 statuses', () {
    expect(kDriverWorkflowStatuses.length, 8);
    expect(kDriverWorkflowStatuses, [
      'ASSIGNED',
      'ACCEPTED',
      'ON_THE_WAY_TO_PICKUP',
      'PICKED_UP',
      'ON_THE_WAY_TO_CUSTOMER',
      'DELIVERED',
      'FAILED',
      'RETURNED',
    ]);
  });

  test('every workflow status has a non-empty Arabic label', () {
    for (final code in kDriverWorkflowStatuses) {
      final meta = statusMetaFor(code);
      expect(meta.labelAr.isNotEmpty, true);
    }
  });
}
