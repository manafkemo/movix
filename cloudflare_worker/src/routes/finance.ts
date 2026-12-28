import { and, asc, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { requireAuth, requireRoles } from '../lib/auth';
import { recordAudit } from '../lib/audit';
import { badRequest, notFound } from '../lib/errors';
import { type AppEnv, requestMeta, roundMoney } from '../lib/types';
import {
  assertUuid,
  dateEndIso,
  dateStartIso,
  optionalString,
  parsePagination,
  readJsonBody,
} from '../lib/validators';
import { drivers, driverSettlements, orders, users } from '../db/schema';
import { getDefaultSettings } from './settings';

export const financeRoutes = new Hono<AppEnv>();

financeRoutes.use('*', requireAuth);

async function computeDriverBalances(d1: D1Database) {
  const db = drizzle(d1);
  const [settings, driverRows, deliveredOrders, settlementRows] = await Promise.all([
    getDefaultSettings(d1),
    db.select().from(drivers).orderBy(asc(drivers.fullName)),
    db
      .select({
        assignedDriverId: orders.assignedDriverId,
        deliveryFee: orders.deliveryFee,
        driverCommission: orders.driverCommission,
        companyCommission: orders.companyCommission,
        paymentMethod: orders.paymentMethod,
      })
      .from(orders)
      .where(eq(orders.status, 'DELIVERED')),
    db
      .select({
        driverId: driverSettlements.driverId,
        amountSubmitted: driverSettlements.amountSubmitted,
      })
      .from(driverSettlements),
  ]);

  const orderMap = new Map<
    string,
    { count: number; fees: number; cod: number; driverComm: number; companyComm: number }
  >();
  for (const o of deliveredOrders) {
    if (!o.assignedDriverId) continue;
    const entry = orderMap.get(o.assignedDriverId) ?? {
      count: 0,
      fees: 0,
      cod: 0,
      driverComm: 0,
      companyComm: 0,
    };
    entry.count += 1;
    entry.fees += Number(o.deliveryFee);
    if (o.paymentMethod === 'CASH_ON_DELIVERY') entry.cod += Number(o.deliveryFee);
    entry.driverComm += Number(o.driverCommission);
    entry.companyComm += Number(o.companyCommission);
    orderMap.set(o.assignedDriverId, entry);
  }

  const settleMap = new Map<string, { submitted: number; count: number }>();
  for (const s of settlementRows) {
    const entry = settleMap.get(s.driverId) ?? { submitted: 0, count: 0 };
    entry.submitted += Number(s.amountSubmitted);
    entry.count += 1;
    settleMap.set(s.driverId, entry);
  }

  const items = driverRows.map((d) => {
    const o = orderMap.get(d.id) ?? { count: 0, fees: 0, cod: 0, driverComm: 0, companyComm: 0 };
    const s = settleMap.get(d.id) ?? { submitted: 0, count: 0 };
    const outstandingBalance = roundMoney(o.cod - o.driverComm - s.submitted);
    return {
      driver: {
        id: d.id,
        fullName: d.fullName,
        phone: d.phone,
        isActive: d.isActive,
        employmentStatus: d.employmentStatus,
      },
      totalDeliveries: o.count,
      totalDeliveryFees: roundMoney(o.fees),
      totalFeesCollected: roundMoney(o.cod),
      totalDriverCommission: roundMoney(o.driverComm),
      totalCompanyCommission: roundMoney(o.companyComm),
      totalSubmitted: roundMoney(s.submitted),
      settlementCount: s.count,
      outstandingBalance,
    };
  });

  return { currency: settings.currency, items };
}

financeRoutes.get(
  '/summary',
  requireRoles('SUPER_ADMIN', 'ACCOUNTANT', 'OPERATIONS_MANAGER'),
  async (c) => {
    const db = drizzle(c.env.DB);
    const [balances, deliveredOrders, settlementRows] = await Promise.all([
      computeDriverBalances(c.env.DB),
      db.select().from(orders).where(eq(orders.status, 'DELIVERED')),
      db.select().from(driverSettlements),
    ]);

    let totalRevenue = 0;
    let totalDriverCommission = 0;
    let totalCompanyCommission = 0;
    let totalCashCollected = 0;

    for (const o of deliveredOrders) {
      totalRevenue += Number(o.deliveryFee);
      totalDriverCommission += Number(o.driverCommission);
      totalCompanyCommission += Number(o.companyCommission);
      if (o.paymentMethod === 'CASH_ON_DELIVERY') totalCashCollected += Number(o.deliveryFee);
    }

    const totalSubmitted = roundMoney(
      settlementRows.reduce((sum, s) => sum + Number(s.amountSubmitted), 0),
    );
    const totalOutstandingBalance = roundMoney(
      balances.items.reduce((sum, row) => sum + Math.max(0, row.outstandingBalance), 0),
    );

    return c.json({
      currency: balances.currency,
      deliveredOrders: deliveredOrders.length,
      totalRevenue: roundMoney(totalRevenue),
      totalDriverCommission: roundMoney(totalDriverCommission),
      totalCompanyCommission: roundMoney(totalCompanyCommission),
      totalCashCollected: roundMoney(totalCashCollected),
      totalSubmitted,
      settlementsCount: settlementRows.length,
      totalOutstandingBalance,
    });
  },
);

financeRoutes.get(
  '/drivers',
  requireRoles('SUPER_ADMIN', 'ACCOUNTANT', 'OPERATIONS_MANAGER'),
  async (c) => {
    return c.json(await computeDriverBalances(c.env.DB));
  },
);

financeRoutes.get(
  '/settlements',
  requireRoles('SUPER_ADMIN', 'ACCOUNTANT', 'OPERATIONS_MANAGER'),
  async (c) => {
    const sp = new URL(c.req.url).searchParams;
    const { page, limit, offset } = parsePagination(sp);
    const driverId = sp.get('driverId')?.trim();
    const dateFrom = sp.get('dateFrom')?.trim();
    const dateTo = sp.get('dateTo')?.trim();

    const conditions = [];
    if (driverId) conditions.push(eq(driverSettlements.driverId, driverId));
    if (dateFrom) conditions.push(gte(driverSettlements.settlementDate, dateStartIso(dateFrom)));
    if (dateTo) conditions.push(lte(driverSettlements.settlementDate, dateEndIso(dateTo)));
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const db = drizzle(c.env.DB);
    const [rows, totalRows] = await Promise.all([
      db
        .select({
          settlement: driverSettlements,
          driverName: drivers.fullName,
          driverPhone: drivers.phone,
          recorderName: users.fullName,
          recorderEmail: users.email,
        })
        .from(driverSettlements)
        .innerJoin(drivers, eq(driverSettlements.driverId, drivers.id))
        .innerJoin(users, eq(driverSettlements.recordedByUserId, users.id))
        .where(whereClause)
        .orderBy(desc(driverSettlements.settlementDate))
        .limit(limit)
        .offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(driverSettlements).where(whereClause),
    ]);

    const total = Number(totalRows[0]?.count ?? 0);
    return c.json({
      items: rows.map((r) => ({
        ...r.settlement,
        amountCollected: Number(r.settlement.amountCollected),
        amountSubmitted: Number(r.settlement.amountSubmitted),
        driverCommissionEarned: Number(r.settlement.driverCommissionEarned),
        remainingBalance: Number(r.settlement.remainingBalance),
        driver: { id: r.settlement.driverId, fullName: r.driverName, phone: r.driverPhone },
        recordedBy: {
          id: r.settlement.recordedByUserId,
          fullName: r.recorderName,
          email: r.recorderEmail,
        },
      })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  },
);

financeRoutes.post('/settlements', requireRoles('SUPER_ADMIN', 'ACCOUNTANT'), async (c) => {
  const actor = c.get('user');
  const body = await readJsonBody(c.req.raw);
  const driverId = assertUuid(String(body.driverId || ''), 'معرّف السائق');
  const amountSubmitted = Number(body.amountSubmitted);
  if (!Number.isFinite(amountSubmitted) || amountSubmitted <= 0) {
    throw badRequest('المبلغ المسلّم يجب أن يكون أكبر من صفر.');
  }

  const db = drizzle(c.env.DB);
  const driverRows = await db.select().from(drivers).where(eq(drivers.id, driverId)).limit(1);
  if (!driverRows[0]) throw notFound('السائق غير موجود.');

  const [deliveredOrders, prevSettlements] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(and(eq(orders.assignedDriverId, driverId), eq(orders.status, 'DELIVERED'))),
    db.select().from(driverSettlements).where(eq(driverSettlements.driverId, driverId)),
  ]);

  let amountCollected = 0;
  let driverCommissionEarned = 0;
  for (const o of deliveredOrders) {
    if (o.paymentMethod === 'CASH_ON_DELIVERY') amountCollected += Number(o.deliveryFee);
    driverCommissionEarned += Number(o.driverCommission);
  }
  const previousSubmitted = prevSettlements.reduce((sum, s) => sum + Number(s.amountSubmitted), 0);
  const submittedNow = roundMoney(amountSubmitted);
  const remainingBalance = roundMoney(
    amountCollected - driverCommissionEarned - (previousSubmitted + submittedNow),
  );

  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const settlementDate =
    typeof body.settlementDate === 'string' && body.settlementDate.trim()
      ? new Date(body.settlementDate).toISOString()
      : nowIso;
  const notes = optionalString(body.notes);

  await db.insert(driverSettlements).values({
    id,
    driverId,
    amountCollected: roundMoney(amountCollected),
    amountSubmitted: submittedNow,
    driverCommissionEarned: roundMoney(driverCommissionEarned),
    remainingBalance,
    notes,
    recordedByUserId: actor.id,
    settlementDate,
    createdAt: nowIso,
  });

  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: 'SETTLEMENT_RECORDED',
    entityType: 'DriverSettlement',
    entityId: id,
    summary: `تسجيل تسوية نقدية للسائق ${driverRows[0].fullName} بمبلغ ${submittedNow}.`,
    metadata: { driverId, amountSubmitted: submittedNow, remainingBalance },
    ...requestMeta(c.req.raw),
  });

  return c.json(
    {
      id,
      driverId,
      amountCollected: roundMoney(amountCollected),
      amountSubmitted: submittedNow,
      driverCommissionEarned: roundMoney(driverCommissionEarned),
      remainingBalance,
      notes,
      recordedByUserId: actor.id,
      settlementDate,
      createdAt: nowIso,
      driver: { id: driverRows[0].id, fullName: driverRows[0].fullName, phone: driverRows[0].phone },
      recordedBy: { id: actor.id, fullName: actor.fullName, email: actor.email },
    },
    201,
  );
});
