export type RoleCode = 'SUPER_ADMIN' | 'OPERATIONS_MANAGER' | 'ORDER_ENTRY' | 'ACCOUNTANT';

export type OrderStatus =
  | 'NEW'
  | 'PENDING'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'ON_THE_WAY_TO_PICKUP'
  | 'PICKED_UP'
  | 'ON_THE_WAY_TO_CUSTOMER'
  | 'ON_THE_WAY'
  | 'DELIVERED'
  | 'FAILED'
  | 'CANCELLED'
  | 'RETURNED';

export type DriverEmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'INACTIVE';
export type PaymentMethod = 'CASH_ON_DELIVERY' | 'PREPAID' | 'BANK_TRANSFER' | 'OTHER';
export type PaymentStatus = 'PENDING' | 'COLLECTED' | 'SETTLED' | 'WAIVED';

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  'ASSIGNED',
  'ACCEPTED',
  'ON_THE_WAY_TO_PICKUP',
  'PICKED_UP',
  'ON_THE_WAY_TO_CUSTOMER',
  'ON_THE_WAY',
];

export const DRIVER_ALLOWED_STATUSES: OrderStatus[] = [
  'ASSIGNED',
  'ACCEPTED',
  'ON_THE_WAY_TO_PICKUP',
  'PICKED_UP',
  'ON_THE_WAY_TO_CUSTOMER',
  'DELIVERED',
  'FAILED',
  'RETURNED',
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

export const ALL_ROLE_CODES: RoleCode[] = [
  'SUPER_ADMIN',
  'OPERATIONS_MANAGER',
  'ORDER_ENTRY',
  'ACCOUNTANT',
];

export const ALL_DRIVER_EMPLOYMENT_STATUSES: DriverEmploymentStatus[] = [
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

export interface WorkerBindings extends Env {
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  roleCode: RoleCode;
  roleNameAr: string;
  roleNameEn: string;
  sessionId?: string;
}

export interface AuthenticatedDriver {
  id: string;
  fullName: string;
  phone: string;
  employmentStatus: DriverEmploymentStatus;
}

export type AppVariables = {
  user: AuthUser;
  driver: AuthenticatedDriver;
};

export interface AppEnv {
  Bindings: WorkerBindings;
  Variables: AppVariables;
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function generateOrderCode(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `MVX-${y}${m}${d}-${hex}`;
}

export function requestMeta(req: Request): { ipAddress: string | null; userAgent: string | null } {
  const ip =
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    null;
  const ua = req.headers.get('user-agent');
  return {
    ipAddress: ip ? ip.slice(0, 64) : null,
    userAgent: ua ? ua.slice(0, 255) : null,
  };
}
