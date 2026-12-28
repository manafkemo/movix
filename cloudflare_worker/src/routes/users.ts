import { and, asc, desc, eq, isNull, like, or, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { hashPassword, requireAuth, requireRoles } from '../lib/auth';
import { recordAudit } from '../lib/audit';
import { badRequest, conflict, isUniqueConstraintError, notFound } from '../lib/errors';
import { ALL_ROLE_CODES, type AppEnv, requestMeta } from '../lib/types';
import {
  assertEmail,
  assertEnum,
  assertString,
  assertUuid,
  optionalString,
  parsePagination,
  readJsonBody,
} from '../lib/validators';
import { auditLogs, refreshSessions, roles, users } from '../db/schema';

export const rolesRoutes = new Hono<AppEnv>();
export const usersRoutes = new Hono<AppEnv>();
export const auditRoutes = new Hono<AppEnv>();

rolesRoutes.use('*', requireAuth, requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER'));
rolesRoutes.get('/', async (c) => {
  const db = drizzle(c.env.DB);
  const roleRows = await db.select().from(roles).orderBy(asc(roles.createdAt));
  const counts = await db
    .select({ roleId: users.roleId, count: sql<number>`count(*)` })
    .from(users)
    .groupBy(users.roleId);
  const countMap = new Map(counts.map((r) => [r.roleId, Number(r.count)]));

  return c.json(
    roleRows.map((r) => ({
      id: r.id,
      code: r.code,
      nameAr: r.nameAr,
      nameEn: r.nameEn,
      description: r.description,
      _count: { users: countMap.get(r.id) ?? 0 },
    })),
  );
});

usersRoutes.use('*', requireAuth, requireRoles('SUPER_ADMIN'));

function mapUserRow(row: {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  roleId: string;
  roleCode: string;
  roleNameAr: string;
  roleNameEn: string;
}) {
  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    isActive: row.isActive,
    lastLoginAt: row.lastLoginAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    role: {
      id: row.roleId,
      code: row.roleCode,
      nameAr: row.roleNameAr,
      nameEn: row.roleNameEn,
    },
  };
}

usersRoutes.get('/', async (c) => {
  const sp = new URL(c.req.url).searchParams;
  const { page, limit, offset } = parsePagination(sp);
  const search = sp.get('search')?.trim();
  const roleCode = sp.get('roleCode')?.trim();
  const isActiveParam = sp.get('isActive');

  const conditions = [];
  if (roleCode) conditions.push(eq(roles.code, roleCode));
  if (isActiveParam === 'true') conditions.push(eq(users.isActive, true));
  if (isActiveParam === 'false') conditions.push(eq(users.isActive, false));
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(or(like(users.fullName, pattern), like(users.email, pattern), like(users.phone, pattern)));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const db = drizzle(c.env.DB);

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        isActive: users.isActive,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        roleId: roles.id,
        roleCode: roles.code,
        roleNameAr: roles.nameAr,
        roleNameEn: roles.nameEn,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(whereClause)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(whereClause),
  ]);

  const total = Number(totalRows[0]?.count ?? 0);
  return c.json({
    items: rows.map(mapUserRow),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

usersRoutes.get('/:id', async (c) => {
  const id = assertUuid(c.req.param('id'));
  const db = drizzle(c.env.DB);
  const rows = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      roleId: roles.id,
      roleCode: roles.code,
      roleNameAr: roles.nameAr,
      roleNameEn: roles.nameEn,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, id))
    .limit(1);

  if (!rows[0]) throw notFound('المستخدم غير موجود.');
  return c.json(mapUserRow(rows[0]));
});

usersRoutes.post('/', async (c) => {
  const actor = c.get('user');
  const body = await readJsonBody(c.req.raw);
  const fullName = assertString(body.fullName, 2, 'الاسم الكامل يجب أن يكون حرفين على الأقل.');
  const email = assertEmail(body.email);
  const phone = optionalString(body.phone);
  const password = assertString(body.password, 10, 'كلمة المرور يجب أن تكون 10 أحرف على الأقل.');
  const roleCode = assertEnum(body.roleCode, ALL_ROLE_CODES, 'الدور الوظيفي غير صالح.');

  const db = drizzle(c.env.DB);
  const roleRows = await db.select().from(roles).where(eq(roles.code, roleCode)).limit(1);
  if (!roleRows[0]) throw badRequest('الدور الوظيفي غير موجود.');

  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const passwordHash = await hashPassword(password);

  try {
    await db.insert(users).values({
      id,
      fullName,
      email,
      phone,
      passwordHash,
      isActive: true,
      roleId: roleRows[0].id,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw conflict('البريد الإلكتروني أو رقم الهاتف مستخدم مسبقاً.');
    }
    throw err;
  }

  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: 'USER_CREATED',
    entityType: 'User',
    entityId: id,
    summary: `إنشاء حساب موظف جديد: ${email} (${roleRows[0].nameAr}).`,
    metadata: { roleCode, email },
    ...requestMeta(c.req.raw),
  });

  return c.json(
    mapUserRow({
      id,
      fullName,
      email,
      phone,
      isActive: true,
      lastLoginAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      roleId: roleRows[0].id,
      roleCode: roleRows[0].code,
      roleNameAr: roleRows[0].nameAr,
      roleNameEn: roleRows[0].nameEn,
    }),
    201,
  );
});

usersRoutes.patch('/:id', async (c) => {
  const actor = c.get('user');
  const id = assertUuid(c.req.param('id'));
  const body = await readJsonBody(c.req.raw);
  const db = drizzle(c.env.DB);

  const existingRows = await db
    .select({ id: users.id, email: users.email, roleId: users.roleId, roleCode: roles.code })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, id))
    .limit(1);
  if (!existingRows[0]) throw notFound('المستخدم غير موجود.');

  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (body.fullName !== undefined) {
    updates.fullName = assertString(body.fullName, 2, 'الاسم الكامل يجب أن يكون حرفين على الأقل.');
  }
  if (body.phone !== undefined) updates.phone = optionalString(body.phone);

  let roleChanged = false;
  let nextRoleCode = existingRows[0].roleCode;
  if (body.roleCode !== undefined) {
    const code = assertEnum(body.roleCode, ALL_ROLE_CODES, 'الدور الوظيفي غير صالح.');
    if (code !== existingRows[0].roleCode) {
      if (id === actor.id) throw badRequest('لا يمكنك تغيير دورك الوظيفي بنفسك.');
      const nextRole = await db.select().from(roles).where(eq(roles.code, code)).limit(1);
      if (!nextRole[0]) throw badRequest('الدور الوظيفي غير موجود.');
      updates.roleId = nextRole[0].id;
      roleChanged = true;
      nextRoleCode = code;
    }
  }

  await db.update(users).set(updates).where(eq(users.id, id));
  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: roleChanged ? 'ROLE_CHANGED' : 'USER_UPDATED',
    entityType: 'User',
    entityId: id,
    summary: roleChanged
      ? `تغيير دور المستخدم ${existingRows[0].email} إلى ${nextRoleCode}.`
      : `تحديث بيانات المستخدم ${existingRows[0].email}.`,
    ...requestMeta(c.req.raw),
  });

  const updated = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      roleId: roles.id,
      roleCode: roles.code,
      roleNameAr: roles.nameAr,
      roleNameEn: roles.nameEn,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, id))
    .limit(1);
  return c.json(mapUserRow(updated[0]));
});

usersRoutes.patch('/:id/status', async (c) => {
  const actor = c.get('user');
  const id = assertUuid(c.req.param('id'));
  const body = await readJsonBody(c.req.raw);
  if (typeof body.isActive !== 'boolean') {
    throw badRequest('حالة الحساب يجب أن تكون قيمة منطقية.');
  }
  if (id === actor.id && !body.isActive) {
    throw badRequest('لا يمكنك تعطيل حسابك الحالي.');
  }

  const db = drizzle(c.env.DB);
  const existing = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!existing[0]) throw notFound('المستخدم غير موجود.');

  const nowIso = new Date().toISOString();
  await db.update(users).set({ isActive: body.isActive, updatedAt: nowIso }).where(eq(users.id, id));
  if (!body.isActive) {
    await db
      .update(refreshSessions)
      .set({ revokedAt: nowIso })
      .where(and(eq(refreshSessions.userId, id), isNull(refreshSessions.revokedAt)));
  }

  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: body.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'User',
    entityId: id,
    summary: body.isActive
      ? `تفعيل حساب المستخدم ${existing[0].email}.`
      : `تعطيل حساب المستخدم ${existing[0].email} وإلغاء جلساته.`,
    ...requestMeta(c.req.raw),
  });

  const updated = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      roleId: roles.id,
      roleCode: roles.code,
      roleNameAr: roles.nameAr,
      roleNameEn: roles.nameEn,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, id))
    .limit(1);
  return c.json(mapUserRow(updated[0]));
});

auditRoutes.use('*', requireAuth, requireRoles('SUPER_ADMIN'));
auditRoutes.get('/', async (c) => {
  const sp = new URL(c.req.url).searchParams;
  const { page, limit, offset } = parsePagination(sp);
  const action = sp.get('action')?.trim();
  const entityType = sp.get('entityType')?.trim();
  const actorUserId = sp.get('actorUserId')?.trim();

  const conditions = [];
  if (action) conditions.push(eq(auditLogs.action, action));
  if (entityType) conditions.push(eq(auditLogs.entityType, entityType));
  if (actorUserId) conditions.push(eq(auditLogs.actorUserId, actorUserId));
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const db = drizzle(c.env.DB);

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: auditLogs.id,
        actorUserId: auditLogs.actorUserId,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        summary: auditLogs.summary,
        metadata: auditLogs.metadata,
        ipAddress: auditLogs.ipAddress,
        userAgent: auditLogs.userAgent,
        createdAt: auditLogs.createdAt,
        actorFullName: users.fullName,
        actorEmail: users.email,
        actorRoleCode: roles.code,
        actorRoleNameAr: roles.nameAr,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorUserId, users.id))
      .leftJoin(roles, eq(users.roleId, roles.id))
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(auditLogs).where(whereClause),
  ]);

  const total = Number(totalRows[0]?.count ?? 0);
  return c.json({
    items: rows.map((r) => ({
      id: r.id,
      actorUserId: r.actorUserId,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      summary: r.summary,
      metadata: r.metadata ? JSON.parse(r.metadata) : null,
      ipAddress: r.ipAddress,
      userAgent: r.userAgent,
      createdAt: r.createdAt,
      actor: r.actorEmail
        ? {
            id: r.actorUserId,
            fullName: r.actorFullName,
            email: r.actorEmail,
            role: { code: r.actorRoleCode, nameAr: r.actorRoleNameAr },
          }
        : null,
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});
