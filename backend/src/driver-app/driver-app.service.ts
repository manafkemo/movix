import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuditAction, OrderStatus, PaymentMethod, Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuditService } from '../audit/audit.service';
import { RequestMeta } from '../common/utils/request-meta.util';
import { ACTIVE_ORDER_STATUSES } from '../drivers/drivers.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import {
  DriverListOrdersQueryDto,
  DriverLoginDto,
  DriverUpdateOrderStatusDto,
} from './driver-app.dto';
import { AuthenticatedDriver, DriverJwtPayload } from './driver-jwt.strategy';

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

@Injectable()
export class DriverAppService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly settingsService: SettingsService,
    private readonly auditService: AuditService,
  ) {}

  async login(dto: DriverLoginDto, meta: RequestMeta) {
    const phone = dto.phone.trim();
    const driver = await this.prisma.driver.findUnique({ where: { phone } });

    if (!driver || !driver.passwordHash) {
      await this.auditService.record({
        action: AuditAction.DRIVER_LOGIN_FAILED,
        entityType: 'DriverAuth',
        summary: 'محاولة دخول فاشلة لتطبيق السائق (رقم غير مسجل أو بدون كلمة مرور).',
        metadata: { phone },
        ...meta,
      });
      throw new UnauthorizedException('رقم الهاتف أو كلمة المرور غير صحيحة.');
    }

    if (!driver.isActive) {
      await this.auditService.record({
        action: AuditAction.DRIVER_LOGIN_FAILED,
        entityType: 'DriverAuth',
        entityId: driver.id,
        summary: `محاولة دخول لحساب سائق معطل (${driver.phone}).`,
        ...meta,
      });
      throw new UnauthorizedException('تم تعطيل حساب السائق. يرجى التواصل مع الإدارة.');
    }

    const valid = await bcrypt.compare(dto.password, driver.passwordHash);
    if (!valid) {
      await this.auditService.record({
        action: AuditAction.DRIVER_LOGIN_FAILED,
        entityType: 'DriverAuth',
        entityId: driver.id,
        summary: `محاولة دخول فاشلة لتطبيق السائق (كلمة مرور خاطئة: ${driver.phone}).`,
        ...meta,
      });
      throw new UnauthorizedException('رقم الهاتف أو كلمة المرور غير صحيحة.');
    }

    await this.prisma.driver.update({
      where: { id: driver.id },
      data: { lastLoginAt: new Date() },
    });

    const payload: DriverJwtPayload = {
      sub: driver.id,
      phone: driver.phone,
      type: 'driver-access',
    };

    const accessSecret = this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: accessSecret,
      expiresIn: '7d',
    });

    await this.auditService.record({
      action: AuditAction.DRIVER_LOGIN_SUCCESS,
      entityType: 'DriverAuth',
      entityId: driver.id,
      summary: `تسجيل دخول سائق للتطبيق: ${driver.fullName} (${driver.phone}).`,
      ...meta,
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      driver: {
        id: driver.id,
        fullName: driver.fullName,
        phone: driver.phone,
        employmentStatus: driver.employmentStatus,
      },
    };
  }

  async me(driver: AuthenticatedDriver) {
    return driver;
  }

  async getDashboard(driver: AuthenticatedDriver) {
    const [settings, grouped, finance] = await Promise.all([
      this.settingsService.getSettings(),
      this.prisma.order.groupBy({
        by: ['status'],
        where: { assignedDriverId: driver.id },
        _count: { _all: true },
      }),
      this.getFinance(driver),
    ]);

    const counts: Record<string, number> = {};
    for (const row of grouped) {
      counts[row.status] = row._count._all;
    }

    const active = ACTIVE_ORDER_STATUSES.reduce((sum, st) => sum + (counts[st] ?? 0), 0);

    return {
      currency: settings.currency,
      orders: {
        assignedNew: counts[OrderStatus.ASSIGNED] ?? 0,
        active,
        delivered: counts[OrderStatus.DELIVERED] ?? 0,
        cancelled: counts[OrderStatus.CANCELLED] ?? 0,
        failed: counts[OrderStatus.FAILED] ?? 0,
        returned: counts[OrderStatus.RETURNED] ?? 0,
      },
      finance: {
        totalEarnings: finance.totalDriverCommission,
        outstandingBalance: finance.outstandingBalance,
        totalFeesCollected: finance.totalFeesCollected,
      },
    };
  }

  async listOrders(driver: AuthenticatedDriver, query: DriverListOrdersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {
      assignedDriverId: driver.id,
    };

    if (query.status) {
      where.status = query.status;
    }

    if (query.dateFrom || query.dateTo) {
      where.createdAt = {};
      if (query.dateFrom) where.createdAt.gte = new Date(query.dateFrom);
      if (query.dateTo) {
        const end = new Date(query.dateTo);
        if (query.dateTo.length <= 10) end.setUTCHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    if (query.search?.trim()) {
      const search = query.search.trim();
      where.OR = [
        { orderCode: { contains: search, mode: 'insensitive' } },
        { customerName: { contains: search, mode: 'insensitive' } },
        { customerPhone: { contains: search, mode: 'insensitive' } },
        { storeName: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items: items.map((o) => ({
        id: o.id,
        orderCode: o.orderCode,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        customerNotes: o.customerNotes,
        storeName: o.storeName,
        storePhone: o.storePhone,
        pickupAddress: o.pickupAddress,
        deliveryAddress: o.deliveryAddress,
        deliveryInstructions: o.deliveryInstructions,
        category: o.category,
        deliveryFee: Number(o.deliveryFee),
        driverCommission: Number(o.driverCommission),
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        status: o.status,
        assignedAt: o.assignedAt,
        deliveredAt: o.deliveredAt,
        createdAt: o.createdAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getOrder(driver: AuthenticatedDriver, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, assignedDriverId: driver.id },
    });

    if (!order) {
      throw new NotFoundException('الطلب غير موجود أو غير معيّن لك.');
    }

    return {
      id: order.id,
      orderCode: order.orderCode,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerNotes: order.customerNotes,
      storeName: order.storeName,
      storePhone: order.storePhone,
      pickupAddress: order.pickupAddress,
      deliveryAddress: order.deliveryAddress,
      deliveryInstructions: order.deliveryInstructions,
      category: order.category,
      deliveryFee: Number(order.deliveryFee),
      driverCommission: Number(order.driverCommission),
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      status: order.status,
      assignedAt: order.assignedAt,
      deliveredAt: order.deliveredAt,
      createdAt: order.createdAt,
    };
  }

  async updateOrderStatus(
    driver: AuthenticatedDriver,
    orderId: string,
    dto: DriverUpdateOrderStatusDto,
    meta: RequestMeta,
  ) {
    const existing = await this.prisma.order.findFirst({
      where: { id: orderId, assignedDriverId: driver.id },
    });

    if (!existing) {
      throw new NotFoundException('الطلب غير موجود أو غير معيّن لك.');
    }

    let nextInstructions = existing.deliveryInstructions;
    if (dto.deliveryNote?.trim()) {
      const note = `[ملاحظة السائق]: ${dto.deliveryNote.trim()}`;
      nextInstructions = nextInstructions ? `${nextInstructions}\n${note}` : note;
    }

    const updated = await this.prisma.order.update({
      where: { id: existing.id },
      data: {
        status: dto.status,
        deliveryInstructions: nextInstructions,
        deliveredAt: dto.status === OrderStatus.DELIVERED ? new Date() : existing.deliveredAt,
      },
    });

    await this.auditService.record({
      action: AuditAction.DRIVER_ORDER_STATUS_CHANGED,
      entityType: 'Order',
      entityId: updated.id,
      summary: `تحديث حالة الطلب ${updated.orderCode} إلى ${dto.status} بواسطة السائق ${driver.fullName}.`,
      metadata: {
        driverId: driver.id,
        previousStatus: existing.status,
        nextStatus: dto.status,
      },
      ...meta,
    });

    return this.getOrder(driver, updated.id);
  }

  async getFinance(driver: AuthenticatedDriver) {
    const [settings, deliveredAgg, codAgg, settlements] = await Promise.all([
      this.settingsService.getSettings(),
      this.prisma.order.aggregate({
        where: {
          assignedDriverId: driver.id,
          status: OrderStatus.DELIVERED,
        },
        _count: { _all: true },
        _sum: {
          deliveryFee: true,
          driverCommission: true,
        },
      }),
      this.prisma.order.aggregate({
        where: {
          assignedDriverId: driver.id,
          status: OrderStatus.DELIVERED,
          paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
        },
        _sum: { deliveryFee: true },
      }),
      this.prisma.driverSettlement.findMany({
        where: { driverId: driver.id },
        orderBy: { settlementDate: 'desc' },
        take: 30,
        select: {
          id: true,
          amountSubmitted: true,
          remainingBalance: true,
          notes: true,
          settlementDate: true,
        },
      }),
    ]);

    const totalFeesCollected = roundMoney(Number(codAgg._sum.deliveryFee ?? 0));
    const totalDriverCommission = roundMoney(Number(deliveredAgg._sum.driverCommission ?? 0));
    const totalSubmitted = roundMoney(
      settlements.reduce((sum, s) => sum + Number(s.amountSubmitted), 0),
    );
    const outstandingBalance = roundMoney(
      totalFeesCollected - totalDriverCommission - totalSubmitted,
    );

    return {
      currency: settings.currency,
      totalDeliveries: deliveredAgg._count._all,
      totalFeesCollected,
      totalDriverCommission,
      totalSubmitted,
      outstandingBalance,
      settlements: settlements.map((s) => ({
        id: s.id,
        amountSubmitted: Number(s.amountSubmitted),
        remainingBalance: Number(s.remainingBalance),
        notes: s.notes,
        settlementDate: s.settlementDate,
      })),
    };
  }
}
