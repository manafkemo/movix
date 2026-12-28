import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditAction, Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/types/auth-user.type';
import { RequestMeta } from '../common/utils/request-meta.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateUserDto,
  ListUsersQueryDto,
  UpdateUserDto,
  UpdateUserStatusDto,
} from './dto/user.dto';

const USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  role: {
    select: {
      id: true,
      code: true,
      nameAr: true,
      nameEn: true,
    },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(query: ListUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.UserWhereInput = {};
    if (query.roleCode) {
      where.role = { code: query.roleCode };
    }
    if (typeof query.isActive === 'boolean') {
      where.isActive = query.isActive;
    }
    if (query.search?.trim()) {
      const search = query.search.trim();
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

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
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: USER_SELECT,
    });

    if (!user) {
      throw new NotFoundException('المستخدم غير موجود.');
    }

    return user;
  }

  async create(dto: CreateUserDto, actor: AuthUser, meta: RequestMeta) {
    const email = dto.email.trim().toLowerCase();
    const phone = dto.phone?.trim() || null;

    const existingEmail = await this.prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      throw new ConflictException('البريد الإلكتروني مستخدم مسبقاً.');
    }

    const role = await this.prisma.role.findUnique({
      where: { code: dto.roleCode },
    });
    if (!role) {
      throw new BadRequestException('الدور الوظيفي المحدد غير موجود.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const created = await this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        email,
        phone,
        passwordHash,
        isActive: true,
        roleId: role.id,
      },
      select: USER_SELECT,
    });

    await this.auditService.record({
      actorUserId: actor.id,
      action: AuditAction.USER_CREATED,
      entityType: 'User',
      entityId: created.id,
      summary: `إنشاء حساب موظف جديد: ${created.email} (${role.nameAr}).`,
      metadata: { roleCode: role.code, email: created.email },
      ...meta,
    });

    return created;
  }

  async update(id: string, dto: UpdateUserDto, actor: AuthUser, meta: RequestMeta) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!existing) {
      throw new NotFoundException('المستخدم غير موجود.');
    }

    const data: Prisma.UserUpdateInput = {};
    if (dto.fullName !== undefined) {
      data.fullName = dto.fullName.trim();
    }
    if (dto.phone !== undefined) {
      data.phone = dto.phone.trim() || null;
    }

    let roleChanged = false;
    let newRoleCode = existing.role.code;

    if (dto.roleCode !== undefined && dto.roleCode !== existing.role.code) {
      if (existing.id === actor.id) {
        throw new BadRequestException('لا يمكنك تغيير دورك الوظيفي بنفسك.');
      }
      const nextRole = await this.prisma.role.findUnique({ where: { code: dto.roleCode } });
      if (!nextRole) {
        throw new BadRequestException('الدور الوظيفي المحدد غير موجود.');
      }
      data.role = { connect: { id: nextRole.id } };
      roleChanged = true;
      newRoleCode = nextRole.code;
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data,
      select: USER_SELECT,
    });

    await this.auditService.record({
      actorUserId: actor.id,
      action: roleChanged ? AuditAction.ROLE_CHANGED : AuditAction.USER_UPDATED,
      entityType: 'User',
      entityId: updated.id,
      summary: roleChanged
        ? `تغيير دور المستخدم ${updated.email} من ${existing.role.code} إلى ${newRoleCode}.`
        : `تحديث بيانات المستخدم ${updated.email}.`,
      metadata: roleChanged
        ? { previousRole: existing.role.code, nextRole: newRoleCode }
        : { fields: Object.keys(dto) },
      ...meta,
    });

    return updated;
  }

  async updateStatus(id: string, dto: UpdateUserStatusDto, actor: AuthUser, meta: RequestMeta) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('المستخدم غير موجود.');
    }

    if (existing.id === actor.id && !dto.isActive) {
      throw new BadRequestException('لا يمكنك تعطيل حسابك الحالي.');
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { isActive: dto.isActive },
      select: USER_SELECT,
    });

    if (!dto.isActive) {
      // Immediately revoke active refresh sessions when an account is deactivated.
      await this.prisma.refreshSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await this.auditService.record({
      actorUserId: actor.id,
      action: dto.isActive ? AuditAction.USER_ACTIVATED : AuditAction.USER_DEACTIVATED,
      entityType: 'User',
      entityId: updated.id,
      summary: dto.isActive
        ? `تفعيل حساب المستخدم ${updated.email}.`
        : `تعطيل حساب المستخدم ${updated.email} وإلغاء جلساته النشطة.`,
      ...meta,
    });

    return updated;
  }
}
