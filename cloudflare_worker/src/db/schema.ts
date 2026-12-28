import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const roles = sqliteTable('roles', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  nameAr: text('name_ar').notNull(),
  nameEn: text('name_en').notNull(),
  description: text('description'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    fullName: text('full_name').notNull(),
    email: text('email').notNull().unique(),
    phone: text('phone').unique(),
    passwordHash: text('password_hash').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    roleId: text('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'restrict' }),
    lastLoginAt: text('last_login_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => ({
    roleIdIdx: index('users_role_id_idx').on(t.roleId),
    isActiveIdx: index('users_is_active_idx').on(t.isActive),
    emailIdx: index('users_email_idx').on(t.email),
  }),
);

export const refreshSessions = sqliteTable(
  'refresh_sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    userAgent: text('user_agent'),
    ipAddress: text('ip_address'),
    expiresAt: text('expires_at').notNull(),
    revokedAt: text('revoked_at'),
    createdAt: text('created_at').notNull(),
  },
  (t) => ({
    userIdIdx: index('refresh_sessions_user_id_idx').on(t.userId),
    expiresAtIdx: index('refresh_sessions_expires_at_idx').on(t.expiresAt),
  }),
);

export const auditLogs = sqliteTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    actorUserId: text('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    summary: text('summary').notNull(),
    metadata: text('metadata'),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: text('created_at').notNull(),
  },
  (t) => ({
    actorIdx: index('audit_logs_actor_user_id_idx').on(t.actorUserId),
    actionIdx: index('audit_logs_action_idx').on(t.action),
    createdAtIdx: index('audit_logs_created_at_idx').on(t.createdAt),
  }),
);

export const systemSettings = sqliteTable('system_settings', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  currency: text('currency').notNull().default('YER'),
  defaultDeliveryFee: real('default_delivery_fee').notNull().default(1000),
  defaultDriverCommission: real('default_driver_commission').notNull().default(700),
  defaultCompanyCommission: real('default_company_commission').notNull().default(300),
  updatedByUserId: text('updated_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const drivers = sqliteTable(
  'drivers',
  {
    id: text('id').primaryKey(),
    fullName: text('full_name').notNull(),
    phone: text('phone').notNull().unique(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    employmentStatus: text('employment_status').notNull().default('ACTIVE'),
    passwordHash: text('password_hash'),
    lastLoginAt: text('last_login_at'),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => ({
    phoneIdx: index('drivers_phone_idx').on(t.phone),
    isActiveIdx: index('drivers_is_active_idx').on(t.isActive),
    statusIdx: index('drivers_employment_status_idx').on(t.employmentStatus),
  }),
);

export const orders = sqliteTable(
  'orders',
  {
    id: text('id').primaryKey(),
    orderCode: text('order_code').notNull().unique(),
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    customerNotes: text('customer_notes'),
    storeName: text('store_name').notNull(),
    storePhone: text('store_phone'),
    pickupAddress: text('pickup_address').notNull(),
    deliveryAddress: text('delivery_address').notNull(),
    deliveryInstructions: text('delivery_instructions'),
    category: text('category').notNull(),
    deliveryFee: real('delivery_fee').notNull(),
    driverCommission: real('driver_commission').notNull(),
    companyCommission: real('company_commission').notNull(),
    paymentMethod: text('payment_method').notNull().default('CASH_ON_DELIVERY'),
    paymentStatus: text('payment_status').notNull().default('PENDING'),
    status: text('status').notNull().default('NEW'),
    assignedDriverId: text('assigned_driver_id').references(() => drivers.id, {
      onDelete: 'set null',
    }),
    createdByUserId: text('created_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    assignedAt: text('assigned_at'),
    deliveredAt: text('delivered_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => ({
    orderCodeIdx: index('orders_order_code_idx').on(t.orderCode),
    statusIdx: index('orders_status_idx').on(t.status),
    driverIdx: index('orders_assigned_driver_id_idx').on(t.assignedDriverId),
    customerPhoneIdx: index('orders_customer_phone_idx').on(t.customerPhone),
    createdAtIdx: index('orders_created_at_idx').on(t.createdAt),
  }),
);

export const driverSettlements = sqliteTable(
  'driver_settlements',
  {
    id: text('id').primaryKey(),
    driverId: text('driver_id')
      .notNull()
      .references(() => drivers.id, { onDelete: 'restrict' }),
    amountCollected: real('amount_collected').notNull(),
    amountSubmitted: real('amount_submitted').notNull(),
    driverCommissionEarned: real('driver_commission_earned').notNull(),
    remainingBalance: real('remaining_balance').notNull(),
    notes: text('notes'),
    recordedByUserId: text('recorded_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    settlementDate: text('settlement_date').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => ({
    driverIdx: index('driver_settlements_driver_id_idx').on(t.driverId),
    dateIdx: index('driver_settlements_date_idx').on(t.settlementDate),
  }),
);
