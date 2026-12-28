-- MOVIX Management - Phase 3 Migration: Finance, Settlements & System Settings (PostgreSQL)

-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SETTLEMENT_RECORDED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SETTINGS_UPDATED';

-- CreateTable
CREATE TABLE "system_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" VARCHAR(50) NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'YER',
    "default_delivery_fee" DECIMAL(12,2) NOT NULL DEFAULT 1000,
    "default_driver_commission" DECIMAL(12,2) NOT NULL DEFAULT 700,
    "default_company_commission" DECIMAL(12,2) NOT NULL DEFAULT 300,
    "updated_by_user_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_settlements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "driver_id" UUID NOT NULL,
    "amount_collected" DECIMAL(12,2) NOT NULL,
    "amount_submitted" DECIMAL(12,2) NOT NULL,
    "driver_commission_earned" DECIMAL(12,2) NOT NULL,
    "remaining_balance" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,
    "recorded_by_user_id" UUID NOT NULL,
    "settlement_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_settlements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_key_key" ON "system_settings"("key");
CREATE INDEX "driver_settlements_driver_id_idx" ON "driver_settlements"("driver_id");
CREATE INDEX "driver_settlements_recorded_by_user_id_idx" ON "driver_settlements"("recorded_by_user_id");
CREATE INDEX "driver_settlements_settlement_date_idx" ON "driver_settlements"("settlement_date");

-- AddForeignKey
ALTER TABLE "system_settings" ADD CONSTRAINT "system_settings_updated_by_user_id_fkey"
    FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "driver_settlements" ADD CONSTRAINT "driver_settlements_driver_id_fkey"
    FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "driver_settlements" ADD CONSTRAINT "driver_settlements_recorded_by_user_id_fkey"
    FOREIGN KEY ("recorded_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Seed default configurable settings row
INSERT INTO "system_settings" ("key", "currency", "default_delivery_fee", "default_driver_commission", "default_company_commission", "updated_at")
VALUES ('default', 'YER', 1000.00, 700.00, 300.00, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
