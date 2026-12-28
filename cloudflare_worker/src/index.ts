import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { AppError } from './lib/errors';
import type { AppEnv } from './lib/types';
import { authRoutes } from './routes/auth';
import { driverAppRoutes } from './routes/driver-app';
import { driversRoutes } from './routes/drivers';
import { financeRoutes } from './routes/finance';
import { ordersRoutes } from './routes/orders';
import { reportsRoutes } from './routes/reports';
import { settingsRoutes } from './routes/settings';
import { auditRoutes, rolesRoutes, usersRoutes } from './routes/users';

const app = new Hono<AppEnv>();

// Strict configurable CORS allowlist (desktop Tauri origins + localhost + prod origins).
app.use('/api/v1/*', async (c, next) => {
  const allowed = (c.env.CORS_ORIGINS || 'http://localhost:5173,http://tauri.localhost,tauri://localhost')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const middleware = cors({
    origin: (origin) => (origin && allowed.includes(origin) ? origin : ''),
    allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    maxAge: 86400,
  });

  return middleware(c, next);
});

app.get('/api/v1/health', async (c) => {
  let database: 'up' | 'down' = 'up';
  try {
    await c.env.DB.prepare('SELECT 1').first();
  } catch {
    database = 'down';
  }
  return c.json({
    status: database === 'up' ? 'ok' : 'degraded',
    service: 'movix-cloudflare-worker',
    database,
    timestamp: new Date().toISOString(),
  });
});

app.route('/api/v1/auth', authRoutes);
app.route('/api/v1/roles', rolesRoutes);
app.route('/api/v1/users', usersRoutes);
app.route('/api/v1/audit-logs', auditRoutes);
app.route('/api/v1/settings', settingsRoutes);
app.route('/api/v1/drivers', driversRoutes);
app.route('/api/v1/orders', ordersRoutes);
app.route('/api/v1/finance', financeRoutes);
app.route('/api/v1/reports', reportsRoutes);
app.route('/api/v1/driver-app', driverAppRoutes);

app.notFound((c) => {
  return c.json(
    {
      statusCode: 404,
      error: 'Not Found',
      message: 'المسار المطلوب غير موجود.',
      path: new URL(c.req.url).pathname,
      timestamp: new Date().toISOString(),
    },
    404,
  );
});

app.onError((err, c) => {
  if (err instanceof AppError) {
    return c.json(
      {
        statusCode: err.statusCode,
        error: err.errorName,
        message: err.message,
        path: new URL(c.req.url).pathname,
        timestamp: new Date().toISOString(),
      },
      err.statusCode as 400 | 401 | 403 | 404 | 409 | 500,
    );
  }

  console.error(
    JSON.stringify({
      level: 'error',
      event: 'unhandled_error',
      path: new URL(c.req.url).pathname,
      message: err instanceof Error ? err.message : String(err),
    }),
  );

  return c.json(
    {
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'حدث خطأ غير متوقع في الخادم.',
      path: new URL(c.req.url).pathname,
      timestamp: new Date().toISOString(),
    },
    500,
  );
});

export default app;
