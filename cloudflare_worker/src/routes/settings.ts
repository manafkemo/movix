import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { requireAuth, requireRoles } from '../lib/auth';
import { recordAudit } from '../lib/audit';
import { badRequest } from '../lib/errors';
import { type AppEnv, requestMeta } from '../lib/types';
import { assertNonNegativeNumber, readJsonBody } from '../lib/validators';
import { systemSettings, users } from '../db/schema';

export const settingsRoutes = new Hono<AppEnv>();

export async function getDefaultSettings(d1: D1Database) {
  const db = drizzle(d1);
  const rows = await db
    .select({
      id: systemSettings.id,
      key: systemSettings.key,
      currency: systemSettings.currency,
      defaultDeliveryFee: systemSettings.defaultDeliveryFee,
      defaultDriverCommission: systemSettings.defaultDriverCommission,
      defaultCompanyCommission: systemSettings.defaultCompanyCommission,
      updatedAt: systemSettings.updatedAt,
      updatedById: users.id,
      updatedByFullName: users.fullName,
      updatedByEmail: users.email,
    })
    .from(systemSettings)
    .leftJoin(users, eq(systemSettings.updatedByUserId, users.id))
    .where(eq(systemSettings.key, 'default'))
    .limit(1);

  if (rows[0]) {
    return {
      id: rows[0].id,
      key: rows[0].key,
      currency: rows[0].currency,
      defaultDeliveryFee: Number(rows[0].defaultDeliveryFee),
      defaultDriverCommission: Number(rows[0].defaultDriverCommission),
      defaultCompanyCommission: Number(rows[0].defaultCompanyCommission),
      updatedAt: rows[0].updatedAt,
      updatedBy: rows[0].updatedByEmail
        ? {
            id: rows[0].updatedById,
            fullName: rows[0].updatedByFullName,
            email: rows[0].updatedByEmail,
          }
        : null,
    };
  }

  const nowIso = new Date().toISOString();
  const id = '22222222-2222-4222-8222-222222222201';
  await db.insert(systemSettings).values({
    id,
    key: 'default',
    currency: 'YER',
    defaultDeliveryFee: 1000,
    defaultDriverCommission: 700,
    defaultCompanyCommission: 300,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  return {
    id,
    key: 'default',
    currency: 'YER',
    defaultDeliveryFee: 1000,
    defaultDriverCommission: 700,
    defaultCompanyCommission: 300,
    updatedAt: nowIso,
    updatedBy: null,
  };
}

settingsRoutes.use('*', requireAuth);

settingsRoutes.get('/', async (c) => {
  return c.json(await getDefaultSettings(c.env.DB));
});

settingsRoutes.patch('/', requireRoles('SUPER_ADMIN'), async (c) => {
  const actor = c.get('user');
  const current = await getDefaultSettings(c.env.DB);
  const body = await readJsonBody(c.req.raw);

  const currency =
    typeof body.currency === 'string' && body.currency.trim().length >= 2
      ? body.currency.trim().toUpperCase().slice(0, 10)
      : current.currency;
  const defaultDeliveryFee =
    body.defaultDeliveryFee !== undefined
      ? assertNonNegativeNumber(body.defaultDeliveryFee, 'رسوم التوصيل غير صالحة.')
      : current.defaultDeliveryFee;
  const defaultDriverCommission =
    body.defaultDriverCommission !== undefined
      ? assertNonNegativeNumber(body.defaultDriverCommission, 'عمولة السائق غير صالحة.')
      : current.defaultDriverCommission;
  const defaultCompanyCommission =
    body.defaultCompanyCommission !== undefined
      ? assertNonNegativeNumber(body.defaultCompanyCommission, 'عمولة الشركة غير صالحة.')
      : current.defaultCompanyCommission;

  if (defaultDriverCommission + defaultCompanyCommission > defaultDeliveryFee + 0.001) {
    throw badRequest(
      'مجموع عمولة السائق وعمولة الشركة الافتراضيتين لا يمكن أن يتجاوز رسوم التوصيل.',
    );
  }

  const db = drizzle(c.env.DB);
  const nowIso = new Date().toISOString();
  await db
    .update(systemSettings)
    .set({
      currency,
      defaultDeliveryFee,
      defaultDriverCommission,
      defaultCompanyCommission,
      updatedByUserId: actor.id,
      updatedAt: nowIso,
    })
    .where(eq(systemSettings.key, 'default'));

  await recordAudit(c.env.DB, {
    actorUserId: actor.id,
    action: 'SETTINGS_UPDATED',
    entityType: 'SystemSetting',
    entityId: current.id,
    summary: `تحديث إعدادات العمولات الافتراضية (${defaultDeliveryFee} ${currency}).`,
    metadata: { currency, defaultDeliveryFee, defaultDriverCommission, defaultCompanyCommission },
    ...requestMeta(c.req.raw),
  });

  return c.json(await getDefaultSettings(c.env.DB));
});
