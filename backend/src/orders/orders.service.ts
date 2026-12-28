import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditAction, OrderStatus, Prisma, RoleCode } from '@prisma/client';
import { randomBytes } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/types/auth-user.type';
import { RequestMeta } from '../common/utils/request-meta.util';
import { ACTIVE_ORDER_STATUSES } from '../drivers/drivers.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssignOrderDriverDto,
  CreateOrderDto,
  ListOrdersQueryDto,
  UpdateOrderDto,
  UpdateOrderStatusDto,
} from './dto/order.dto';

const ORDER_INCLUDE = {
  assignedDriver: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      isActive: true,
      employmentStatus: true,
    },
  },
  createdBy: {
    select: {
      id: true,
      fullName: true,
      email: true,
      role: {
        select: { code: true, nameAr: true },
      },
    },
  },
} satisfies Prisma.OrderInclude;

type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

function serializeOrder(order: OrderWithRelations) {
  return {
    ...order,
    deliveryFee: Number(order.deliveryFee),
    driverCommission: Number(order.driverCommission),
    companyCommission: Number(order.companyCommission),
  };
}

function generateOrderCode(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `MVX-${y}${m}${d}-${suffix}`;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private assertValidCommissions(
    deliveryFee: number,
    driverCommission: number,
    companyCommission: number,
  ) {
    if (driverCommission + companyCommission > deliveryFee + 0.001) {
      throw new BadRequestException(
        'مجموع عمولة السائق وعمولة الشركة لا يمكن أن يتجاوز رسوم التوصيل.',
      );
    }
  }

  async getStats() {
    const [statusCounts, totalOrders, totalDrivers, activeDrivers, busyDrivers] =
      await Promise.all([
        this.prisma.order.groupBy({
          by: ['status'],
          _count: { _all: true },
        }),
        this.prisma.order.count(),
        this.prisma.driver.count(),
        this.prisma.driver.count({ where: { isActive: true } }),
        this.prisma.order.groupBy({
          by: ['assignedDriverId'],
          where: {
            assignedDriverId: { not: null },
            status: { in: ACTIVE_ORDER_STATUSES },
          },
          _count: { _all: true },
        }),
      ]);

    const byStatus: Record<OrderStatus, number> = {
      NEW: 0,
      PENDING: 0,
      ASSIGNED: 0,
      ACCEPTED: 0,
      ON_THE_WAY_TO_PICKUP: 0,
      PICKED_UP: 0,
      ON_THE_WAY_TO_CUSTOMER: 0,
      ON_THE_WAY: 0,
      DELIVERED: 0,
      FAILED: 0,
      CANCELLED: 0,
      RETURNED: 0,
    };

    for (const row of statusCounts) {
      byStatus[row.status] = row._count._all;
    }

    const inProgress =
      byStatus.ASSIGNED +
      byStatus.ACCEPTED +
      byStatus.ON_THE_WAY_TO_PICKUP +
      byStatus.PICKED_UP +
      byStatus.ON_THE_WAY_TO_CUSTOMER +
      byStatus.ON_THE_WAY;

    return {
      orders: {
        total: totalOrders,
        new: byStatus.NEW,
        pending: byStatus.PENDING,
        inProgress,
        delivered: byStatus.DELIVERED,
        failed: byStatus.FAILED,
        cancelled: byStatus.CANCELLED,
        returned: byStatus.RETURNED,
        byStatus,
      },
      drivers: {
        total: totalDrivers,
        active: activeDrivers,
        withActiveOrders: busyDrivers.length,
      },
    };
  }

  async findAll(query: ListOrdersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.driverId) where.assignedDriverId = query.driverId;
    if (query.paymentStatus) where.paymentStatus = query.paymentStatus;

    if (query.dateFrom || query.dateTo) {
      where.createdAt = {};
      if (query.dateFrom) where.createdAt.gte = new Date(query.dateFrom);
      if (query.dateTo) {
        const end = new Date(query.dateTo);
        if (query.dateTo.length <= 10) {
          end.setUTCHours(23, 59, 59, 999);
        }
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
        {
          assignedDriver: {
            fullName: { contains: search, mode: 'insensitive' },
          },
        },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: ORDER_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items: items.map(serializeOrder),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: ORDER_INCLUDE,
    });

    if (!order) {
      throw new NotFoundException('الطلب غير موجود.');
    }

    return serializeOrder(order);
  }

  async create(dto: CreateOrderDto, actor: AuthUser, meta: RequestMeta) {
    this.assertValidCommissions(dto.deliveryFee, dto.driverCommission, dto.companyCommission);

    let assignedDriverId: string | null = null;
    let initialStatus: OrderStatus = OrderStatus.NEW;
    let assignedAt: Date | null = null;

    if (dto.assignedDriverId) {
      if (actor.roleCode === RoleCode.ORDER_ENTRY) {
        throw new ForbiddenException('تعيين السائقين متاح للمدير الأعلى ومدير العمليات فقط.');
      }
      const driver = await this.prisma.driver.findUnique({
        where: { id: dto.assignedDriverId },
      });
      if (!driver || !driver.isActive) {
        throw new BadRequestException('السائق المحدد غير موجود أو غير نشط.');
      }
      assignedDriverId = driver.id;
      initialStatus = OrderStatus.ASSIGNED;
      assignedAt = new Date();
    }

    const orderCode = generateOrderCode();

    const created = await this.prisma.order.create({
      data: {
        orderCode,
        customerName: dto.customerName.trim(),
        customerPhone: dto.customerPhone.trim(),
        customerNotes: dto.customerNotes?.trim() || null,
        storeName: dto.storeName.trim(),
        storePhone: dto.storePhone?.trim() || null,
        pickupAddress: dto.pickupAddress.trim(),
        deliveryAddress: dto.deliveryAddress.trim(),
        deliveryInstructions: dto.deliveryInstructions?.trim() || null,
        category: dto.category.trim(),
        deliveryFee: new Prisma.Decimal(dto.deliveryFee.toFixed(2)),
        driverCommission: new Prisma.Decimal(dto.driverCommission.toFixed(2)),
        companyCommission: new Prisma.Decimal(dto.companyCommission.toFixed(2)),
        paymentMethod: dto.paymentMethod,
        paymentStatus: dto.paymentStatus,
        status: initialStatus,
        assignedDriverId,
        assignedAt,
        createdByUserId: actor.id,
      },
      include: ORDER_INCLUDE,
    });

    await this.auditService.record({
      actorUserId: actor.id,
      action: AuditAction.ORDER_CREATED,
      entityType: 'Order',
      entityId: created.id,
      summary: `تسجيل طلب جديد يدوياً: ${created.orderCode} (${created.customerName}).`,
      metadata: {
        orderCode: created.orderCode,
        storeName: created.storeName,
        assignedDriverId,
      },
      ...meta,
    });

    return serializeOrder(created);
  }

  async update(id: string, dto: UpdateOrderDto, actor: AuthUser, meta: RequestMeta) {
    const existing = await this.prisma.order.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('الطلب غير موجود.');
    }

    const nextFee = dto.deliveryFee ?? Number(existing.deliveryFee);
    const nextDriverComm = dto.driverCommission ?? Number(existing.driverCommission);
    const nextCompanyComm = dto.companyCommission ?? Number(existing.companyCommission);
    this.assertValidCommissions(nextFee, nextDriverComm, nextCompanyComm);

    const data: Prisma.OrderUpdateInput = {};
    if (dto.customerName !== undefined) data.customerName = dto.customerName.trim();
    if (dto.customerPhone !== undefined) data.customerPhone = dto.customerPhone.trim();
    if (dto.customerNotes !== undefined) data.customerNotes = dto.customerNotes.trim() || null;
    if (dto.storeName !== undefined) data.storeName = dto.storeName.trim();
    if (dto.storePhone !== undefined) data.storePhone = dto.storePhone.trim() || null;
    if (dto.pickupAddress !== undefined) data.pickupAddress = dto.pickupAddress.trim();
    if (dto.deliveryAddress !== undefined) data.deliveryAddress = dto.deliveryAddress.trim();
    if (dto.deliveryInstructions !== undefined) {
      data.deliveryInstructions = dto.deliveryInstructions.trim() || null;
    }
    if (dto.category !== undefined) data.category = dto.category.trim();
    if (dto.deliveryFee !== undefined) {
      data.deliveryFee = new Prisma.Decimal(dto.deliveryFee.toFixed(2));
    }
    if (dto.driverCommission !== undefined) {
      data.driverCommission = new Prisma.Decimal(dto.driverCommission.toFixed(2));
    }
    if (dto.companyCommission !== undefined) {
      data.companyCommission = new Prisma.Decimal(dto.companyCommission.toFixed(2));
    }
    if (dto.paymentMethod !== undefined) data.paymentMethod = dto.paymentMethod;
    if (dto.paymentStatus !== undefined) data.paymentStatus = dto.paymentStatus;

    const updated = await this.prisma.order.update({
      where: { id },
      data,
      include: ORDER_INCLUDE,
    });

    await this.auditService.record({
      actorUserId: actor.id,
      action: AuditAction.ORDER_UPDATED,
      entityType: 'Order',
      entityId: updated.id,
      summary: `تحديث بيانات الطلب ${updated.orderCode}.`,
      metadata: { orderCode: updated.orderCode, fields: Object.keys(dto) },
      ...meta,
    });

    return serializeOrder(updated);
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto, actor: AuthUser, meta: RequestMeta) {
    const existing = await this.prisma.order.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('الطلب غير موجود.');
    }

    if (dto.status === existing.status) {
      return this.findOne(id);
    }

    if (
      actor.roleCode === RoleCode.ORDER_ENTRY &&
      !(dto.status === OrderStatus.PENDING || dto.status === OrderStatus.CANCELLED)
    ) {
      throw new ForbiddenException(
        'يمكن لموظف إدخال الطلبات تحويل الطلب إلى قيد الانتظار أو ملغى فقط.',
      );
    }

    if (
      dto.status === OrderStatus.ASSIGNED ||
      dto.status === OrderStatus.ACCEPTED ||
      dto.status === OrderStatus.ON_THE_WAY_TO_PICKUP ||
      dto.status === OrderStatus.PICKED_UP ||
      dto.status === OrderStatus.ON_THE_WAY_TO_CUSTOMER ||
      dto.status === OrderStatus.ON_THE_WAY
    ) {
      if (!existing.assignedDriverId) {
        throw new BadRequestException('يجب تعيين سائق للطلب قبل نقله إلى هذه الحالة.');
      }
    }

    const updated = await this.prisma.order.update({
      where: { id },
      data: {
        status: dto.status,
        deliveredAt: dto.status === OrderStatus.DELIVERED ? new Date() : existing.deliveredAt,
      },
      include: ORDER_INCLUDE,
    });

    await this.auditService.record({
      actorUserId: actor.id,
      action: AuditAction.ORDER_STATUS_CHANGED,
      entityType: 'Order',
      entityId: updated.id,
      summary: `تغيير حالة الطلب ${updated.orderCode} من ${existing.status} إلى ${dto.status}.`,
      metadata: {
        orderCode: updated.orderCode,
        previousStatus: existing.status,
        nextStatus: dto.status,
      },
      ...meta,
    });

    return serializeOrder(updated);
  }

  async assignDriver(id: string, dto: AssignOrderDriverDto, actor: AuthUser, meta: RequestMeta) {
    const existing = await this.prisma.order.findUnique({
      where: { id },
      include: { assignedDriver: true },
    });
    if (!existing) {
      throw new NotFoundException('الطلب غير موجود.');
    }

    if (
      existing.status === OrderStatus.DELIVERED ||
      existing.status === OrderStatus.CANCELLED ||
      existing.status === OrderStatus.RETURNED
    ) {
      throw new BadRequestException('لا يمكن تعديل السائق لطلب منتهٍ أو ملغى أو مرتجع.');
    }

    if (!dto.driverId) {
      const updated = await this.prisma.order.update({
        where: { id },
        data: {
          assignedDriverId: null,
          assignedAt: null,
          status:
            existing.status === OrderStatus.ASSIGNED ? OrderStatus.PENDING : existing.status,
        },
        include: ORDER_INCLUDE,
      });

      await this.auditService.record({
        actorUserId: actor.id,
        action: AuditAction.ORDER_UNASSIGNED,
        entityType: 'Order',
        entityId: updated.id,
        summary: `إلغاء تعيين السائق للطلب ${updated.orderCode}.`,
        metadata: {
          orderCode: updated.orderCode,
          previousDriverId: existing.assignedDriverId,
        },
        ...meta,
      });

      return serializeOrder(updated);
    }

    const driver = await this.prisma.driver.findUnique({ where: { id: dto.driverId } });
    if (!driver || !driver.isActive) {
      throw new BadRequestException('السائق المحدد غير موجود أو غير نشط.');
    }

    const isReassignment =
      Boolean(existing.assignedDriverId) && existing.assignedDriverId !== driver.id;

    const updated = await this.prisma.order.update({
      where: { id },
      data: {
        assignedDriverId: driver.id,
        assignedAt: new Date(),
        status:
          existing.status === OrderStatus.NEW || existing.status === OrderStatus.PENDING
            ? OrderStatus.ASSIGNED
            : existing.status,
      },
      include: ORDER_INCLUDE,
    });

    await this.auditService.record({
      actorUserId: actor.id,
      action: isReassignment ? AuditAction.ORDER_REASSIGNED : AuditAction.ORDER_ASSIGNED,
      entityType: 'Order',
      entityId: updated.id,
      summary: isReassignment
        ? `إعادة تعيين الطلب ${updated.orderCode} إلى السائق ${driver.fullName}.`
        : `تعيين الطلب ${updated.orderCode} إلى السائق ${driver.fullName}.`,
      metadata: {
        orderCode: updated.orderCode,
        previousDriverId: existing.assignedDriverId,
        driverId: driver.id,
      },
      ...meta,
    });

    return serializeOrder(updated);
  }
}
