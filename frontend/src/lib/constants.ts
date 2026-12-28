import { AuditAction, RoleCode } from '../types/auth';
import {
  DriverEmploymentStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../types/operations';

export const ROLE_LABELS: Record<RoleCode, { nameAr: string; badgeClass: string }> = {
  SUPER_ADMIN: {
    nameAr: 'المدير الأعلى',
    badgeClass: 'bg-movix-50 text-movix-800 border-movix-200',
  },
  OPERATIONS_MANAGER: {
    nameAr: 'مدير العمليات',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  ORDER_ENTRY: {
    nameAr: 'موظف إدخال الطلبات',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  ACCOUNTANT: {
    nameAr: 'المحاسب',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
  },
};

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  LOGIN_SUCCESS: 'تسجيل دخول ناجح',
  LOGIN_FAILED: 'محاولة دخول فاشلة',
  LOGOUT: 'تسجيل خروج',
  TOKEN_REFRESHED: 'تجديد جلسة',
  USER_CREATED: 'إنشاء مستخدم',
  USER_UPDATED: 'تحديث مستخدم',
  ROLE_CHANGED: 'تغيير دور وظيفي',
  USER_ACTIVATED: 'تفعيل حساب',
  USER_DEACTIVATED: 'تعطيل حساب',
  DRIVER_CREATED: 'إضافة سائق',
  DRIVER_UPDATED: 'تحديث سائق',
  DRIVER_ACTIVATED: 'تفعيل سائق',
  DRIVER_DEACTIVATED: 'تعطيل سائق',
  ORDER_CREATED: 'تسجيل طلب جديد',
  ORDER_UPDATED: 'تحديث طلب',
  ORDER_STATUS_CHANGED: 'تغيير حالة طلب',
  ORDER_ASSIGNED: 'تعيين سائق لطلب',
  ORDER_REASSIGNED: 'إعادة تعيين سائق',
  ORDER_UNASSIGNED: 'إلغاء تعيين سائق',
  SETTLEMENT_RECORDED: 'تسجيل تسوية نقدية',
  SETTINGS_UPDATED: 'تحديث إعدادات النظام',
  DRIVER_LOGIN_SUCCESS: 'دخول سائق للتطبيق',
  DRIVER_LOGIN_FAILED: 'فشل دخول سائق',
  DRIVER_PASSWORD_SET: 'تعيين كلمة مرور سائق',
  DRIVER_ORDER_STATUS_CHANGED: 'تحديث حالة طلب بواسطة سائق',
};

export const DRIVER_EMPLOYMENT_LABELS: Record<
  DriverEmploymentStatus,
  { nameAr: string; badgeClass: string }
> = {
  ACTIVE: { nameAr: 'نشط', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ON_LEAVE: { nameAr: 'في إجازة', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  SUSPENDED: { nameAr: 'موقوف مؤقتاً', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  INACTIVE: { nameAr: 'غير نشط', badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, { nameAr: string; badgeClass: string }> = {
  NEW: { nameAr: 'جديد', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  PENDING: { nameAr: 'قيد الانتظار', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  ASSIGNED: { nameAr: 'تم التعيين', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  ACCEPTED: { nameAr: 'تم القبول', badgeClass: 'bg-movix-50 text-movix-700 border-movix-200' },
  ON_THE_WAY_TO_PICKUP: {
    nameAr: 'في الطريق للاستلام',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  PICKED_UP: { nameAr: 'تم الاستلام', badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  ON_THE_WAY_TO_CUSTOMER: {
    nameAr: 'في الطريق للعميل',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  ON_THE_WAY: { nameAr: 'في الطريق', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  DELIVERED: { nameAr: 'تم التسليم', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  FAILED: { nameAr: 'فشل التوصيل', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  CANCELLED: { nameAr: 'ملغى', badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' },
  RETURNED: { nameAr: 'مرتجع للمتجر', badgeClass: 'bg-orange-50 text-orange-700 border-orange-200' },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH_ON_DELIVERY: 'الدفع عند الاستلام',
  PREPAID: 'مدفوع مسبقاً',
  BANK_TRANSFER: 'تحويل بنكي',
  OTHER: 'أخرى',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: 'بانتظار التحصيل',
  COLLECTED: 'تم التحصيل',
  SETTLED: 'تمت التسوية',
  WAIVED: 'معفى',
};

export const ALL_MANAGEMENT_ROLES: RoleCode[] = [
  'SUPER_ADMIN',
  'OPERATIONS_MANAGER',
  'ORDER_ENTRY',
  'ACCOUNTANT',
];

export const ALL_ORDER_STATUSES: OrderStatus[] = [
  'NEW',
  'PENDING',
  'ASSIGNED',
  'ACCEPTED',
  'ON_THE_WAY_TO_PICKUP',
  'PICKED_UP',
  'ON_THE_WAY_TO_CUSTOMER',
  'ON_THE_WAY',
  'DELIVERED',
  'FAILED',
  'CANCELLED',
  'RETURNED',
];

export const ALL_DRIVER_STATUSES: DriverEmploymentStatus[] = [
  'ACTIVE',
  'ON_LEAVE',
  'SUSPENDED',
  'INACTIVE',
];

export const ALL_PAYMENT_METHODS: PaymentMethod[] = [
  'CASH_ON_DELIVERY',
  'PREPAID',
  'BANK_TRANSFER',
  'OTHER',
];

export const ALL_PAYMENT_STATUSES: PaymentStatus[] = [
  'PENDING',
  'COLLECTED',
  'SETTLED',
  'WAIVED',
];
