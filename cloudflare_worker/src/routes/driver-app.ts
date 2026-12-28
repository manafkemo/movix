import { and, desc, eq, gte, like, lte, or, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { requireDriverAuth, signJwt, verifyPassword } from '../lib/auth';
import { recordAudit } from '../lib/audit';
import { notFound, unauthorized } from '../lib/errors';
import {
  ACTIVE_ORDER_STATUSES,
  DRIVER_ALLOWED_STATUSES,
  type AppEnv,
  requestMeta,
  roundMoney,
} from '../lib/types';
import {
  assertEnum,
  assertString,
  assertUuid,
  dateEndIso,
  dateStartIso,
  parsePagination,
  readJsonBody,
} from '../lib/validators';
import { drivers, driverSettlements, orders } from '../db/schema';
import { getDefaultSettings } from './settings';

export const driverAppRoutes = new Hono<AppEnv>();

driverAppRoutes.post('/auth/login', async (c) => {
  const body = await readJsonBody(c.req.raw);
  const phone = assertString(body.phone, 6, 'رقم الهاتف غير صالح.');
  const password = assertString(body.password, 8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
  const meta = requestMeta(c.req.raw);
  const db = drizzle(c.env.DB);

  const rows = await db.select().from(drivers).where(eq(drivers.phone, phone)).limit(1);
  const driver = rows[0];
  if (!driver || !driver.passwordHash) {
    await recordAudit(c.env.DB, {
      action: 'DRIVER_LOGIN_FAILED',
      entityType: 'DriverAuth',
      summary: 'محاولة دخول فاشلة لتطبيق السائق (رقم غير مسجل أو بدون كلمة مرور).',
      metadata: { phone },
      ...meta,
    });
    throw unauthorized('رقم الهاتف أو كلمة المرور غير صحيحة.');
  }

  if (!driver.isActive) {
    await recordAudit(c.env.DB, {
      action: 'DRIVER_LOGIN_FAILED',
      entityType: 'DriverAuth',
      entityId: driver.id,
      summary: `محاولة دخول لحساب سائق معطل (${driver.phone}).`,
      ...meta,
    });
    throw unauthorized('تم تعطيل حساب السائق. يرجى التواصل مع الإدارة.');
  }

  const valid = await verifyPassword(password, driver.passwordHash);
  if (!valid) {
    await recordAudit(c.env.DB, {
      action: 'DRIVER_LOGIN_FAILED',
      entityType: 'DriverAuth',
      entityId: driver.id,
      summary: `محاولة دخول فاشلة لتطبيق السائق (${driver.phone}).`,
      ...meta,
    });
    throw unauthorized('رقم الهاتف أو كلمة المرور غير صحيحة.');
  }

  const nowIso = new Date().toISOString();
  await db.update(drivers).set({ lastLoginAt: nowIso, updatedAt: nowIso }).where(eq(drivers.id, driver.id));

  const accessToken = await signJwt(
    { sub: driver.id, phone: driver.phone, type: 'driver-access' },
    c.env.JWT_ACCESS_SECRET,
    '7d',
  );

  await recordAudit(c.env.DB, {
    action: 'DRIVER_LOGIN_SUCCESS',
    entityType: 'DriverAuth',
    entityId: driver.id,
    summary: `تسجيل دخول سائق للتطبيق: ${driver.fullName} (${driver.phone}).`,
    ...meta,
  });

  return c.json({
    accessToken,
    tokenType: 'Bearer',
    driver: {
      id: driver.id,
      fullName: driver.fullName,
      phone: driver.phone,
      employmentStatus: driver.employmentStatus,
    },
  });
});

driverAppRoutes.get('/me', requireDriverAuth, async (c) => {
  return c.json(c.get('driver'));
});

async function computeDriverFinance(d1: D1Database, driverId: string) {
  const db = drizzle(d1);
  const [settings, deliveredOrders, settlements] = await Promise.all([
    getDefaultSettings(d1),
    db
      .select()
      .from(orders)
      .where(and(eq(orders.assignedDriverId, driverId), eq(orders.status, 'DELIVERED'))),
    db
      .select()
      .from(driverSettlements)
      .where(eq(driverSettlements.driverId, driverId))
      .orderBy(desc(driverSettlements.settlementDate))
      .limit(30),
  ]);

  let totalFeesCollected = 0;
  let totalDriverCommission = 0;
  for (const o of deliveredOrders) {
    if (o.paymentMethod === 'CASH_ON_DELIVERY') totalFeesCollected += Number(o.deliveryFee);
    totalDriverCommission += Number(o.driverCommission);
  }
  const totalSubmitted = roundMoney(
    settlements.reduce((sum, s) => sum + Number(s.amountSubmitted), 0),
  );
  const outstandingBalance = roundMoney(totalFeesCollected - totalDriverCommission - totalSubmitted);

  return {
    currency: settings.currency,
    totalDeliveries: deliveredOrders.length,
    totalFeesCollected: roundMoney(totalFeesCollected),
    totalDriverCommission: roundMoney(totalDriverCommission),
    totalSubmitted,
    outstandingBalance,
    settlements: settlements.map((s) => ({
      id: s.id,
      amountSubmitted: Number(s.amountSubmitted),
      remainingBalance: Number(s.remainingBalance),
      notes: s.notes,
      settlementDate: s.settlementDate,
    })),
  };
}

driverAppRoutes.get('/dashboard', requireDriverAuth, async (c) => {
  const driver = c.get('driver');
  const db = drizzle(c.env.DB);
  const [grouped, finance] = await Promise.all([
    db
      .select({ status: orders.status, count: sql<number>`count(*)` })
      .from(orders)
      .where(eq(orders.assignedDriverId, driver.id))
      .groupBy(orders.status),
    computeDriverFinance(c.env.DB, driver.id),
  ]);

  const counts: Record<string, number> = {};
  for (const row of grouped) counts[row.status] = Number(row.count);
  const active = ACTIVE_ORDER_STATUSES.reduce((sum, st) => sum + (counts[st] ?? 0), 0);

  return c.json({
    currency: finance.currency,
    orders: {
      assignedNew: counts.ASSIGNED ?? 0,
      active,
      delivered: counts.DELIVERED ?? 0,
      cancelled: counts.CANCELLED ?? 0,
      failed: counts.FAILED ?? 0,
      returned: counts.RETURNED ?? 0,
    },
    finance: {
      totalEarnings: finance.totalDriverCommission,
      outstandingBalance: finance.outstandingBalance,
      totalFeesCollected: finance.totalFeesCollected,
    },
  });
});

driverAppRoutes.get('/orders', requireDriverAuth, async (c) => {
  const driver = c.get('driver');
  const sp = new URL(c.req.url).searchParams;
  const { page, limit, offset } = parsePagination(sp);
  const search = sp.get('search')?.trim();
  const status = sp.get('status')?.trim();
  const dateFrom = sp.get('dateFrom')?.trim();
  const dateTo = sp.get('dateTo')?.trim();

  const conditions = [eq(orders.assignedDriverId, driver.id)];
  if (status) conditions.push(eq(orders.status, status));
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
      )!,
    );
  }

  const db = drizzle(c.env.DB);
  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(and(...conditions))
      .orderBy(desc(orders.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(orders).where(and(...conditions)),
  ]);

  const total = Number(totalRows[0]?.count ?? 0);
  return c.json({
    items: rows.map((o) => ({
      id: o.id,
      orderCode: o.orderCode,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerNotes: o.customerNotes,
      storeName: o.storeName,
      storePhone: o.storePhone,
      pickupAddress: o.pickupAddress,
      deliveryAddress: o.deliveryAddress,
      deliveryInstructions: o.deliveryInstructions,
      category: o.category,
      deliveryFee: Number(o.deliveryFee),
      driverCommission: Number(o.driverCommission),
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      status: o.status,
      assignedAt: o.assignedAt,
      deliveredAt: o.deliveredAt,
      createdAt: o.createdAt,
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

driverAppRoutes.get('/orders/:id', requireDriverAuth, async (c) => {
  const driver = c.get('driver');
  const id = assertUuid(c.req.param('id'));
  const db = drizzle(c.env.DB);
  const rows = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, id), eq(orders.assignedDriverId, driver.id)))
    .limit(1);

  if (!rows[0]) throw notFound('الطلب غير موجود أو غير معيّن لك.');
  const o = rows[0];
  return c.json({
    id: o.id,
    orderCode: o.orderCode,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    customerNotes: o.customerNotes,
    storeName: o.storeName,
    storePhone: o.storePhone,
    pickupAddress: o.pickupAddress,
    deliveryAddress: o.deliveryAddress,
    deliveryInstructions: o.deliveryInstructions,
    category: o.category,
    deliveryFee: Number(o.deliveryFee),
    driverCommission: Number(o.driverCommission),
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    status: o.status,
    assignedAt: o.assignedAt,
    deliveredAt: o.deliveredAt,
    createdAt: o.createdAt,
  });
});

driverAppRoutes.patch('/orders/:id/status', requireDriverAuth, async (c) => {
  const driver = c.get('driver');
  const id = assertUuid(c.req.param('id'));
  const body = await readJsonBody(c.req.raw);
  const nextStatus = assertEnum(
    body.status,
    DRIVER_ALLOWED_STATUSES,
    'الحالة المختارة غير مسموح بها لتطبيق السائق.',
  );

  const db = drizzle(c.env.DB);
  const rows = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, id), eq(orders.assignedDriverId, driver.id)))
    .limit(1);
  if (!rows[0]) throw notFound('الطلب غير موجود أو غير معيّن لك.');
  const existing = rows[0];

  let nextInstructions = existing.deliveryInstructions;
  if (typeof body.deliveryNote === 'string' && body.deliveryNote.trim()) {
    const note = `[ملاحظة السائق]: ${body.deliveryNote.trim()}`;
    nextInstructions = nextInstructions ? `${nextInstructions}\n${note}` : note;
  }

  const nowIso = new Date().toISOString();
  await db
    .update(orders)
    .set({
      status: nextStatus,
      deliveryInstructions: nextInstructions,
      deliveredAt: nextStatus === 'DELIVERED' ? nowIso : existing.deliveredAt,
      updatedAt: nowIso,
    })
    .where(eq(orders.id, id));

  await recordAudit(c.env.DB, {
    action: 'DRIVER_ORDER_STATUS_CHANGED',
    entityType: 'Order',
    entityId: id,
    summary: `تحديث حالة الطلب ${existing.orderCode} إلى ${nextStatus} بواسطة السائق ${driver.fullName}.`,
    metadata: { driverId: driver.id, previousStatus: existing.status, nextStatus },
    ...requestMeta(c.req.raw),
  });

  const updated = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  const o = updated[0];
  return c.json({
    id: o.id,
    orderCode: o.orderCode,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    customerNotes: o.customerNotes,
    storeName: o.storeName,
    storePhone: o.storePhone,
    pickupAddress: o.pickupAddress,
    deliveryAddress: o.deliveryAddress,
    deliveryInstructions: o.deliveryInstructions,
    category: o.category,
    deliveryFee: Number(o.deliveryFee),
    driverCommission: Number(o.driverCommission),
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    status: o.status,
    assignedAt: o.assignedAt,
    deliveredAt: o.deliveredAt,
    createdAt: o.createdAt,
  });
});

driverAppRoutes.get('/finance', requireDriverAuth, async (c) => {
  const driver = c.get('driver');
  return c.json(await computeDriverFinance(c.env.DB, driver.id));
});
