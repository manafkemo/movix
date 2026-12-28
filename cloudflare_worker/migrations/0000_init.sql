-- MOVIX Centralized API - Cloudflare D1 (SQLite) Initial Migration

CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL UNIQUE CHECK (code IN ('SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY', 'ACCOUNTANT')),
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS users_role_id_idx ON users(role_id);
CREATE INDEX IF NOT EXISTS users_is_active_idx ON users(is_active);
CREATE INDEX IF NOT EXISTS users_email_idx ON users(email);

CREATE TABLE IF NOT EXISTS refresh_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT,
  ip_address TEXT,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS refresh_sessions_user_id_idx ON refresh_sessions(user_id);
CREATE INDEX IF NOT EXISTS refresh_sessions_expires_at_idx ON refresh_sessions(expires_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY NOT NULL,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  metadata TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS audit_logs_actor_user_id_idx ON audit_logs(actor_user_id);
CREATE INDEX IF NOT EXISTS audit_logs_action_idx ON audit_logs(action);
CREATE INDEX IF NOT EXISTS audit_logs_entity_idx ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON audit_logs(created_at);

CREATE TABLE IF NOT EXISTS system_settings (
  id TEXT PRIMARY KEY NOT NULL,
  key TEXT NOT NULL UNIQUE,
  currency TEXT NOT NULL DEFAULT 'YER',
  default_delivery_fee REAL NOT NULL DEFAULT 1000,
  default_driver_commission REAL NOT NULL DEFAULT 700,
  default_company_commission REAL NOT NULL DEFAULT 300,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS drivers (
  id TEXT PRIMARY KEY NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  is_active INTEGER NOT NULL DEFAULT 1,
  employment_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (employment_status IN ('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'INACTIVE')),
  password_hash TEXT,
  last_login_at TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS drivers_phone_idx ON drivers(phone);
CREATE INDEX IF NOT EXISTS drivers_is_active_idx ON drivers(is_active);
CREATE INDEX IF NOT EXISTS drivers_employment_status_idx ON drivers(employment_status);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY NOT NULL,
  order_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_notes TEXT,
  store_name TEXT NOT NULL,
  store_phone TEXT,
  pickup_address TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  delivery_instructions TEXT,
  category TEXT NOT NULL,
  delivery_fee REAL NOT NULL,
  driver_commission REAL NOT NULL,
  company_commission REAL NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'CASH_ON_DELIVERY' CHECK (payment_method IN ('CASH_ON_DELIVERY', 'PREPAID', 'BANK_TRANSFER', 'OTHER')),
  payment_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'COLLECTED', 'SETTLED', 'WAIVED')),
  status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'PENDING', 'ASSIGNED', 'ACCEPTED', 'ON_THE_WAY_TO_PICKUP', 'PICKED_UP', 'ON_THE_WAY_TO_CUSTOMER', 'ON_THE_WAY', 'DELIVERED', 'FAILED', 'CANCELLED', 'RETURNED')),
  assigned_driver_id TEXT REFERENCES drivers(id) ON DELETE SET NULL,
  created_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_at TEXT,
  delivered_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS orders_order_code_idx ON orders(order_code);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status);
CREATE INDEX IF NOT EXISTS orders_assigned_driver_id_idx ON orders(assigned_driver_id);
CREATE INDEX IF NOT EXISTS orders_created_by_user_id_idx ON orders(created_by_user_id);
CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders(created_at);
CREATE INDEX IF NOT EXISTS orders_customer_phone_idx ON orders(customer_phone);

CREATE TABLE IF NOT EXISTS driver_settlements (
  id TEXT PRIMARY KEY NOT NULL,
  driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE RESTRICT,
  amount_collected REAL NOT NULL,
  amount_submitted REAL NOT NULL,
  driver_commission_earned REAL NOT NULL,
  remaining_balance REAL NOT NULL,
  notes TEXT,
  recorded_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  settlement_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS driver_settlements_driver_id_idx ON driver_settlements(driver_id);
CREATE INDEX IF NOT EXISTS driver_settlements_recorded_by_idx ON driver_settlements(recorded_by_user_id);
CREATE INDEX IF NOT EXISTS driver_settlements_date_idx ON driver_settlements(settlement_date);

-- Seed 4 core roles idempotently
INSERT OR IGNORE INTO roles (id, code, name_ar, name_en, description) VALUES
  ('11111111-1111-4111-8111-111111111101', 'SUPER_ADMIN', 'المدير الأعلى', 'Super Administrator', 'صلاحيات كاملة لإدارة النظام والمستخدمين والأدوار وسجل التدقيق.'),
  ('11111111-1111-4111-8111-111111111102', 'OPERATIONS_MANAGER', 'مدير العمليات', 'Operations Manager', 'إدارة العمليات اليومية والطلبات والسائقين.'),
  ('11111111-1111-4111-8111-111111111103', 'ORDER_ENTRY', 'موظف إدخال الطلبات', 'Order Entry Employee', 'تسجيل الطلبات الجديدة يدوياً وتحديث البيانات المسموح بها.'),
  ('11111111-1111-4111-8111-111111111104', 'ACCOUNTANT', 'المحاسب', 'Accountant', 'مراجعة العمليات المالية والتسويات وأرصدة السائقين.');

-- Seed default configurable system settings (YER: 1000 / 700 / 300)
INSERT OR IGNORE INTO system_settings (id, key, currency, default_delivery_fee, default_driver_commission, default_company_commission) VALUES
  ('22222222-2222-4222-8222-222222222201', 'default', 'YER', 1000, 700, 300);
