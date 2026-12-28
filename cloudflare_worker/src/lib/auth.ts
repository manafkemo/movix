import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import type { Context, MiddlewareHandler } from 'hono';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { drivers, roles, users } from '../db/schema';
import { forbidden, unauthorized } from './errors';
import type { AppEnv, AuthUser, DriverEmploymentStatus, RoleCode } from './types';

const encoder = new TextEncoder();

export interface JwtTokenPayload {
  sub: string;
  email?: string;
  phone?: string;
  role?: RoleCode;
  type: 'access' | 'refresh' | 'driver-access';
  sid?: string;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function parseDurationToSeconds(duration: string, fallbackSeconds: number): number {
  const match = /^(\d+)([smhd])$/.exec((duration || '').trim());
  if (!match) return fallbackSeconds;
  const value = Number(match[1]);
  const unit = match[2];
  const map: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return value * map[unit];
}

export async function signJwt(
  payload: JwtTokenPayload,
  secret: string,
  expiresIn: string,
): Promise<string> {
  const key = encoder.encode(secret);
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(key);
}

export async function verifyJwt(token: string, secret: string): Promise<JwtTokenPayload> {
  const key = encoder.encode(secret);
  const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
  return payload as unknown as JwtTokenPayload;
}

function getBearerToken(c: Context<AppEnv>): string | null {
  const header = c.req.header('Authorization');
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  return token.trim();
}

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getBearerToken(c);
  if (!token) throw unauthorized('يرجى تسجيل الدخول للمتابعة.');

  let payload: JwtTokenPayload;
  try {
    payload = await verifyJwt(token, c.env.JWT_ACCESS_SECRET);
  } catch {
    throw unauthorized('انتهت صلاحية الجلسة أو رمز الدخول غير صالح.');
  }

  if (payload.type !== 'access' || !payload.sub) {
    throw unauthorized('نوع الرمز غير صالح.');
  }

  const db = drizzle(c.env.DB);
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      phone: users.phone,
      isActive: users.isActive,
      roleCode: roles.code,
      roleNameAr: roles.nameAr,
      roleNameEn: roles.nameEn,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, payload.sub))
    .limit(1);

  const user = rows[0];
  if (!user || !user.isActive) {
    throw unauthorized('الحساب غير موجود أو تم تعطيله.');
  }

  c.set('user', {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    roleCode: user.roleCode as RoleCode,
    roleNameAr: user.roleNameAr,
    roleNameEn: user.roleNameEn,
    sessionId: payload.sid,
  } satisfies AuthUser);

  await next();
};

export function requireRoles(...allowedRoles: RoleCode[]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user || !allowedRoles.includes(user.roleCode)) {
      throw forbidden('ليس لديك صلاحية للوصول إلى هذا المورد.');
    }
    await next();
  };
}

export const requireDriverAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getBearerToken(c);
  if (!token) throw unauthorized('يرجى تسجيل الدخول بحساب السائق للمتابعة.');

  let payload: JwtTokenPayload;
  try {
    payload = await verifyJwt(token, c.env.JWT_ACCESS_SECRET);
  } catch {
    throw unauthorized('انتهت صلاحية جلسة السائق. يرجى تسجيل الدخول مرة أخرى.');
  }

  if (payload.type !== 'driver-access' || !payload.sub) {
    throw unauthorized('رمز الدخول غير مخصص لتطبيق السائق.');
  }

  const db = drizzle(c.env.DB);
  const rows = await db
    .select({
      id: drivers.id,
      fullName: drivers.fullName,
      phone: drivers.phone,
      isActive: drivers.isActive,
      employmentStatus: drivers.employmentStatus,
    })
    .from(drivers)
    .where(eq(drivers.id, payload.sub))
    .limit(1);

  const driver = rows[0];
  if (!driver || !driver.isActive) {
    throw unauthorized('حساب السائق غير موجود أو تم تعطيله.');
  }

  c.set('driver', {
    id: driver.id,
    fullName: driver.fullName,
    phone: driver.phone,
    employmentStatus: driver.employmentStatus as DriverEmploymentStatus,
  });

  await next();
};
