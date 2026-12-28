import { and, eq, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import {
  parseDurationToSeconds,
  requireAuth,
  sha256Hex,
  signJwt,
  verifyJwt,
  verifyPassword,
} from '../lib/auth';
import { recordAudit } from '../lib/audit';
import { unauthorized } from '../lib/errors';
import { type AppEnv, type RoleCode, requestMeta } from '../lib/types';
import { assertEmail, assertString, optionalString, readJsonBody } from '../lib/validators';
import { refreshSessions, roles, users } from '../db/schema';

export const authRoutes = new Hono<AppEnv>();

function publicUser(row: {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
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
    role: {
      code: row.roleCode as RoleCode,
      nameAr: row.roleNameAr,
      nameEn: row.roleNameEn,
    },
  };
}

async function issueTokens(
  env: AppEnv['Bindings'],
  user: { id: string; email: string; roleCode: RoleCode },
  meta: { ipAddress: string | null; userAgent: string | null },
) {
  const sessionId = crypto.randomUUID();
  const accessTtl = env.JWT_ACCESS_TTL || '15m';
  const refreshTtl = env.JWT_REFRESH_TTL || '7d';

  const [accessToken, refreshToken] = await Promise.all([
    signJwt(
      { sub: user.id, email: user.email, role: user.roleCode, type: 'access', sid: sessionId },
      env.JWT_ACCESS_SECRET,
      accessTtl,
    ),
    signJwt(
      { sub: user.id, email: user.email, role: user.roleCode, type: 'refresh', sid: sessionId },
      env.JWT_REFRESH_SECRET,
      refreshTtl,
    ),
  ]);

  const now = Date.now();
  const refreshMs = parseDurationToSeconds(refreshTtl, 7 * 86400) * 1000;
  const db = drizzle(env.DB);
  await db.insert(refreshSessions).values({
    id: sessionId,
    userId: user.id,
    tokenHash: await sha256Hex(refreshToken),
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
    expiresAt: new Date(now + refreshMs).toISOString(),
    createdAt: new Date(now).toISOString(),
  });

  return {
    accessToken,
    refreshToken,
    tokenType: 'Bearer' as const,
    expiresIn: accessTtl,
  };
}

authRoutes.post('/login', async (c) => {
  const body = await readJsonBody(c.req.raw);
  const email = assertEmail(body.email);
  const password = assertString(body.password, 8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
  const meta = requestMeta(c.req.raw);
  const db = drizzle(c.env.DB);

  const rows = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      passwordHash: users.passwordHash,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      roleCode: roles.code,
      roleNameAr: roles.nameAr,
      roleNameEn: roles.nameEn,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.email, email))
    .limit(1);

  const user = rows[0];
  if (!user) {
    await recordAudit(c.env.DB, {
      action: 'LOGIN_FAILED',
      entityType: 'Auth',
      summary: 'محاولة تسجيل دخول فاشلة (بريد إلكتروني غير مسجل).',
      metadata: { email },
      ...meta,
    });
    throw unauthorized('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
  }

  if (!user.isActive) {
    await recordAudit(c.env.DB, {
      actorUserId: user.id,
      action: 'LOGIN_FAILED',
      entityType: 'Auth',
      entityId: user.id,
      summary: 'محاولة تسجيل دخول لحساب معطل.',
      metadata: { email },
      ...meta,
    });
    throw unauthorized('هذا الحساب معطّل. يرجى التواصل مع المدير الأعلى.');
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    await recordAudit(c.env.DB, {
      actorUserId: user.id,
      action: 'LOGIN_FAILED',
      entityType: 'Auth',
      entityId: user.id,
      summary: 'محاولة تسجيل دخول فاشلة (كلمة مرور غير صحيحة).',
      metadata: { email },
      ...meta,
    });
    throw unauthorized('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
  }

  const nowIso = new Date().toISOString();
  await db.update(users).set({ lastLoginAt: nowIso, updatedAt: nowIso }).where(eq(users.id, user.id));

  const tokens = await issueTokens(
    c.env,
    { id: user.id, email: user.email, roleCode: user.roleCode as RoleCode },
    meta,
  );

  await recordAudit(c.env.DB, {
    actorUserId: user.id,
    action: 'LOGIN_SUCCESS',
    entityType: 'Auth',
    entityId: user.id,
    summary: `تسجيل دخول ناجح للمستخدم ${user.email}.`,
    metadata: { role: user.roleCode },
    ...meta,
  });

  return c.json({
    user: publicUser({ ...user, lastLoginAt: nowIso }),
    ...tokens,
  });
});

authRoutes.post('/refresh', async (c) => {
  const body = await readJsonBody(c.req.raw);
  const refreshToken = assertString(body.refreshToken, 10, 'رمز التحديث مطلوب.');
  const meta = requestMeta(c.req.raw);

  let payload;
  try {
    payload = await verifyJwt(refreshToken, c.env.JWT_REFRESH_SECRET);
  } catch {
    throw unauthorized('انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.');
  }

  if (payload.type !== 'refresh' || !payload.sid) {
    throw unauthorized('رمز التحديث غير صالح.');
  }

  const db = drizzle(c.env.DB);
  const sessionRows = await db
    .select()
    .from(refreshSessions)
    .where(eq(refreshSessions.id, payload.sid))
    .limit(1);
  const session = sessionRows[0];
  const tokenHash = await sha256Hex(refreshToken);

  if (
    !session ||
    session.revokedAt !== null ||
    new Date(session.expiresAt).getTime() <= Date.now() ||
    session.tokenHash !== tokenHash
  ) {
    throw unauthorized('الجلسة غير صالحة أو تم إلغاؤها.');
  }

  const userRows = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      roleCode: roles.code,
      roleNameAr: roles.nameAr,
      roleNameEn: roles.nameEn,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, session.userId))
    .limit(1);

  const user = userRows[0];
  if (!user || !user.isActive) {
    throw unauthorized('الحساب غير موجود أو تم تعطيله.');
  }

  await db
    .update(refreshSessions)
    .set({ revokedAt: new Date().toISOString() })
    .where(eq(refreshSessions.id, session.id));

  const tokens = await issueTokens(
    c.env,
    { id: user.id, email: user.email, roleCode: user.roleCode as RoleCode },
    meta,
  );

  await recordAudit(c.env.DB, {
    actorUserId: user.id,
    action: 'TOKEN_REFRESHED',
    entityType: 'Auth',
    entityId: session.id,
    summary: 'تجديد جلسة الدخول (Refresh Token).',
    ...meta,
  });

  return c.json({ user: publicUser(user), ...tokens });
});

authRoutes.post('/logout', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await readJsonBody(c.req.raw);
  const allSessions = Boolean(body.allSessions);
  const refreshToken = optionalString(body.refreshToken);
  const meta = requestMeta(c.req.raw);
  const db = drizzle(c.env.DB);
  const nowIso = new Date().toISOString();

  if (allSessions) {
    await db
      .update(refreshSessions)
      .set({ revokedAt: nowIso })
      .where(and(eq(refreshSessions.userId, user.id), isNull(refreshSessions.revokedAt)));
  } else if (refreshToken) {
    const tokenHash = await sha256Hex(refreshToken);
    await db
      .update(refreshSessions)
      .set({ revokedAt: nowIso })
      .where(
        and(
          eq(refreshSessions.userId, user.id),
          eq(refreshSessions.tokenHash, tokenHash),
          isNull(refreshSessions.revokedAt),
        ),
      );
  } else if (user.sessionId) {
    await db
      .update(refreshSessions)
      .set({ revokedAt: nowIso })
      .where(
        and(
          eq(refreshSessions.id, user.sessionId),
          eq(refreshSessions.userId, user.id),
          isNull(refreshSessions.revokedAt),
        ),
      );
  }

  await recordAudit(c.env.DB, {
    actorUserId: user.id,
    action: 'LOGOUT',
    entityType: 'Auth',
    entityId: user.id,
    summary: `تسجيل خروج للمستخدم ${user.email}.`,
    ...meta,
  });

  return c.json({ message: 'تم تسجيل الخروج بنجاح.' });
});

authRoutes.get('/me', requireAuth, async (c) => {
  const actor = c.get('user');
  const db = drizzle(c.env.DB);
  const rows = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      roleCode: roles.code,
      roleNameAr: roles.nameAr,
      roleNameEn: roles.nameEn,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, actor.id))
    .limit(1);

  if (!rows[0] || !rows[0].isActive) {
    throw unauthorized('الحساب غير موجود أو معطّل.');
  }

  return c.json(publicUser(rows[0]));
});
