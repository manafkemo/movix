import { RoleCode } from './auth';

export type DriverEmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'INACTIVE';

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

export type PaymentMethod = 'CASH_ON_DELIVERY' | 'PREPAID' | 'BANK_TRANSFER' | 'OTHER';
export type PaymentStatus = 'PENDING' | 'COLLECTED' | 'SETTLED' | 'WAIVED';

export interface DriverItem {
  id: string;
  fullName: string;
  phone: string;
  isActive: boolean;
  employmentStatus: DriverEmploymentStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  workload: {
    totalOrders: number;
    activeOrders: number;
    deliveredOrders?: number;
  };
}

export interface OrderItem {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerNotes: string | null;
  storeName: string;
  storePhone: string | null;
  pickupAddress: string;
  deliveryAddress: string;
  deliveryInstructions: string | null;
  category: string;
  deliveryFee: number;
  driverCommission: number;
  companyCommission: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  assignedDriverId: string | null;
  createdByUserId: string;
  assignedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
  assignedDriver: {
    id: string;
    fullName: string;
    phone: string;
    isActive: boolean;
    employmentStatus: DriverEmploymentStatus;
  } | null;
  createdBy: {
    id: string;
    fullName: string;
    email: string;
    role: {
      code: RoleCode;
      nameAr: string;
    };
  };
}

export interface DashboardStats {
  orders: {
    total: number;
    new: number;
    pending: number;
    inProgress: number;
    delivered: number;
    failed: number;
    cancelled: number;
    returned: number;
    byStatus: Record<OrderStatus, number>;
  };
  drivers: {
    total: number;
    active: number;
    withActiveOrders: number;
  };
}
