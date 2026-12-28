import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditAction, OrderStatus, PaymentMethod, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/types/auth-user.type';
import { RequestMeta } from '../common/utils/request-meta.util';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { CreateSettlementDto, ListSettlementsQueryDto } from './finance.dto';

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
    private readonly auditService: AuditService,
  ) {}

  async getDriverBalances() {
    const [settings, drivers, deliveredAll, deliveredCod, settlements] = await Promise.all([
      this.settingsService.getSettings(),
      this.prisma.driver.findMany({
        orderBy: { fullName: 'asc' },
        select: {
          id: true,
          fullName: true,
          phone: true,
          isActive: true,
          employmentStatus: true,
        },
      }),
      this.prisma.order.groupBy({
        by: ['assignedDriverId'],
        where: {
          assignedDriverId: { not: null },
          status: OrderStatus.DELIVERED,
        },
        _count: { _all: true },
        _sum: {
          deliveryFee: true,
          driverCommission: true,
          companyCommission: true,
        },
      }),
      this.prisma.order.groupBy({
        by: ['assignedDriverId'],
        where: {
          assignedDriverId: { not: null },
          status: OrderStatus.DELIVERED,
          paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
        },
        _sum: {
          deliveryFee: true,
        },
      }),
      this.prisma.driverSettlement.groupBy({
        by: ['driverId'],
        _sum: {
          amountSubmitted: true,
        },
        _count: { _all: true },
      }),
    ]);

    const allMap = new Map<
      string,
      { count: number; fees: number; driverComm: number; companyComm: number }
    >();
    for (const row of deliveredAll) {
      if (!row.assignedDriverId) continue;
      allMap.set(row.assignedDriverId, {
        count: row._count._all,
        fees: Number(row._sum.deliveryFee ?? 0),
        driverComm: Number(row._sum.driverCommission ?? 0),
        companyComm: Number(row._sum.companyCommission ?? 0),
      });
    }

    const codMap = new Map<string, number>();
    for (const row of deliveredCod) {
      if (!row.assignedDriverId) continue;
      codMap.set(row.assignedDriverId, Number(row._sum.deliveryFee ?? 0));
    }

    const settledMap = new Map<string, { submitted: number; count: number }>();
    for (const row of settlements) {
      settledMap.set(row.driverId, {
        submitted: Number(row._sum.amountSubmitted ?? 0),
        count: row._count._all,
      });
    }

    const items = drivers.map((driver) => {
      const orderTotals = allMap.get(driver.id) ?? {
        count: 0,
        fees: 0,
        driverComm: 0,
        companyComm: 0,
      };
      const feesCollected = codMap.get(driver.id) ?? 0;
      const settlementTotals = settledMap.get(driver.id) ?? { submitted: 0, count: 0 };
      const outstandingBalance = roundMoney(
        feesCollected - orderTotals.driverComm - settlementTotals.submitted,
      );

      return {
        driver,
        totalDeliveries: orderTotals.count,
        totalDeliveryFees: roundMoney(orderTotals.fees),
        totalFeesCollected: roundMoney(feesCollected),
        totalDriverCommission: roundMoney(orderTotals.driverComm),
        totalCompanyCommission: roundMoney(orderTotals.companyComm),
        totalSubmitted: roundMoney(settlementTotals.submitted),
        settlementCount: settlementTotals.count,
        outstandingBalance,
      };
    });

    return {
      currency: settings.currency,
      items,
    };
  }

  async getSummary() {
    const [settings, deliveredAgg, codAgg, settlementAgg, balances] = await Promise.all([
      this.settingsService.getSettings(),
      this.prisma.order.aggregate({
        where: { status: OrderStatus.DELIVERED },
        _count: { _all: true },
        _sum: {
          deliveryFee: true,
          driverCommission: true,
          companyCommission: true,
        },
      }),
      this.prisma.order.aggregate({
        where: {
          status: OrderStatus.DELIVERED,
          paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
        },
        _sum: { deliveryFee: true },
      }),
      this.prisma.driverSettlement.aggregate({
        _count: { _all: true },
        _sum: { amountSubmitted: true },
      }),
      this.getDriverBalances(),
    ]);

    const totalOutstanding = roundMoney(
      balances.items.reduce((sum, row) => sum + Math.max(0, row.outstandingBalance), 0),
    );

    return {
      currency: settings.currency,
      deliveredOrders: deliveredAgg._count._all,
      totalRevenue: roundMoney(Number(deliveredAgg._sum.deliveryFee ?? 0)),
      totalDriverCommission: roundMoney(Number(deliveredAgg._sum.driverCommission ?? 0)),
      totalCompanyCommission: roundMoney(Number(deliveredAgg._sum.companyCommission ?? 0)),
      totalCashCollected: roundMoney(Number(codAgg._sum.deliveryFee ?? 0)),
      totalSubmitted: roundMoney(Number(settlementAgg._sum.amountSubmitted ?? 0)),
      settlementsCount: settlementAgg._count._all,
      totalOutstandingBalance: totalOutstanding,
    };
  }

  async listSettlements(query: ListSettlementsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.DriverSettlementWhereInput = {};
    if (query.driverId) where.driverId = query.driverId;
    if (query.dateFrom || query.dateTo) {
      where.settlementDate = {};
      if (query.dateFrom) where.settlementDate.gte = new Date(query.dateFrom);
      if (query.dateTo) {
        const end = new Date(query.dateTo);
        if (query.dateTo.length <= 10) {
          end.setUTCHours(23, 59, 59, 999);
        }
        where.settlementDate.lte = end;
      }
    }

    const [items, total] = await Promise.all([
      this.prisma.driverSettlement.findMany({
        where,
        orderBy: { settlementDate: 'desc' },
        skip,
        take: limit,
        include: {
          driver: {
            select: { id: true, fullName: true, phone: true },
          },
          recordedBy: {
            select: { id: true, fullName: true, email: true },
          },
        },
      }),
      this.prisma.driverSettlement.count({ where }),
    ]);

    return {
      items: items.map((s) => ({
        ...s,
        amountCollected: Number(s.amountCollected),
        amountSubmitted: Number(s.amountSubmitted),
        driverCommissionEarned: Number(s.driverCommissionEarned),
        remainingBalance: Number(s.remainingBalance),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async recordSettlement(dto: CreateSettlementDto, actor: AuthUser, meta: RequestMeta) {
    const driver = await this.prisma.driver.findUnique({ where: { id: dto.driverId } });
    if (!driver) {
      throw new NotFoundException('السائق غير موجود.');
    }

    const [codAgg, commAgg, submittedAgg] = await Promise.all([
      this.prisma.order.aggregate({
        where: {
          assignedDriverId: driver.id,
          status: OrderStatus.DELIVERED,
          paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
        },
        _sum: { deliveryFee: true },
      }),
      this.prisma.order.aggregate({
        where: {
          assignedDriverId: driver.id,
          status: OrderStatus.DELIVERED,
        },
        _sum: { driverCommission: true },
      }),
      this.prisma.driverSettlement.aggregate({
        where: { driverId: driver.id },
        _sum: { amountSubmitted: true },
      }),
    ]);

    const amountCollectedSnapshot = roundMoney(Number(codAgg._sum.deliveryFee ?? 0));
    const driverCommissionSnapshot = roundMoney(Number(commAgg._sum.driverCommission ?? 0));
    const previousSubmitted = roundMoney(Number(submittedAgg._sum.amountSubmitted ?? 0));
    const submittedNow = roundMoney(dto.amountSubmitted);
    const remainingBalance = roundMoney(
      amountCollectedSnapshot - driverCommissionSnapshot - (previousSubmitted + submittedNow),
    );

    const created = await this.prisma.driverSettlement.create({
      data: {
        driverId: driver.id,
        amountCollected: new Prisma.Decimal(amountCollectedSnapshot.toFixed(2)),
        amountSubmitted: new Prisma.Decimal(submittedNow.toFixed(2)),
        driverCommissionEarned: new Prisma.Decimal(driverCommissionSnapshot.toFixed(2)),
        remainingBalance: new Prisma.Decimal(remainingBalance.toFixed(2)),
        notes: dto.notes?.trim() || null,
        recordedByUserId: actor.id,
        settlementDate: dto.settlementDate ? new Date(dto.settlementDate) : new Date(),
      },
      include: {
        driver: { select: { id: true, fullName: true, phone: true } },
        recordedBy: { select: { id: true, fullName: true, email: true } },
      },
    });

    await this.auditService.record({
      actorUserId: actor.id,
      action: AuditAction.SETTLEMENT_RECORDED,
      entityType: 'DriverSettlement',
      entityId: created.id,
      summary: `تسجيل تسوية نقدية للسائق ${driver.fullName} بمبلغ ${submittedNow}.`,
      metadata: {
        driverId: driver.id,
        amountSubmitted: submittedNow,
        remainingBalance,
      },
      ...meta,
    });

    return {
      ...created,
      amountCollected: Number(created.amountCollected),
      amountSubmitted: Number(created.amountSubmitted),
      driverCommissionEarned: Number(created.driverCommissionEarned),
      remainingBalance: Number(created.remainingBalance),
    };
  }
}
