import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';

export interface DriverJwtPayload {
  sub: string;
  phone: string;
  type: 'driver-access';
}

export interface AuthenticatedDriver {
  id: string;
  fullName: string;
  phone: string;
  employmentStatus: string;
}

@Injectable()
export class DriverJwtStrategy extends PassportStrategy(Strategy, 'driver-jwt') {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: DriverJwtPayload): Promise<AuthenticatedDriver> {
    if (payload.type !== 'driver-access') {
      throw new UnauthorizedException('رمز الدخول غير مخصص لتطبيق السائق.');
    }

    const driver = await this.prisma.driver.findUnique({
      where: { id: payload.sub },
    });

    if (!driver || !driver.isActive) {
      throw new UnauthorizedException('حساب السائق غير موجود أو تم تعطيله.');
    }

    return {
      id: driver.id,
      fullName: driver.fullName,
      phone: driver.phone,
      employmentStatus: driver.employmentStatus,
    };
  }
}
