import bcrypt from 'bcryptjs';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const workerDir = path.resolve(import.meta.dirname, '..');
const devVarsPath = path.join(workerDir, '.dev.vars');

function loadDevVars() {
  if (!fs.existsSync(devVarsPath)) {
    throw new Error('Missing cloudflare_worker/.dev.vars. Copy .dev.vars.example and configure it.');
  }
  const raw = fs.readFileSync(devVarsPath, 'utf8');
  const vars = {};
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^"|"$/g, '');
    vars[key] = val;
  }
  return vars;
}

function sqlString(value) {
  if (value === null || value === undefined || value === '') return 'NULL';
  return `'${String(value).replace(/'/g, "''")}'`;
}

async function main() {
  const vars = loadDevVars();
  if (vars.NODE_ENV === 'production' || vars.ALLOW_DEV_SEED !== 'true') {
    console.log('Skipping local dev admin seed (set ALLOW_DEV_SEED=true and non-production NODE_ENV).');
    return;
  }

  const email = (vars.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = vars.SEED_ADMIN_PASSWORD || '';
  const fullName = (vars.SEED_ADMIN_FULL_NAME || 'مدير النظام المحلي').trim();
  const phone = (vars.SEED_ADMIN_PHONE || '').trim() || null;

  if (!email || !password || password.length < 10) {
    throw new Error(
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (min 10 chars) must be set in cloudflare_worker/.dev.vars.',
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date().toISOString();
  const adminId = crypto.randomUUID();

  const sql = `
INSERT OR IGNORE INTO roles (id, code, name_ar, name_en, description) VALUES
  ('11111111-1111-4111-8111-111111111101', 'SUPER_ADMIN', 'المدير الأعلى', 'Super Administrator', 'صلاحيات كاملة لإدارة النظام والمستخدمين والأدوار وسجل التدقيق.'),
  ('11111111-1111-4111-8111-111111111102', 'OPERATIONS_MANAGER', 'مدير العمليات', 'Operations Manager', 'إدارة العمليات اليومية والطلبات والسائقين.'),
  ('11111111-1111-4111-8111-111111111103', 'ORDER_ENTRY', 'موظف إدخال الطلبات', 'Order Entry Employee', 'تسجيل الطلبات الجديدة يدوياً وتحديث البيانات المسموح بها.'),
  ('11111111-1111-4111-8111-111111111104', 'ACCOUNTANT', 'المحاسب', 'Accountant', 'مراجعة العمليات المالية والتسويات وأرصدة السائقين.');

INSERT OR IGNORE INTO system_settings (id, key, currency, default_delivery_fee, default_driver_commission, default_company_commission) VALUES
  ('22222222-2222-4222-8222-222222222201', 'default', 'YER', 1000, 700, 300);

INSERT OR IGNORE INTO users (id, full_name, email, phone, password_hash, is_active, role_id, created_at, updated_at)
VALUES (
  ${sqlString(adminId)},
  ${sqlString(fullName)},
  ${sqlString(email)},
  ${sqlString(phone)},
  ${sqlString(passwordHash)},
  1,
  '11111111-1111-4111-8111-111111111101',
  ${sqlString(now)},
  ${sqlString(now)}
);
`.trim();

  const tempSqlPath = path.join(os.tmpdir(), `movix-seed-${process.pid}.sql`);
  fs.writeFileSync(tempSqlPath, sql, { mode: 0o600 });
  try {
    execFileSync(
      'npx',
      ['wrangler', 'd1', 'execute', 'movix-db', '--local', '--file', tempSqlPath],
      { cwd: workerDir, stdio: 'inherit' },
    );
    console.log(`Seeded roles, default settings (YER: 1000/700/300), and local admin (${email}).`);
  } finally {
    fs.rmSync(tempSqlPath, { force: true });
  }
}

main().catch((err) => {
  console.error('Seed failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
