import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditAction, DriverEmploymentStatus, OrderStatus, Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/types/auth-user.type';
import { RequestMeta } from '../common/utils/request-meta.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateDriverDto,
  ListDriversQueryDto,
  UpdateDriverDto,
  UpdateDriverStatusDto,
} from './dto/driver.dto';

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  OrderStatus.ASSIGNED,
  OrderStatus.ACCEPTED,
  OrderStatus.ON_THE_WAY_TO_PICKUP,
  OrderStatus.PICKED_UP,
  OrderStatus.ON_THE_WAY_TO_CUSTOMER,
  OrderStatus.ON_THE_WAY,
];

@Injectable()
export class DriversService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(query: ListDriversQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.DriverWhereInput = {};
    if (query.employmentStatus) {
      where.employmentStatus = query.employmentStatus;
    }
    if (typeof query.isActive === 'boolean') {
      where.isActive = query.isActive;
    }
    if (query.search?.trim()) {
      const search = query.search.trim();
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [drivers, total] = await Promise.all([
      this.prisma.driver.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          _count: {
            select: { orders: true },
          },
        },
      }),
      this.prisma.driver.count({ where }),
    ]);

    const driverIds = drivers.map((d) => d.id);
    const activeGrouped = driverIds.length
      ? await this.prisma.order.groupBy({
          by: ['assignedDriverId'],
          where: {
            assignedDriverId: { in: driverIds },
            status: { in: ACTIVE_ORDER_STATUSES },
          },
          _count: { _all: true },
        })
      : [];

    const activeCountMap = new Map<string, number>();
    for (const row of activeGrouped) {
      if (row.assignedDriverId) {
        activeCountMap.set(row.assignedDriverId, row._count._all);
      }
    }

    const items = drivers.map((driver) => ({
      id: driver.id,
      fullName: driver.fullName,
      phone: driver.phone,
      isActive: driver.isActive,
      employmentStatus: driver.employmentStatus,
      notes: driver.notes,
      createdAt: driver.createdAt,
      updatedAt: driver.updatedAt,
      workload: {
        totalOrders: driver._count.orders,
        activeOrders: activeCountMap.get(driver.id) ?? 0,
      },
    }));

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findOne(id: string) {
    const driver = await this.prisma.driver.findUnique({
      where: { id },
      include: {
        _count: { select: { orders: true } },
      },
    });

    if (!driver) {
      throw new NotFoundException('السائق غير موجود.');
    }

    const [activeOrders, deliveredOrders] = await Promise.all([
      this.prisma.order.count({
        where: { assignedDriverId: id, status: { in: ACTIVE_ORDER_STATUSES } },
      }),
      this.prisma.order.count({
        where: { assignedDriverId: id, status: OrderStatus.DELIVERED },
      }),
    ]);

    return {
      id: driver.id,
      fullName: driver.fullName,
      phone: driver.phone,
      isActive: driver.isActive,
      employmentStatus: driver.employmentStatus,
      notes: driver.notes,
      createdAt: driver.createdAt,
      updatedAt: driver.updatedAt,
      workload: {
        totalOrders: driver._count.orders,
        activeOrders,
        deliveredOrders,
      },
    };
  }

  async create(dto: CreateDriverDto, actor: AuthUser, meta: RequestMeta) {
    const phone = dto.phone.trim();
    const existing = await this.prisma.driver.findUnique({ where: { phone } });
    if (existing) {
      throw new ConflictException('رقم هاتف السائق مسجل مسبقاً.');
    }

    const employmentStatus = dto.employmentStatus ?? DriverEmploymentStatus.ACTIVE;
    const isActive = employmentStatus === DriverEmploymentStatus.ACTIVE;

    const created = await this.prisma.driver.create({
      data: {
        fullName: dto.fullName.trim(),
        phone,
        employmentStatus,
        isActive,
        notes: dto.notes?.trim() || null,
      },
    });

    await this.auditService.record({
      actorUserId: actor.id,
      action: AuditAction.DRIVER_CREATED,
      entityType: 'Driver',
      entityId: created.id,
      summary: `إضافة سائق جديد: ${created.fullName} (${created.phone}).`,
      metadata: { employmentStatus: created.employmentStatus },
      ...meta,
    });

    return {
      ...created,
      workload: { totalOrders: 0, activeOrders: 0 },
    };
  }

  async update(id: string, dto: UpdateDriverDto, actor: AuthUser, meta: RequestMeta) {
    const existing = await this.prisma.driver.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('السائق غير موجود.');
    }

    const data: Prisma.DriverUpdateInput = {};
    if (dto.fullName !== undefined) data.fullName = dto.fullName.trim();
    if (dto.phone !== undefined) {
      const nextPhone = dto.phone.trim();
      if (nextPhone !== existing.phone) {
        const duplicate = await this.prisma.driver.findUnique({ where: { phone: nextPhone } });
        if (duplicate) {
          throw new ConflictException('رقم هاتف السائق مسجل لسائق آخر.');
        }
      }
      data.phone = nextPhone;
    }
    if (dto.employmentStatus !== undefined) {
      data.employmentStatus = dto.employmentStatus;
      if (dto.employmentStatus === DriverEmploymentStatus.INACTIVE) {
        data.isActive = false;
      }
    }
    if (dto.notes !== undefined) data.notes = dto.notes.trim() || null;

    const updated = await this.prisma.driver.update({
      where: { id },
      data,
    });

    await this.auditService.record({
      actorUserId: actor.id,
      action: AuditAction.DRIVER_UPDATED,
      entityType: 'Driver',
      entityId: updated.id,
      summary: `تحديث بيانات السائق: ${updated.fullName}.`,
      metadata: { fields: Object.keys(dto) },
      ...meta,
    });

    return this.findOne(updated.id);
  }

  async updateStatus(id: string, dto: UpdateDriverStatusDto, actor: AuthUser, meta: RequestMeta) {
    const existing = await this.prisma.driver.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('السائق غير موجود.');
    }

    const updated = await this.prisma.driver.update({
      where: { id },
      data: {
        isActive: dto.isActive,
        employmentStatus: dto.isActive
          ? existing.employmentStatus === DriverEmploymentStatus.INACTIVE
            ? DriverEmploymentStatus.ACTIVE
            : existing.employmentStatus
          : DriverEmploymentStatus.INACTIVE,
      },
    });

    await this.auditService.record({
      actorUserId: actor.id,
      action: dto.isActive ? AuditAction.DRIVER_ACTIVATED : AuditAction.DRIVER_DEACTIVATED,
      entityType: 'Driver',
      entityId: updated.id,
      summary: dto.isActive
        ? `تفعيل حساب السائق: ${updated.fullName}.`
        : `تعطيل حساب السائق: ${updated.fullName}.`,
      ...meta,
    });

    return this.findOne(updated.id);
  }

  async setPassword(id: string, password: string, actor: AuthUser, meta: RequestMeta) {
    const existing = await this.prisma.driver.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('السائق غير موجود.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await this.prisma.driver.update({
      where: { id },
      data: { passwordHash },
    });

    await this.auditService.record({
      actorUserId: actor.id,
      action: AuditAction.DRIVER_PASSWORD_SET,
      entityType: 'Driver',
      entityId: existing.id,
      summary: `تعيين أو تحديث كلمة مرور تطبيق السائق: ${existing.fullName}.`,
      ...meta,
    });

    return { message: 'تم تعيين كلمة مرور السائق بنجاح.' };
  }
}
