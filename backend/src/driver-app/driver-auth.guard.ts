import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class DriverAuthGuard extends AuthGuard('driver-jwt') {
  handleRequest<TUser = unknown>(err: unknown, user: TUser): TUser {
    if (err || !user) {
      throw err || new UnauthorizedException('يرجى تسجيل الدخول بحساب السائق للمتابعة.');
    }
    return user;
  }
}
