import { ForbiddenException, Injectable } from '@nestjs/common';
import { OrderStatus, PaymentMethod, Prisma, RoleCode } from '@prisma/client';
import { AuthUser } from '../common/types/auth-user.type';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { ExportReportQueryDto, ReportFilterQueryDto } from './reports.dto';

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildDateRange(dateFrom?: string, dateTo?: string): Prisma.DateTimeFilter | undefined {
  if (!dateFrom && !dateTo) return undefined;
  const filter: Prisma.DateTimeFilter = {};
  if (dateFrom) filter.gte = new Date(dateFrom);
  if (dateTo) {
    const end = new Date(dateTo);
    if (dateTo.length <= 10) {
      end.setUTCHours(23, 59, 59, 999);
    }
    filter.lte = end;
  }
  return filter;
}

function bucketKey(date: Date, period: 'daily' | 'weekly' | 'monthly'): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');

  if (period === 'monthly') {
    return `${y}-${m}`;
  }
  if (period === 'weekly') {
    const utcDay = date.getUTCDay();
    const diff = (utcDay + 6) % 7; // Monday as week start
    const monday = new Date(Date.UTC(y, date.getUTCMonth(), date.getUTCDate() - diff));
    return `${monday.getUTCFullYear()}-${String(monday.getUTCMonth() + 1).padStart(2, '0')}-${String(monday.getUTCDate()).padStart(2, '0')}`;
  }
  return `${y}-${m}-${d}`;
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Mitigate CSV formula injection in spreadsheet apps.
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function toUtf8BomCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return '\uFEFF' + lines.join('\r\n');
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) {}

  async getOperationalReport(query: ReportFilterQueryDto) {
    const period = query.period ?? 'daily';
    const createdAt = buildDateRange(query.dateFrom, query.dateTo);
    const where: Prisma.OrderWhereInput = createdAt ? { createdAt } : {};

    const orders = await this.prisma.order.findMany({
      where,
      select: {
        status: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    const totals = {
      total: orders.length,
      delivered: 0,
      cancelled: 0,
      failed: 0,
      returned: 0,
      inProgress: 0,
    };

    const buckets = new Map<
      string,
      {
        period: string;
        total: number;
        delivered: number;
        cancelled: number;
        failed: number;
        returned: number;
      }
    >();

    for (const order of orders) {
      const key = bucketKey(order.createdAt, period);
      const bucket = buckets.get(key) ?? {
        period: key,
        total: 0,
        delivered: 0,
        cancelled: 0,
        failed: 0,
        returned: 0,
      };
      bucket.total += 1;

      if (order.status === OrderStatus.DELIVERED) {
        totals.delivered += 1;
        bucket.delivered += 1;
      } else if (order.status === OrderStatus.CANCELLED) {
        totals.cancelled += 1;
        bucket.cancelled += 1;
      } else if (order.status === OrderStatus.FAILED) {
        totals.failed += 1;
        bucket.failed += 1;
      } else if (order.status === OrderStatus.RETURNED) {
        totals.returned += 1;
        bucket.returned += 1;
      } else {
        totals.inProgress += 1;
      }

      buckets.set(key, bucket);
    }

    return {
      period,
      totals,
      series: Array.from(buckets.values()),
    };
  }

  async getFinancialReport(query: ReportFilterQueryDto) {
    const period = query.period ?? 'daily';
    const createdAt = buildDateRange(query.dateFrom, query.dateTo);
    const settlementDate = buildDateRange(query.dateFrom, query.dateTo);

    const [settings, orders, settlements] = await Promise.all([
      this.settingsService.getSettings(),
      this.prisma.order.findMany({
        where: {
          status: OrderStatus.DELIVERED,
          ...(createdAt ? { createdAt } : {}),
        },
        select: {
          deliveryFee: true,
          driverCommission: true,
          companyCommission: true,
          paymentMethod: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.driverSettlement.findMany({
        where: settlementDate ? { settlementDate } : {},
        select: {
          amountSubmitted: true,
          settlementDate: true,
        },
      }),
    ]);

    let totalRevenue = 0;
    let totalCompanyCommission = 0;
    let totalDriverCommission = 0;
    let totalCodCollected = 0;

    const buckets = new Map<
      string,
      {
        period: string;
        deliveredCount: number;
        revenue: number;
        companyCommission: number;
        driverCommission: number;
      }
    >();

    for (const order of orders) {
      const fee = Number(order.deliveryFee);
      const companyComm = Number(order.companyCommission);
      const driverComm = Number(order.driverCommission);
      totalRevenue += fee;
      totalCompanyCommission += companyComm;
      totalDriverCommission += driverComm;
      if (order.paymentMethod === PaymentMethod.CASH_ON_DELIVERY) {
        totalCodCollected += fee;
      }

      const key = bucketKey(order.createdAt, period);
      const bucket = buckets.get(key) ?? {
        period: key,
        deliveredCount: 0,
        revenue: 0,
        companyCommission: 0,
        driverCommission: 0,
      };
      bucket.deliveredCount += 1;
      bucket.revenue = roundMoney(bucket.revenue + fee);
      bucket.companyCommission = roundMoney(bucket.companyCommission + companyComm);
      bucket.driverCommission = roundMoney(bucket.driverCommission + driverComm);
      buckets.set(key, bucket);
    }

    const totalSettlementsSubmitted = roundMoney(
      settlements.reduce((sum, s) => sum + Number(s.amountSubmitted), 0),
    );

    return {
      currency: settings.currency,
      period,
      totals: {
        deliveredOrders: orders.length,
        totalRevenue: roundMoney(totalRevenue),
        totalCompanyCommission: roundMoney(totalCompanyCommission),
        totalDriverCommission: roundMoney(totalDriverCommission),
        totalCashCollected: roundMoney(totalCodCollected),
        totalSettlementsSubmitted,
        outstandingBalance: roundMoney(
          totalCodCollected - totalDriverCommission - totalSettlementsSubmitted,
        ),
      },
      series: Array.from(buckets.values()),
    };
  }

  async getDriverPerformanceReport(query: ReportFilterQueryDto) {
    const createdAt = buildDateRange(query.dateFrom, query.dateTo);
    const [settings, drivers, orders] = await Promise.all([
      this.settingsService.getSettings(),
      this.prisma.driver.findMany({
        orderBy: { fullName: 'asc' },
        select: { id: true, fullName: true, phone: true, isActive: true },
      }),
      this.prisma.order.findMany({
        where: {
          assignedDriverId: { not: null },
          ...(createdAt ? { createdAt } : {}),
        },
        select: {
          assignedDriverId: true,
          status: true,
          driverCommission: true,
          assignedAt: true,
          deliveredAt: true,
          createdAt: true,
        },
      }),
    ]);

    const grouped = new Map<
      string,
      {
        totalAssigned: number;
        delivered: number;
        failed: number;
        cancelled: number;
        earnings: number;
        durationSumMinutes: number;
        durationCount: number;
      }
    >();

    for (const order of orders) {
      if (!order.assignedDriverId) continue;
      const entry = grouped.get(order.assignedDriverId) ?? {
        totalAssigned: 0,
        delivered: 0,
        failed: 0,
        cancelled: 0,
        earnings: 0,
        durationSumMinutes: 0,
        durationCount: 0,
      };
      entry.totalAssigned += 1;

      if (order.status === OrderStatus.DELIVERED) {
        entry.delivered += 1;
        entry.earnings += Number(order.driverCommission);
        if (order.deliveredAt) {
          const start = order.assignedAt ?? order.createdAt;
          const diffMin = (order.deliveredAt.getTime() - start.getTime()) / 60000;
          if (diffMin >= 0) {
            entry.durationSumMinutes += diffMin;
            entry.durationCount += 1;
          }
        }
      } else if (order.status === OrderStatus.FAILED) {
        entry.failed += 1;
      } else if (order.status === OrderStatus.CANCELLED) {
        entry.cancelled += 1;
      }

      grouped.set(order.assignedDriverId, entry);
    }

    const items = drivers.map((driver) => {
      const stats = grouped.get(driver.id) ?? {
        totalAssigned: 0,
        delivered: 0,
        failed: 0,
        cancelled: 0,
        earnings: 0,
        durationSumMinutes: 0,
        durationCount: 0,
      };
      const successRate =
        stats.totalAssigned > 0 ? roundMoney((stats.delivered / stats.totalAssigned) * 100) : 0;
      const failedRate =
        stats.totalAssigned > 0 ? roundMoney((stats.failed / stats.totalAssigned) * 100) : 0;
      const avgCompletionMinutes =
        stats.durationCount > 0 ? roundMoney(stats.durationSumMinutes / stats.durationCount) : null;

      return {
        driver,
        totalAssigned: stats.totalAssigned,
        delivered: stats.delivered,
        failed: stats.failed,
        cancelled: stats.cancelled,
        successRate,
        failedRate,
        driverEarnings: roundMoney(stats.earnings),
        avgCompletionMinutes,
      };
    });

    return {
      currency: settings.currency,
      items,
    };
  }

  async exportCsv(query: ExportReportQueryDto, actor: AuthUser) {
    if (query.type === 'financial') {
      if (
        actor.roleCode !== RoleCode.SUPER_ADMIN &&
        actor.roleCode !== RoleCode.ACCOUNTANT
      ) {
        throw new ForbiddenException('تصدير التقرير المالي متاح للمدير الأعلى والمحاسب فقط.');
      }
      const report = await this.getFinancialReport(query);
      const csv = toUtf8BomCsv(
        [
          'الفترة',
          'الطلبات المكتملة',
          `إجمالي الإيرادات (${report.currency})`,
          `عمولة الشركة (${report.currency})`,
          `أرباح السائقين (${report.currency})`,
        ],
        report.series.map((row) => [
          row.period,
          row.deliveredCount,
          row.revenue,
          row.companyCommission,
          row.driverCommission,
        ]),
      );
      return { filename: 'movix-financial-report.csv', csv };
    }

    if (query.type === 'drivers') {
      const report = await this.getDriverPerformanceReport(query);
      const csv = toUtf8BomCsv(
        [
          'السائق',
          'رقم الهاتف',
          'إجمالي المعينة',
          'المكتملة',
          'الفاشلة',
          'الملغاة',
          'نسبة النجاح (%)',
          `أرباح السائق (${report.currency})`,
          'متوسط زمن الإنجاز (دقيقة)',
        ],
        report.items.map((row) => [
          row.driver.fullName,
          row.driver.phone,
          row.totalAssigned,
          row.delivered,
          row.failed,
          row.cancelled,
          row.successRate,
          row.driverEarnings,
          row.avgCompletionMinutes ?? '',
        ]),
      );
      return { filename: 'movix-drivers-report.csv', csv };
    }

    const report = await this.getOperationalReport(query);
    const csv = toUtf8BomCsv(
      ['الفترة', 'الإجمالي', 'المكتملة', 'الفاشلة', 'الملغاة', 'المرتجعة'],
      report.series.map((row) => [
        row.period,
        row.total,
        row.delivered,
        row.failed,
        row.cancelled,
        row.returned,
      ]),
    );
    return { filename: 'movix-operational-report.csv', csv };
  }
}
