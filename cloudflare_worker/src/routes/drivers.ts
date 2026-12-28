import { and, desc, eq, inArray, like, or, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { hashPassword, requireAuth, requireRoles } from '../lib/auth';
import { recordAudit } from '../lib/audit';
import { badRequest, conflict, isUniqueConstraintError, notFound } from '../lib/errors';
import {
  ACTIVE_ORDER_STATUSES,
  ALL_DRIVER_EMPLOYMENT_STATUSES,
  type AppEnv,
  requestMeta,
} from '../lib/types';
import {
  assertEnum,
  assertString,
  assertUuid,
  optionalString,
  parsePagination,
  readJsonBody,
} from '../lib/validators';
import { drivers, orders } from '../db/schema';

export const driversRoutes = new Hono<AppEnv>();

driversRoutes.use('*', requireAuth);

driversRoutes.get('/', requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY'), async (c) => {
  const sp = new URL(c.req.url).searchParams;
  const { page, limit, offset } = parsePagination(sp);
  const search = sp.get('search')?.trim();
  const employmentStatus = sp.get('employmentStatus')?.trim();
  const isActiveParam = sp.get('isActive');

  const conditions = [];
  if (employmentStatus) conditions.push(eq(drivers.employmentStatus, employmentStatus));
  if (isActiveParam === 'true') conditions.push(eq(drivers.isActive, true));
  if (isActiveParam === 'false') conditions.push(eq(drivers.isActive, false));
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(or(like(drivers.fullName, pattern), like(drivers.phone, pattern)));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const db = drizzle(c.env.DB);

  const [rows, totalRows] = await Promise.all([
    db.select().from(drivers).where(whereClause).orderBy(desc(drivers.createdAt)).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(drivers).where(whereClause),
  ]);

  const ids = rows.map((d) => d.id);
  const [totalCounts, activeCounts] = ids.length
    ? await Promise.all([
        db
          .select({ driverId: orders.assignedDriverId, count: sql<number>`count(*)` })
          .from(orders)
          .where(inArray(orders.assignedDriverId, ids))
          .groupBy(orders.assignedDriverId),
        db
          .select({ driverId: orders.assignedDriverId, count: sql<number>`count(*)` })
          .from(orders)
          .where(and(inArray(orders.assignedDriverId, ids), inArray(orders.status, ACTIVE_ORDER_STATUSES)))
          .groupBy(orders.assignedDriverId),
      ])
    : [[], []];

  const totalMap = new Map(totalCounts.map((r) => [r.driverId, Number(r.count)]));
  const activeMap = new Map(activeCounts.map((r) => [r.driverId, Number(r.count)]));

  const items = rows.map((d) => ({
    id: d.id,
    fullName: d.fullName,
    phone: d.phone,
    isActive: d.isActive,
    employmentStatus: d.employmentStatus,
    notes: d.notes,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    workload: {
      totalOrders: totalMap.get(d.id) ?? 0,
      activeOrders: activeMap.get(d.id) ?? 0,
    },
  }));

  const total = Number(totalRows[0]?.count ?? 0);
  return c.json({
    items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

async function getDriverWithWorkload(d1: D1Database, id: string) {
  const db = drizzle(d1);
  const rows = await db.select().from(drivers).where(eq(drivers.id, id)).limit(1);
  if (!rows[0]) throw notFound('السائق غير موجود.');
  const d = rows[0];

  const [totalRow, activeRow, deliveredRow] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(orders).where(eq(orders.assignedDriverId, id)),
    db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(and(eq(orders.assignedDriverId, id), inArray(orders.status, ACTIVE_ORDER_STATUSES))),
    db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(and(eq(orders.assignedDriverId, id), eq(orders.status, 'DELIVERED'))),
  ]);

  return {
    id: d.id,
    fullName: d.fullName,
    phone: d.phone,
    isActive: d.isActive,
    employmentStatus: d.employmentStatus,
    notes: d.notes,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    workload: {
      totalOrders: Number(totalRow[0]?.count ?? 0),
      activeOrders: Number(activeRow[0]?.count ?? 0),
      deliveredOrders: Number(deliveredRow[0]?.count ?? 0),
    },
  };
}

driversRoutes.get('/:id', requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY'), async (c) => {
  return c.json(await getDriverWithWorkload(c.env.DB, assertUuid(c.req.param('id'))));
});

driversRoutes.post('/', requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER'), async (c) => {
  const actor = c.get('user');
  const body = await readJsonBody(c.req.raw);
  const fullName = assertString(body.fullName, 2, 'اسم السائق يجب أن يكون حرفين على الأقل.');
  const phone = assertString(body.phone, 6, 'رقم هاتف السائق غير صالح.');
  const employmentStatus = body.employmentStatus
    ? assertEnum(body.employmentStatus, ALL_DRIVER_EMPLOYMENT_STATUSES, 'الحالة الوظيفية غير صالحة.')
    : 'ACTIVE';
  const notes = optionalString(body.notes);
  const isActive = employmentStatus === 'ACTIVE';

  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const db = drizzle(c.env.DB);

  try {
    await db.insert(drivers).values({
      id,
      fullName,
      phone,
      employmentStatus,
      isActive,
      notes,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) throw conflict('رقم هاتف السائق مسجل مسبقاً.');
    throw err;
  }

  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: 'DRIVER_CREATED',
    entityType: 'Driver',
    entityId: id,
    summary: `إضافة سائق جديد: ${fullName} (${phone}).`,
    metadata: { employmentStatus },
    ...requestMeta(c.req.raw),
  });

  return c.json(await getDriverWithWorkload(c.env.DB, id), 201);
});

driversRoutes.patch('/:id', requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER'), async (c) => {
  const actor = c.get('user');
  const id = assertUuid(c.req.param('id'));
  const body = await readJsonBody(c.req.raw);
  const db = drizzle(c.env.DB);

  const existing = await db.select().from(drivers).where(eq(drivers.id, id)).limit(1);
  if (!existing[0]) throw notFound('السائق غير موجود.');

  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (body.fullName !== undefined) {
    updates.fullName = assertString(body.fullName, 2, 'اسم السائق يجب أن يكون حرفين على الأقل.');
  }
  if (body.phone !== undefined) {
    updates.phone = assertString(body.phone, 6, 'رقم هاتف السائق غير صالح.');
  }
  if (body.employmentStatus !== undefined) {
    const st = assertEnum(body.employmentStatus, ALL_DRIVER_EMPLOYMENT_STATUSES, 'الحالة الوظيفية غير صالحة.');
    updates.employmentStatus = st;
    if (st === 'INACTIVE') updates.isActive = false;
  }
  if (body.notes !== undefined) updates.notes = optionalString(body.notes);

  try {
    await db.update(drivers).set(updates).where(eq(drivers.id, id));
  } catch (err) {
    if (isUniqueConstraintError(err)) throw conflict('رقم هاتف السائق مسجل لسائق آخر.');
    throw err;
  }

  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: 'DRIVER_UPDATED',
    entityType: 'Driver',
    entityId: id,
    summary: `تحديث بيانات السائق: ${existing[0].fullName}.`,
    ...requestMeta(c.req.raw),
  });

  return c.json(await getDriverWithWorkload(c.env.DB, id));
});

driversRoutes.patch('/:id/status', requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER'), async (c) => {
  const actor = c.get('user');
  const id = assertUuid(c.req.param('id'));
  const body = await readJsonBody(c.req.raw);
  if (typeof body.isActive !== 'boolean') {
    throw badRequest('حالة التفعيل يجب أن تكون قيمة منطقية.');
  }

  const db = drizzle(c.env.DB);
  const existing = await db.select().from(drivers).where(eq(drivers.id, id)).limit(1);
  if (!existing[0]) throw notFound('السائق غير موجود.');

  await db
    .update(drivers)
    .set({
      isActive: body.isActive,
      employmentStatus: body.isActive
        ? existing[0].employmentStatus === 'INACTIVE'
          ? 'ACTIVE'
          : existing[0].employmentStatus
        : 'INACTIVE',
      updatedAt: new Date().toISOString(),
    })
    .where(eq(drivers.id, id));

  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: body.isActive ? 'DRIVER_ACTIVATED' : 'DRIVER_DEACTIVATED',
    entityType: 'Driver',
    entityId: id,
    summary: body.isActive
      ? `تفعيل حساب السائق: ${existing[0].fullName}.`
      : `تعطيل حساب السائق: ${existing[0].fullName}.`,
    ...requestMeta(c.req.raw),
  });

  return c.json(await getDriverWithWorkload(c.env.DB, id));
});

driversRoutes.patch('/:id/password', requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER'), async (c) => {
  const actor = c.get('user');
  const id = assertUuid(c.req.param('id'));
  const body = await readJsonBody(c.req.raw);
  const password = assertString(body.password, 8, 'كلمة مرور السائق يجب أن تكون 8 أحرف على الأقل.');

  const db = drizzle(c.env.DB);
  const existing = await db.select().from(drivers).where(eq(drivers.id, id)).limit(1);
  if (!existing[0]) throw notFound('السائق غير موجود.');

  const passwordHash = await hashPassword(password);
  await db
    .update(drivers)
    .set({ passwordHash, updatedAt: new Date().toISOString() })
    .where(eq(drivers.id, id));

  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: 'DRIVER_PASSWORD_SET',
    entityType: 'Driver',
    entityId: id,
    summary: `تعيين كلمة مرور تطبيق السائق: ${existing[0].fullName}.`,
    ...requestMeta(c.req.raw),
  });

  return c.json({ message: 'تم تعيين كلمة مرور السائق بنجاح.' });
});
