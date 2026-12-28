import { RoleCode } from '@prisma/client';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  roleCode: RoleCode;
  roleNameAr: string;
  roleNameEn: string;
  sessionId?: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: RoleCode;
  type: 'access' | 'refresh';
  sid?: string;
}
