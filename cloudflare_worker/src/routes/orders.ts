import { and, desc, eq, gte, inArray, like, lte, or, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { requireAuth, requireRoles } from '../lib/auth';
import { recordAudit } from '../lib/audit';
import { badRequest, forbidden, notFound } from '../lib/errors';
import {
  ACTIVE_ORDER_STATUSES,
  ALL_ORDER_STATUSES,
  ALL_PAYMENT_METHODS,
  ALL_PAYMENT_STATUSES,
  type AppEnv,
  type OrderStatus,
  generateOrderCode,
  requestMeta,
} from '../lib/types';
import {
  assertEnum,
  assertNonNegativeNumber,
  assertString,
  assertUuid,
  dateEndIso,
  dateStartIso,
  optionalString,
  parsePagination,
  readJsonBody,
} from '../lib/validators';
import { drivers, orders, roles, users } from '../db/schema';

export const ordersRoutes = new Hono<AppEnv>();

ordersRoutes.use('*', requireAuth);

async function fetchOrderWithRelations(d1: D1Database, id: string) {
  const db = drizzle(d1);
  const rows = await db
    .select({
      order: orders,
      driverId: drivers.id,
      driverName: drivers.fullName,
      driverPhone: drivers.phone,
      driverActive: drivers.isActive,
      driverEmploymentStatus: drivers.employmentStatus,
      creatorId: users.id,
      creatorName: users.fullName,
      creatorEmail: users.email,
      creatorRoleCode: roles.code,
      creatorRoleNameAr: roles.nameAr,
    })
    .from(orders)
    .leftJoin(drivers, eq(orders.assignedDriverId, drivers.id))
    .innerJoin(users, eq(orders.createdByUserId, users.id))
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(orders.id, id))
    .limit(1);

  const row = rows[0];
  if (!row) throw notFound('الطلب غير موجود.');

  return {
    ...row.order,
    deliveryFee: Number(row.order.deliveryFee),
    driverCommission: Number(row.order.driverCommission),
    companyCommission: Number(row.order.companyCommission),
    assignedDriver: row.driverId
      ? {
          id: row.driverId,
          fullName: row.driverName,
          phone: row.driverPhone,
          isActive: row.driverActive,
          employmentStatus: row.driverEmploymentStatus,
        }
      : null,
    createdBy: {
      id: row.creatorId,
      fullName: row.creatorName,
      email: row.creatorEmail,
      role: {
        code: row.creatorRoleCode,
        nameAr: row.creatorRoleNameAr,
      },
    },
  };
}

ordersRoutes.get('/stats', async (c) => {
  const db = drizzle(c.env.DB);
  const [statusRows, totalOrdersRow, totalDriversRow, activeDriversRow, busyRows] =
    await Promise.all([
      db.select({ status: orders.status, count: sql<number>`count(*)` }).from(orders).groupBy(orders.status),
      db.select({ count: sql<number>`count(*)` }).from(orders),
      db.select({ count: sql<number>`count(*)` }).from(drivers),
      db.select({ count: sql<number>`count(*)` }).from(drivers).where(eq(drivers.isActive, true)),
      db
        .select({ driverId: orders.assignedDriverId })
        .from(orders)
        .where(inArray(orders.status, ACTIVE_ORDER_STATUSES))
        .groupBy(orders.assignedDriverId),
    ]);

  const byStatus: Record<OrderStatus, number> = {
    NEW: 0,
    PENDING: 0,
    ASSIGNED: 0,
    ACCEPTED: 0,
    ON_THE_WAY_TO_PICKUP: 0,
    PICKED_UP: 0,
    ON_THE_WAY_TO_CUSTOMER: 0,
    ON_THE_WAY: 0,
    DELIVERED: 0,
    FAILED: 0,
    CANCELLED: 0,
    RETURNED: 0,
  };

  for (const row of statusRows) {
    byStatus[row.status as OrderStatus] = Number(row.count);
  }

  const inProgress = ACTIVE_ORDER_STATUSES.reduce((sum, st) => sum + byStatus[st], 0);
  const busyCount = busyRows.filter((r) => r.driverId !== null).length;

  return c.json({
    orders: {
      total: Number(totalOrdersRow[0]?.count ?? 0),
      new: byStatus.NEW,
      pending: byStatus.PENDING,
      inProgress,
      delivered: byStatus.DELIVERED,
      failed: byStatus.FAILED,
      cancelled: byStatus.CANCELLED,
      returned: byStatus.RETURNED,
      byStatus,
    },
    drivers: {
      total: Number(totalDriversRow[0]?.count ?? 0),
      active: Number(activeDriversRow[0]?.count ?? 0),
      withActiveOrders: busyCount,
    },
  });
});

ordersRoutes.get('/', async (c) => {
  const sp = new URL(c.req.url).searchParams;
  const { page, limit, offset } = parsePagination(sp);
  const search = sp.get('search')?.trim();
  const status = sp.get('status')?.trim();
  const driverId = sp.get('driverId')?.trim();
  const paymentStatus = sp.get('paymentStatus')?.trim();
  const dateFrom = sp.get('dateFrom')?.trim();
  const dateTo = sp.get('dateTo')?.trim();

  const conditions = [];
  if (status) conditions.push(eq(orders.status, status));
  if (driverId) conditions.push(eq(orders.assignedDriverId, driverId));
  if (paymentStatus) conditions.push(eq(orders.paymentStatus, paymentStatus));
  if (dateFrom) conditions.push(gte(orders.createdAt, dateStartIso(dateFrom)));
  if (dateTo) conditions.push(lte(orders.createdAt, dateEndIso(dateTo)));
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      or(
        like(orders.orderCode, pattern),
        like(orders.customerName, pattern),
        like(orders.customerPhone, pattern),
        like(orders.storeName, pattern),
        like(drivers.fullName, pattern),
      ),
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const db = drizzle(c.env.DB);

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        order: orders,
        driverId: drivers.id,
        driverName: drivers.fullName,
        driverPhone: drivers.phone,
        driverActive: drivers.isActive,
        driverEmploymentStatus: drivers.employmentStatus,
        creatorId: users.id,
        creatorName: users.fullName,
        creatorEmail: users.email,
        creatorRoleCode: roles.code,
        creatorRoleNameAr: roles.nameAr,
      })
      .from(orders)
      .leftJoin(drivers, eq(orders.assignedDriverId, drivers.id))
      .innerJoin(users, eq(orders.createdByUserId, users.id))
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(whereClause)
      .orderBy(desc(orders.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .leftJoin(drivers, eq(orders.assignedDriverId, drivers.id))
      .where(whereClause),
  ]);

  const total = Number(totalRows[0]?.count ?? 0);
  return c.json({
    items: rows.map((row) => ({
      ...row.order,
      deliveryFee: Number(row.order.deliveryFee),
      driverCommission: Number(row.order.driverCommission),
      companyCommission: Number(row.order.companyCommission),
      assignedDriver: row.driverId
        ? {
            id: row.driverId,
            fullName: row.driverName,
            phone: row.driverPhone,
            isActive: row.driverActive,
            employmentStatus: row.driverEmploymentStatus,
          }
        : null,
      createdBy: {
        id: row.creatorId,
        fullName: row.creatorName,
        email: row.creatorEmail,
        role: { code: row.creatorRoleCode, nameAr: row.creatorRoleNameAr },
      },
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

ordersRoutes.get('/:id', async (c) => {
  return c.json(await fetchOrderWithRelations(c.env.DB, assertUuid(c.req.param('id'))));
});

ordersRoutes.post('/', requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY'), async (c) => {
  const actor = c.get('user');
  const body = await readJsonBody(c.req.raw);

  const customerName = assertString(body.customerName, 2, 'اسم العميل يجب أن يكون حرفين على الأقل.');
  const customerPhone = assertString(body.customerPhone, 6, 'رقم هاتف العميل غير صالح.');
  const storeName = assertString(body.storeName, 2, 'اسم المتجر يجب أن يكون حرفين على الأقل.');
  const pickupAddress = assertString(body.pickupAddress, 3, 'عنوان الاستلام مطلوب.');
  const deliveryAddress = assertString(body.deliveryAddress, 3, 'عنوان التوصيل مطلوب.');
  const category = assertString(body.category, 2, 'فئة الطلب مطلوبة.');
  const deliveryFee = assertNonNegativeNumber(body.deliveryFee, 'رسوم التوصيل غير صالحة.');
  const driverCommission = assertNonNegativeNumber(body.driverCommission, 'عمولة السائق غير صالحة.');
  const companyCommission = assertNonNegativeNumber(body.companyCommission, 'عمولة الشركة غير صالحة.');

  if (driverCommission + companyCommission > deliveryFee + 0.001) {
    throw badRequest('مجموع عمولة السائق وعمولة الشركة لا يمكن أن يتجاوز رسوم التوصيل.');
  }

  const paymentMethod = body.paymentMethod
    ? assertEnum(body.paymentMethod, ALL_PAYMENT_METHODS, 'طريقة الدفع غير صالحة.')
    : 'CASH_ON_DELIVERY';
  const paymentStatus = body.paymentStatus
    ? assertEnum(body.paymentStatus, ALL_PAYMENT_STATUSES, 'حالة الدفع غير صالحة.')
    : 'PENDING';

  const db = drizzle(c.env.DB);
  let assignedDriverId: string | null = null;
  let initialStatus: OrderStatus = 'NEW';
  let assignedAt: string | null = null;

  if (body.assignedDriverId) {
    if (actor.roleCode === 'ORDER_ENTRY') {
      throw forbidden('تعيين السائقين متاح للمدير الأعلى ومدير العمليات فقط.');
    }
    const driverId = assertUuid(String(body.assignedDriverId), 'معرّف السائق');
    const drv = await db.select().from(drivers).where(eq(drivers.id, driverId)).limit(1);
    if (!drv[0] || !drv[0].isActive) {
      throw badRequest('السائق المحدد غير موجود أو غير نشط.');
    }
    assignedDriverId = driverId;
    initialStatus = 'ASSIGNED';
    assignedAt = new Date().toISOString();
  }

  const id = crypto.randomUUID();
  const orderCode = generateOrderCode();
  const nowIso = new Date().toISOString();

  await db.insert(orders).values({
    id,
    orderCode,
    customerName,
    customerPhone,
    customerNotes: optionalString(body.customerNotes),
    storeName,
    storePhone: optionalString(body.storePhone),
    pickupAddress,
    deliveryAddress,
    deliveryInstructions: optionalString(body.deliveryInstructions),
    category,
    deliveryFee,
    driverCommission,
    companyCommission,
    paymentMethod,
    paymentStatus,
    status: initialStatus,
    assignedDriverId,
    createdByUserId: actor.id,
    assignedAt,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: 'ORDER_CREATED',
    entityType: 'Order',
    entityId: id,
    summary: `تسجيل طلب جديد يدوياً: ${orderCode} (${customerName}).`,
    metadata: { orderCode, storeName, assignedDriverId },
    ...requestMeta(c.req.raw),
  });

  return c.json(await fetchOrderWithRelations(c.env.DB, id), 201);
});

ordersRoutes.patch('/:id', requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY'), async (c) => {
  const actor = c.get('user');
  const id = assertUuid(c.req.param('id'));
  const body = await readJsonBody(c.req.raw);
  const db = drizzle(c.env.DB);

  const existingRows = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!existingRows[0]) throw notFound('الطلب غير موجود.');
  const existing = existingRows[0];

  const nextFee =
    body.deliveryFee !== undefined
      ? assertNonNegativeNumber(body.deliveryFee, 'رسوم التوصيل غير صالحة.')
      : existing.deliveryFee;
  const nextDriverComm =
    body.driverCommission !== undefined
      ? assertNonNegativeNumber(body.driverCommission, 'عمولة السائق غير صالحة.')
      : existing.driverCommission;
  const nextCompanyComm =
    body.companyCommission !== undefined
      ? assertNonNegativeNumber(body.companyCommission, 'عمولة الشركة غير صالحة.')
      : existing.companyCommission;

  if (nextDriverComm + nextCompanyComm > nextFee + 0.001) {
    throw badRequest('مجموع عمولة السائق وعمولة الشركة لا يمكن أن يتجاوز رسوم التوصيل.');
  }

  const updates: Record<string, unknown> = {
    deliveryFee: nextFee,
    driverCommission: nextDriverComm,
    companyCommission: nextCompanyComm,
    updatedAt: new Date().toISOString(),
  };

  if (body.customerName !== undefined) updates.customerName = assertString(body.customerName, 2, 'اسم العميل غير صالح.');
  if (body.customerPhone !== undefined) updates.customerPhone = assertString(body.customerPhone, 6, 'هاتف العميل غير صالح.');
  if (body.customerNotes !== undefined) updates.customerNotes = optionalString(body.customerNotes);
  if (body.storeName !== undefined) updates.storeName = assertString(body.storeName, 2, 'اسم المتجر غير صالح.');
  if (body.storePhone !== undefined) updates.storePhone = optionalString(body.storePhone);
  if (body.pickupAddress !== undefined) updates.pickupAddress = assertString(body.pickupAddress, 3, 'عنوان الاستلام مطلوب.');
  if (body.deliveryAddress !== undefined) updates.deliveryAddress = assertString(body.deliveryAddress, 3, 'عنوان التوصيل مطلوب.');
  if (body.deliveryInstructions !== undefined) updates.deliveryInstructions = optionalString(body.deliveryInstructions);
  if (body.category !== undefined) updates.category = assertString(body.category, 2, 'فئة الطلب مطلوبة.');
  if (body.paymentMethod !== undefined) updates.paymentMethod = assertEnum(body.paymentMethod, ALL_PAYMENT_METHODS, 'طريقة الدفع غير صالحة.');
  if (body.paymentStatus !== undefined) updates.paymentStatus = assertEnum(body.paymentStatus, ALL_PAYMENT_STATUSES, 'حالة الدفع غير صالحة.');

  await db.update(orders).set(updates).where(eq(orders.id, id));
  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: 'ORDER_UPDATED',
    entityType: 'Order',
    entityId: id,
    summary: `تحديث بيانات الطلب ${existing.orderCode}.`,
    ...requestMeta(c.req.raw),
  });

  return c.json(await fetchOrderWithRelations(c.env.DB, id));
});

ordersRoutes.patch('/:id/status', requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY'), async (c) => {
  const actor = c.get('user');
  const id = assertUuid(c.req.param('id'));
  const body = await readJsonBody(c.req.raw);
  const nextStatus = assertEnum(body.status, ALL_ORDER_STATUSES, 'حالة الطلب غير صالحة.');

  const db = drizzle(c.env.DB);
  const existingRows = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!existingRows[0]) throw notFound('الطلب غير موجود.');
  const existing = existingRows[0];

  if (existing.status === nextStatus) {
    return c.json(await fetchOrderWithRelations(c.env.DB, id));
  }

  if (actor.roleCode === 'ORDER_ENTRY' && nextStatus !== 'PENDING' && nextStatus !== 'CANCELLED') {
    throw forbidden('يمكن لموظف إدخال الطلبات تحويل الطلب إلى قيد الانتظار أو ملغى فقط.');
  }

  if (ACTIVE_ORDER_STATUSES.includes(nextStatus) && !existing.assignedDriverId) {
    throw badRequest('يجب تعيين سائق للطلب قبل نقله إلى هذه الحالة.');
  }

  const nowIso = new Date().toISOString();
  await db
    .update(orders)
    .set({
      status: nextStatus,
      deliveredAt: nextStatus === 'DELIVERED' ? nowIso : existing.deliveredAt,
      updatedAt: nowIso,
    })
    .where(eq(orders.id, id));

  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: 'ORDER_STATUS_CHANGED',
    entityType: 'Order',
    entityId: id,
    summary: `تغيير حالة الطلب ${existing.orderCode} من ${existing.status} إلى ${nextStatus}.`,
    metadata: { orderCode: existing.orderCode, previousStatus: existing.status, nextStatus },
    ...requestMeta(c.req.raw),
  });

  return c.json(await fetchOrderWithRelations(c.env.DB, id));
});

ordersRoutes.patch('/:id/assign', requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER'), async (c) => {
  const actor = c.get('user');
  const id = assertUuid(c.req.param('id'));
  const body = await readJsonBody(c.req.raw);
  const db = drizzle(c.env.DB);

  const existingRows = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!existingRows[0]) throw notFound('الطلب غير موجود.');
  const existing = existingRows[0];

  if (['DELIVERED', 'CANCELLED', 'RETURNED'].includes(existing.status)) {
    throw badRequest('لا يمكن تعديل السائق لطلب منتهٍ أو ملغى أو مرتجع.');
  }

  const nowIso = new Date().toISOString();
  if (!body.driverId) {
    await db
      .update(orders)
      .set({
        assignedDriverId: null,
        assignedAt: null,
        status: existing.status === 'ASSIGNED' ? 'PENDING' : existing.status,
        updatedAt: nowIso,
      })
      .where(eq(orders.id, id));

    await recordAudit(c.env.DB, {
      actorUserId: actor.id,
      action: 'ORDER_UNASSIGNED',
      entityType: 'Order',
      entityId: id,
      summary: `إلغاء تعيين السائق للطلب ${existing.orderCode}.`,
      ...requestMeta(c.req.raw),
    });

    return c.json(await fetchOrderWithRelations(c.env.DB, id));
  }

  const driverId = assertUuid(String(body.driverId), 'معرّف السائق');
  const drv = await db.select().from(drivers).where(eq(drivers.id, driverId)).limit(1);
  if (!drv[0] || !drv[0].isActive) {
    throw badRequest('السائق المحدد غير موجود أو غير نشط.');
  }

  const isReassignment = Boolean(existing.assignedDriverId) && existing.assignedDriverId !== driverId;
  await db
    .update(orders)
    .set({
      assignedDriverId: driverId,
      assignedAt: nowIso,
      status: existing.status === 'NEW' || existing.status === 'PENDING' ? 'ASSIGNED' : existing.status,
      updatedAt: nowIso,
    })
    .where(eq(orders.id, id));

  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: isReassignment ? 'ORDER_REASSIGNED' : 'ORDER_ASSIGNED',
    entityType: 'Order',
    entityId: id,
    summary: isReassignment
      ? `إعادة تعيين الطلب ${existing.orderCode} إلى السائق ${drv[0].fullName}.`
      : `تعيين الطلب ${existing.orderCode} إلى السائق ${drv[0].fullName}.`,
    metadata: { driverId, previousDriverId: existing.assignedDriverId },
    ...requestMeta(c.req.raw),
  });

  return c.json(await fetchOrderWithRelations(c.env.DB, id));
});
