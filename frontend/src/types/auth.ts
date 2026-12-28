export type RoleCode =
  | 'SUPER_ADMIN'
  | 'OPERATIONS_MANAGER'
  | 'ORDER_ENTRY'
  | 'ACCOUNTANT';

export type AuditAction =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'TOKEN_REFRESHED'
  | 'USER_CREATED'
  | 'USER_UPDATED'
  | 'ROLE_CHANGED'
  | 'USER_ACTIVATED'
  | 'USER_DEACTIVATED'
  | 'DRIVER_CREATED'
  | 'DRIVER_UPDATED'
  | 'DRIVER_ACTIVATED'
  | 'DRIVER_DEACTIVATED'
  | 'ORDER_CREATED'
  | 'ORDER_UPDATED'
  | 'ORDER_STATUS_CHANGED'
  | 'ORDER_ASSIGNED'
  | 'ORDER_REASSIGNED'
  | 'ORDER_UNASSIGNED'
  | 'SETTLEMENT_RECORDED'
  | 'SETTINGS_UPDATED'
  | 'DRIVER_LOGIN_SUCCESS'
  | 'DRIVER_LOGIN_FAILED'
  | 'DRIVER_PASSWORD_SET'
  | 'DRIVER_ORDER_STATUS_CHANGED';

export interface RoleSummary {
  id?: string;
  code: RoleCode;
  nameAr: string;
  nameEn: string;
  description?: string | null;
  _count?: {
    users: number;
  };
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt?: string;
  updatedAt?: string;
  role: RoleSummary;
}

export interface AuthResponse {
  user: UserProfile;
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface AuditLogItem {
  id: string;
  actorUserId: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  actor: {
    id: string;
    fullName: string;
    email: string;
    role: {
      code: RoleCode;
      nameAr: string;
    };
  } | null;
}

export interface ApiErrorShape {
  statusCode: number;
  error: string;
  message: string | string[];
  path?: string;
  timestamp?: string;
}
