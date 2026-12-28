import 'package:flutter/material.dart';

class DriverStatusMeta {
  final String code;
  final String labelAr;
  final Color color;

  const DriverStatusMeta({
    required this.code,
    required this.labelAr,
    required this.color,
  });
}

/// Exact 8-step driver workflow matching the PRD and backend API.
const List<String> kDriverWorkflowStatuses = [
  'ASSIGNED',
  'ACCEPTED',
  'ON_THE_WAY_TO_PICKUP',
  'PICKED_UP',
  'ON_THE_WAY_TO_CUSTOMER',
  'DELIVERED',
  'FAILED',
  'RETURNED',
];

const Map<String, DriverStatusMeta> kOrderStatusMeta = {
  'NEW': DriverStatusMeta(code: 'NEW', labelAr: 'جديد', color: Color(0xFF0284C7)),
  'PENDING': DriverStatusMeta(code: 'PENDING', labelAr: 'قيد الانتظار', color: Color(0xFFD97706)),
  'ASSIGNED': DriverStatusMeta(code: 'ASSIGNED', labelAr: 'معيّن لك', color: Color(0xFF4F46E5)),
  'ACCEPTED': DriverStatusMeta(code: 'ACCEPTED', labelAr: 'تم القبول', color: Color(0xFF135AE8)),
  'ON_THE_WAY_TO_PICKUP': DriverStatusMeta(
    code: 'ON_THE_WAY_TO_PICKUP',
    labelAr: 'في الطريق للاستلام',
    color: Color(0xFF7C3AED),
  ),
  'PICKED_UP': DriverStatusMeta(code: 'PICKED_UP', labelAr: 'تم الاستلام', color: Color(0xFF0891B2)),
  'ON_THE_WAY_TO_CUSTOMER': DriverStatusMeta(
    code: 'ON_THE_WAY_TO_CUSTOMER',
    labelAr: 'في الطريق للعميل',
    color: Color(0xFF2563EB),
  ),
  'ON_THE_WAY': DriverStatusMeta(code: 'ON_THE_WAY', labelAr: 'في الطريق', color: Color(0xFF2563EB)),
  'DELIVERED': DriverStatusMeta(code: 'DELIVERED', labelAr: 'تم التسليم', color: Color(0xFF059669)),
  'FAILED': DriverStatusMeta(code: 'FAILED', labelAr: 'فشل التوصيل', color: Color(0xFFDC2626)),
  'CANCELLED': DriverStatusMeta(code: 'CANCELLED', labelAr: 'ملغى', color: Color(0xFF64748B)),
  'RETURNED': DriverStatusMeta(code: 'RETURNED', labelAr: 'مرتجع للمتجر', color: Color(0xFFEA580C)),
};

DriverStatusMeta statusMetaFor(String code) {
  return kOrderStatusMeta[code] ??
      DriverStatusMeta(code: code, labelAr: code, color: const Color(0xFF64748B));
}

String paymentMethodLabel(String method) {
  switch (method) {
    case 'CASH_ON_DELIVERY':
      return 'الدفع عند الاستلام';
    case 'PREPAID':
      return 'مدفوع مسبقاً';
    case 'BANK_TRANSFER':
      return 'تحويل بنكي';
    default:
      return 'أخرى';
  }
}
