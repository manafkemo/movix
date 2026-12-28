import { BadRequestException, Injectable } from '@nestjs/common';
import { AuditAction, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/types/auth-user.type';
import { RequestMeta } from '../common/utils/request-meta.util';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateSystemSettingsDto } from './settings.dto';

const DEFAULT_KEY = 'default';

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private serialize(row: {
    id: string;
    key: string;
    currency: string;
    defaultDeliveryFee: Prisma.Decimal;
    defaultDriverCommission: Prisma.Decimal;
    defaultCompanyCommission: Prisma.Decimal;
    updatedAt: Date;
    updatedBy?: { id: string; fullName: string; email: string } | null;
  }) {
    return {
      id: row.id,
      key: row.key,
      currency: row.currency,
      defaultDeliveryFee: Number(row.defaultDeliveryFee),
      defaultDriverCommission: Number(row.defaultDriverCommission),
      defaultCompanyCommission: Number(row.defaultCompanyCommission),
      updatedAt: row.updatedAt,
      updatedBy: row.updatedBy ?? null,
    };
  }

  async getSettings() {
    const existing = await this.prisma.systemSetting.findUnique({
      where: { key: DEFAULT_KEY },
      include: {
        updatedBy: { select: { id: true, fullName: true, email: true } },
      },
    });

    if (existing) {
      return this.serialize(existing);
    }

    const created = await this.prisma.systemSetting.create({
      data: {
        key: DEFAULT_KEY,
        currency: 'YER',
        defaultDeliveryFee: new Prisma.Decimal('1000.00'),
        defaultDriverCommission: new Prisma.Decimal('700.00'),
        defaultCompanyCommission: new Prisma.Decimal('300.00'),
      },
      include: {
        updatedBy: { select: { id: true, fullName: true, email: true } },
      },
    });

    return this.serialize(created);
  }

  async updateSettings(dto: UpdateSystemSettingsDto, actor: AuthUser, meta: RequestMeta) {
    const current = await this.getSettings();

    const nextCurrency = (dto.currency ?? current.currency).trim().toUpperCase();
    const nextFee = dto.defaultDeliveryFee ?? current.defaultDeliveryFee;
    const nextDriverComm = dto.defaultDriverCommission ?? current.defaultDriverCommission;
    const nextCompanyComm = dto.defaultCompanyCommission ?? current.defaultCompanyCommission;

    if (nextDriverComm + nextCompanyComm > nextFee + 0.001) {
      throw new BadRequestException(
        'مجموع عمولة السائق وعمولة الشركة الافتراضيتين لا يمكن أن يتجاوز رسوم التوصيل.',
      );
    }

    const updated = await this.prisma.systemSetting.upsert({
      where: { key: DEFAULT_KEY },
      update: {
        currency: nextCurrency,
        defaultDeliveryFee: new Prisma.Decimal(nextFee.toFixed(2)),
        defaultDriverCommission: new Prisma.Decimal(nextDriverComm.toFixed(2)),
        defaultCompanyCommission: new Prisma.Decimal(nextCompanyComm.toFixed(2)),
        updatedByUserId: actor.id,
      },
      create: {
        key: DEFAULT_KEY,
        currency: nextCurrency,
        defaultDeliveryFee: new Prisma.Decimal(nextFee.toFixed(2)),
        defaultDriverCommission: new Prisma.Decimal(nextDriverComm.toFixed(2)),
        defaultCompanyCommission: new Prisma.Decimal(nextCompanyComm.toFixed(2)),
        updatedByUserId: actor.id,
      },
      include: {
        updatedBy: { select: { id: true, fullName: true, email: true } },
      },
    });

    await this.auditService.record({
      actorUserId: actor.id,
      action: AuditAction.SETTINGS_UPDATED,
      entityType: 'SystemSetting',
      entityId: updated.id,
      summary: `تحديث إعدادات العمولات الافتراضية (${nextFee} ${nextCurrency}).`,
      metadata: {
        currency: nextCurrency,
        defaultDeliveryFee: nextFee,
        defaultDriverCommission: nextDriverComm,
        defaultCompanyCommission: nextCompanyComm,
      },
      ...meta,
    });

    return this.serialize(updated);
  }
}
