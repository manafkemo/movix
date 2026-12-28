-- MOVIX Management - Phase 2 Migration: Drivers & Orders (PostgreSQL)

-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'DRIVER_CREATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'DRIVER_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'DRIVER_ACTIVATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'DRIVER_DEACTIVATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORDER_CREATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORDER_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORDER_STATUS_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORDER_ASSIGNED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORDER_REASSIGNED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORDER_UNASSIGNED';

-- CreateEnum
CREATE TYPE "DriverEmploymentStatus" AS ENUM ('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM (
    'NEW',
    'PENDING',
    'ASSIGNED',
    'ACCEPTED',
    'PICKED_UP',
    'ON_THE_WAY',
    'DELIVERED',
    'FAILED',
    'CANCELLED',
    'RETURNED'
);

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH_ON_DELIVERY', 'PREPAID', 'BANK_TRANSFER', 'OTHER');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'COLLECTED', 'SETTLED', 'WAIVED');

-- CreateTable
CREATE TABLE "drivers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "full_name" VARCHAR(150) NOT NULL,
    "phone" VARCHAR(30) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "employment_status" "DriverEmploymentStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "drivers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_code" VARCHAR(40) NOT NULL,
    "customer_name" VARCHAR(150) NOT NULL,
    "customer_phone" VARCHAR(30) NOT NULL,
    "customer_notes" TEXT,
    "store_name" VARCHAR(150) NOT NULL,
    "store_phone" VARCHAR(30),
    "pickup_address" VARCHAR(300) NOT NULL,
    "delivery_address" VARCHAR(300) NOT NULL,
    "delivery_instructions" TEXT,
    "category" VARCHAR(80) NOT NULL,
    "delivery_fee" DECIMAL(12,2) NOT NULL,
    "driver_commission" DECIMAL(12,2) NOT NULL,
    "company_commission" DECIMAL(12,2) NOT NULL,
    "payment_method" "PaymentMethod" NOT NULL DEFAULT 'CASH_ON_DELIVERY',
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "status" "OrderStatus" NOT NULL DEFAULT 'NEW',
    "assigned_driver_id" UUID,
    "created_by_user_id" UUID NOT NULL,
    "assigned_at" TIMESTAMP(3),
    "delivered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "drivers_phone_key" ON "drivers"("phone");
CREATE INDEX "drivers_is_active_idx" ON "drivers"("is_active");
CREATE INDEX "drivers_employment_status_idx" ON "drivers"("employment_status");

CREATE UNIQUE INDEX "orders_order_code_key" ON "orders"("order_code");
CREATE INDEX "orders_status_idx" ON "orders"("status");
CREATE INDEX "orders_assigned_driver_id_idx" ON "orders"("assigned_driver_id");
CREATE INDEX "orders_created_by_user_id_idx" ON "orders"("created_by_user_id");
CREATE INDEX "orders_created_at_idx" ON "orders"("created_at");
CREATE INDEX "orders_customer_phone_idx" ON "orders"("customer_phone");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_assigned_driver_id_fkey"
    FOREIGN KEY ("assigned_driver_id") REFERENCES "drivers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "orders" ADD CONSTRAINT "orders_created_by_user_id_fkey"
    FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
