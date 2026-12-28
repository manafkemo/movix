import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuditAction } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { AuthUser, JwtPayload } from '../common/types/auth-user.type';
import { RequestMeta } from '../common/utils/request-meta.util';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { LogoutDto, RefreshTokenDto } from './dto/token.dto';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function parseDurationToMs(duration: string): number {
  const match = /^(\d+)([smhd])$/.exec(duration.trim());
  if (!match) {
    return 7 * 24 * 60 * 60 * 1000;
  }
  const value = Number(match[1]);
  const unit = match[2];
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * multipliers[unit];
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  private buildPublicUser(user: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    isActive: boolean;
    lastLoginAt: Date | null;
    role: { code: AuthUser['roleCode']; nameAr: string; nameEn: string };
  }) {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      role: {
        code: user.role.code,
        nameAr: user.role.nameAr,
        nameEn: user.role.nameEn,
      },
    };
  }

  private async issueTokens(
    user: { id: string; email: string; role: { code: AuthUser['roleCode'] } },
    meta: RequestMeta,
  ) {
    const sessionId = randomUUID();
    const accessSecret = this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');
    const refreshSecret = this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
    const accessTtl = this.configService.get<string>('JWT_ACCESS_TTL', '15m');
    const refreshTtl = this.configService.get<string>('JWT_REFRESH_TTL', '7d');

    const accessPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role.code,
      type: 'access',
      sid: sessionId,
    };

    const refreshPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role.code,
      type: 'refresh',
      sid: sessionId,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, { secret: accessSecret, expiresIn: accessTtl }),
      this.jwtService.signAsync(refreshPayload, { secret: refreshSecret, expiresIn: refreshTtl }),
    ]);

    const expiresAt = new Date(Date.now() + parseDurationToMs(refreshTtl));

    await this.prisma.refreshSession.create({
      data: {
        id: sessionId,
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: accessTtl,
    };
  }

  async login(dto: LoginDto, meta: RequestMeta) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });

    if (!user) {
      await this.auditService.record({
        action: AuditAction.LOGIN_FAILED,
        entityType: 'Auth',
        summary: 'محاولة تسجيل دخول فاشلة (بريد إلكتروني غير مسجل).',
        metadata: { email },
        ...meta,
      });
      throw new UnauthorizedException('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
    }

    if (!user.isActive) {
      await this.auditService.record({
        actorUserId: user.id,
        action: AuditAction.LOGIN_FAILED,
        entityType: 'Auth',
        entityId: user.id,
        summary: 'محاولة تسجيل دخول لحساب معطل.',
        metadata: { email },
        ...meta,
      });
      throw new UnauthorizedException('هذا الحساب معطّل. يرجى التواصل مع المدير الأعلى.');
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      await this.auditService.record({
        actorUserId: user.id,
        action: AuditAction.LOGIN_FAILED,
        entityType: 'Auth',
        entityId: user.id,
        summary: 'محاولة تسجيل دخول فاشلة (كلمة مرور غير صحيحة).',
        metadata: { email },
        ...meta,
      });
      throw new UnauthorizedException('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
      include: { role: true },
    });

    const tokens = await this.issueTokens(updatedUser, meta);

    await this.auditService.record({
      actorUserId: updatedUser.id,
      action: AuditAction.LOGIN_SUCCESS,
      entityType: 'Auth',
      entityId: updatedUser.id,
      summary: `تسجيل دخول ناجح للمستخدم ${updatedUser.email}.`,
      metadata: { role: updatedUser.role.code },
      ...meta,
    });

    return {
      user: this.buildPublicUser(updatedUser),
      ...tokens,
    };
  }

  async refresh(dto: RefreshTokenDto, meta: RequestMeta) {
    const refreshSecret = this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
    let payload: JwtPayload;

    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(dto.refreshToken, {
        secret: refreshSecret,
      });
    } catch {
      throw new UnauthorizedException('انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.');
    }

    if (payload.type !== 'refresh' || !payload.sid) {
      throw new UnauthorizedException('رمز التحديث غير صالح.');
    }

    const session = await this.prisma.refreshSession.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          include: { role: true },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= Date.now() ||
      session.tokenHash !== hashToken(dto.refreshToken) ||
      !session.user.isActive
    ) {
      throw new UnauthorizedException('الجلسة غير صالحة أو تم إلغاؤها.');
    }

    // Rotate refresh token: revoke the old session before issuing a new one.
    await this.prisma.refreshSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await this.issueTokens(session.user, meta);

    await this.auditService.record({
      actorUserId: session.user.id,
      action: AuditAction.TOKEN_REFRESHED,
      entityType: 'Auth',
      entityId: session.id,
      summary: 'تجديد جلسة الدخول (Refresh Token).',
      ...meta,
    });

    return {
      user: this.buildPublicUser(session.user),
      ...tokens,
    };
  }

  async logout(user: AuthUser, dto: LogoutDto, meta: RequestMeta) {
    if (dto.allSessions) {
      await this.prisma.refreshSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    } else if (dto.refreshToken) {
      await this.prisma.refreshSession.updateMany({
        where: {
          userId: user.id,
          tokenHash: hashToken(dto.refreshToken),
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
    } else if (user.sessionId) {
      await this.prisma.refreshSession.updateMany({
        where: { id: user.sessionId, userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await this.auditService.record({
      actorUserId: user.id,
      action: AuditAction.LOGOUT,
      entityType: 'Auth',
      entityId: user.id,
      summary: dto.allSessions
        ? `تسجيل خروج من جميع الجلسات للمستخدم ${user.email}.`
        : `تسجيل خروج للمستخدم ${user.email}.`,
      ...meta,
    });

    return { message: 'تم تسجيل الخروج بنجاح.' };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { role: true },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('الحساب غير موجود أو معطّل.');
    }

    return this.buildPublicUser(user);
  }
}
