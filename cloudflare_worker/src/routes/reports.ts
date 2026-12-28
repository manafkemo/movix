import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { requireAuth, requireRoles } from '../lib/auth';
import { toUtf8BomCsv } from '../lib/csv';
import { badRequest, forbidden } from '../lib/errors';
import { type AppEnv, roundMoney } from '../lib/types';
import { dateEndIso, dateStartIso } from '../lib/validators';
import { drivers, driverSettlements, orders } from '../db/schema';
import { getDefaultSettings } from './settings';

export const reportsRoutes = new Hono<AppEnv>();

reportsRoutes.use('*', requireAuth);

function bucketKey(isoDate: string, period: 'daily' | 'weekly' | 'monthly'): string {
  const date = new Date(isoDate);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  if (period === 'monthly') return `${y}-${m}`;
  if (period === 'weekly') {
    const diff = (date.getUTCDay() + 6) % 7;
    const monday = new Date(Date.UTC(y, date.getUTCMonth(), date.getUTCDate() - diff));
    return `${monday.getUTCFullYear()}-${String(monday.getUTCMonth() + 1).padStart(2, '0')}-${String(monday.getUTCDate()).padStart(2, '0')}`;
  }
  return `${y}-${m}-${d}`;
}

function parsePeriod(raw: string | null): 'daily' | 'weekly' | 'monthly' {
  if (raw === 'weekly' || raw === 'monthly') return raw;
  return 'daily';
}

async function buildOperational(d1: D1Database, sp: URLSearchParams) {
  const period = parsePeriod(sp.get('period'));
  const dateFrom = sp.get('dateFrom')?.trim();
  const dateTo = sp.get('dateTo')?.trim();
  const conditions = [];
  if (dateFrom) conditions.push(gte(orders.createdAt, dateStartIso(dateFrom)));
  if (dateTo) conditions.push(lte(orders.createdAt, dateEndIso(dateTo)));

  const db = drizzle(d1);
  const rows = await db
    .select({ status: orders.status, createdAt: orders.createdAt })
    .from(orders)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(orders.createdAt));

  const totals = { total: rows.length, delivered: 0, cancelled: 0, failed: 0, returned: 0, inProgress: 0 };
  const buckets = new Map<string, { period: string; total: number; delivered: number; cancelled: number; failed: number; returned: number }>();

  for (const r of rows) {
    const key = bucketKey(r.createdAt, period);
    const b = buckets.get(key) ?? { period: key, total: 0, delivered: 0, cancelled: 0, failed: 0, returned: 0 };
    b.total += 1;
    if (r.status === 'DELIVERED') { totals.delivered += 1; b.delivered += 1; }
    else if (r.status === 'CANCELLED') { totals.cancelled += 1; b.cancelled += 1; }
    else if (r.status === 'FAILED') { totals.failed += 1; b.failed += 1; }
    else if (r.status === 'RETURNED') { totals.returned += 1; b.returned += 1; }
    else { totals.inProgress += 1; }
    buckets.set(key, b);
  }

  return { period, totals, series: Array.from(buckets.values()) };
}

async function buildFinancial(d1: D1Database, sp: URLSearchParams) {
  const period = parsePeriod(sp.get('period'));
  const dateFrom = sp.get('dateFrom')?.trim();
  const dateTo = sp.get('dateTo')?.trim();

  const orderConds = [eq(orders.status, 'DELIVERED')];
  if (dateFrom) orderConds.push(gte(orders.createdAt, dateStartIso(dateFrom)));
  if (dateTo) orderConds.push(lte(orders.createdAt, dateEndIso(dateTo)));

  const settleConds = [];
  if (dateFrom) settleConds.push(gte(driverSettlements.settlementDate, dateStartIso(dateFrom)));
  if (dateTo) settleConds.push(lte(driverSettlements.settlementDate, dateEndIso(dateTo)));

  const db = drizzle(d1);
  const [settings, rows, settlements] = await Promise.all([
    getDefaultSettings(d1),
    db.select().from(orders).where(and(...orderConds)).orderBy(asc(orders.createdAt)),
    db.select().from(driverSettlements).where(settleConds.length > 0 ? and(...settleConds) : undefined),
  ]);

  let totalRevenue = 0;
  let totalCompanyCommission = 0;
  let totalDriverCommission = 0;
  let totalCashCollected = 0;
  const buckets = new Map<string, { period: string; deliveredCount: number; revenue: number; companyCommission: number; driverCommission: number }>();

  for (const r of rows) {
    const fee = Number(r.deliveryFee);
    const comp = Number(r.companyCommission);
    const drv = Number(r.driverCommission);
    totalRevenue += fee;
    totalCompanyCommission += comp;
    totalDriverCommission += drv;
    if (r.paymentMethod === 'CASH_ON_DELIVERY') totalCashCollected += fee;

    const key = bucketKey(r.createdAt, period);
    const b = buckets.get(key) ?? { period: key, deliveredCount: 0, revenue: 0, companyCommission: 0, driverCommission: 0 };
    b.deliveredCount += 1;
    b.revenue = roundMoney(b.revenue + fee);
    b.companyCommission = roundMoney(b.companyCommission + comp);
    b.driverCommission = roundMoney(b.driverCommission + drv);
    buckets.set(key, b);
  }

  const totalSettlementsSubmitted = roundMoney(
    settlements.reduce((sum, s) => sum + Number(s.amountSubmitted), 0),
  );

  return {
    currency: settings.currency,
    period,
    totals: {
      deliveredOrders: rows.length,
      totalRevenue: roundMoney(totalRevenue),
      totalCompanyCommission: roundMoney(totalCompanyCommission),
      totalDriverCommission: roundMoney(totalDriverCommission),
      totalCashCollected: roundMoney(totalCashCollected),
      totalSettlementsSubmitted,
      outstandingBalance: roundMoney(totalCashCollected - totalDriverCommission - totalSettlementsSubmitted),
    },
    series: Array.from(buckets.values()),
  };
}

async function buildDrivers(d1: D1Database, sp: URLSearchParams) {
  const dateFrom = sp.get('dateFrom')?.trim();
  const dateTo = sp.get('dateTo')?.trim();
  const conditions = [];
  if (dateFrom) conditions.push(gte(orders.createdAt, dateStartIso(dateFrom)));
  if (dateTo) conditions.push(lte(orders.createdAt, dateEndIso(dateTo)));

  const db = drizzle(d1);
  const [settings, driverRows, orderRows] = await Promise.all([
    getDefaultSettings(d1),
    db.select().from(drivers).orderBy(asc(drivers.fullName)),
    db.select().from(orders).where(conditions.length > 0 ? and(...conditions) : undefined),
  ]);

  const map = new Map<
    string,
    { total: number; delivered: number; failed: number; cancelled: number; earnings: number; durSum: number; durCount: number }
  >();
  for (const o of orderRows) {
    if (!o.assignedDriverId) continue;
    const e = map.get(o.assignedDriverId) ?? { total: 0, delivered: 0, failed: 0, cancelled: 0, earnings: 0, durSum: 0, durCount: 0 };
    e.total += 1;
    if (o.status === 'DELIVERED') {
      e.delivered += 1;
      e.earnings += Number(o.driverCommission);
      if (o.deliveredAt) {
        const startMs = new Date(o.assignedAt ?? o.createdAt).getTime();
        const endMs = new Date(o.deliveredAt).getTime();
        const mins = (endMs - startMs) / 60000;
        if (mins >= 0) { e.durSum += mins; e.durCount += 1; }
      }
    } else if (o.status === 'FAILED') e.failed += 1;
    else if (o.status === 'CANCELLED') e.cancelled += 1;
    map.set(o.assignedDriverId, e);
  }

  return {
    currency: settings.currency,
    items: driverRows.map((d) => {
      const s = map.get(d.id) ?? { total: 0, delivered: 0, failed: 0, cancelled: 0, earnings: 0, durSum: 0, durCount: 0 };
      return {
        driver: { id: d.id, fullName: d.fullName, phone: d.phone, isActive: d.isActive },
        totalAssigned: s.total,
        delivered: s.delivered,
        failed: s.failed,
        cancelled: s.cancelled,
        successRate: s.total > 0 ? roundMoney((s.delivered / s.total) * 100) : 0,
        failedRate: s.total > 0 ? roundMoney((s.failed / s.total) * 100) : 0,
        driverEarnings: roundMoney(s.earnings),
        avgCompletionMinutes: s.durCount > 0 ? roundMoney(s.durSum / s.durCount) : null,
      };
    }),
  };
}

reportsRoutes.get(
  '/operational',
  requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ACCOUNTANT'),
  async (c) => c.json(await buildOperational(c.env.DB, new URL(c.req.url).searchParams)),
);

reportsRoutes.get('/financial', requireRoles('SUPER_ADMIN', 'ACCOUNTANT'), async (c) =>
  c.json(await buildFinancial(c.env.DB, new URL(c.req.url).searchParams)),
);

reportsRoutes.get(
  '/drivers',
  requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ACCOUNTANT'),
  async (c) => c.json(await buildDrivers(c.env.DB, new URL(c.req.url).searchParams)),
);

reportsRoutes.get(
  '/export',
  requireRoles('SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ACCOUNTANT'),
  async (c) => {
    const actor = c.get('user');
    const sp = new URL(c.req.url).searchParams;
    const type = sp.get('type');
    if (type !== 'operational' && type !== 'financial' && type !== 'drivers') {
      throw badRequest('نوع التقرير غير صالح.');
    }

    if (type === 'financial') {
      if (actor.roleCode !== 'SUPER_ADMIN' && actor.roleCode !== 'ACCOUNTANT') {
        throw forbidden('تصدير التقرير المالي متاح للمدير الأعلى والمحاسب فقط.');
      }
      const report = await buildFinancial(c.env.DB, sp);
      const csv = toUtf8BomCsv(
        ['الفترة', 'الطلبات المكتملة', `إجمالي الإيرادات (${report.currency})`, `عمولة الشركة (${report.currency})`, `أرباح السائقين (${report.currency})`],
        report.series.map((r) => [r.period, r.deliveredCount, r.revenue, r.companyCommission, r.driverCommission]),
      );
      return c.body(csv, 200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="movix-financial-report.csv"',
      });
    }

    if (type === 'drivers') {
      const report = await buildDrivers(c.env.DB, sp);
      const csv = toUtf8BomCsv(
        ['السائق', 'رقم الهاتف', 'إجمالي المعينة', 'المكتملة', 'الفاشلة', 'الملغاة', 'نسبة النجاح (%)', `أرباح السائق (${report.currency})`, 'متوسط زمن الإنجاز (دقيقة)'],
        report.items.map((r) => [r.driver.fullName, r.driver.phone, r.totalAssigned, r.delivered, r.failed, r.cancelled, r.successRate, r.driverEarnings, r.avgCompletionMinutes ?? '']),
      );
      return c.body(csv, 200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="movix-drivers-report.csv"',
      });
    }

    const report = await buildOperational(c.env.DB, sp);
    const csv = toUtf8BomCsv(
      ['الفترة', 'الإجمالي', 'المكتملة', 'الفاشلة', 'الملغاة', 'المرتجعة'],
      report.series.map((r) => [r.period, r.total, r.delivered, r.failed, r.cancelled, r.returned]),
    );
    return c.body(csv, 200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="movix-operational-report.csv"',
    });
  },
);
