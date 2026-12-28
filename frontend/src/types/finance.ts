export interface SystemSettings {
  id: string;
  key: string;
  currency: string;
  defaultDeliveryFee: number;
  defaultDriverCommission: number;
  defaultCompanyCommission: number;
  updatedAt: string;
  updatedBy: {
    id: string;
    fullName: string;
    email: string;
  } | null;
}

export interface FinanceSummary {
  currency: string;
  deliveredOrders: number;
  totalRevenue: number;
  totalDriverCommission: number;
  totalCompanyCommission: number;
  totalCashCollected: number;
  totalSubmitted: number;
  settlementsCount: number;
  totalOutstandingBalance: number;
}

export interface DriverBalanceItem {
  driver: {
    id: string;
    fullName: string;
    phone: string;
    isActive: boolean;
    employmentStatus: string;
  };
  totalDeliveries: number;
  totalDeliveryFees: number;
  totalFeesCollected: number;
  totalDriverCommission: number;
  totalCompanyCommission: number;
  totalSubmitted: number;
  settlementCount: number;
  outstandingBalance: number;
}

export interface DriverBalancesResponse {
  currency: string;
  items: DriverBalanceItem[];
}

export interface SettlementItem {
  id: string;
  driverId: string;
  amountCollected: number;
  amountSubmitted: number;
  driverCommissionEarned: number;
  remainingBalance: number;
  notes: string | null;
  settlementDate: string;
  createdAt: string;
  driver: {
    id: string;
    fullName: string;
    phone: string;
  };
  recordedBy: {
    id: string;
    fullName: string;
    email: string;
  };
}

export interface OperationalReport {
  period: 'daily' | 'weekly' | 'monthly';
  totals: {
    total: number;
    delivered: number;
    cancelled: number;
    failed: number;
    returned: number;
    inProgress: number;
  };
  series: Array<{
    period: string;
    total: number;
    delivered: number;
    cancelled: number;
    failed: number;
    returned: number;
  }>;
}

export interface FinancialReport {
  currency: string;
  period: 'daily' | 'weekly' | 'monthly';
  totals: {
    deliveredOrders: number;
    totalRevenue: number;
    totalCompanyCommission: number;
    totalDriverCommission: number;
    totalCashCollected: number;
    totalSettlementsSubmitted: number;
    outstandingBalance: number;
  };
  series: Array<{
    period: string;
    deliveredCount: number;
    revenue: number;
    companyCommission: number;
    driverCommission: number;
  }>;
}

export interface DriverPerformanceReport {
  currency: string;
  items: Array<{
    driver: {
      id: string;
      fullName: string;
      phone: string;
      isActive: boolean;
    };
    totalAssigned: number;
    delivered: number;
    failed: number;
    cancelled: number;
    successRate: number;
    failedRate: number;
    driverEarnings: number;
    avgCompletionMinutes: number | null;
  }>;
}
