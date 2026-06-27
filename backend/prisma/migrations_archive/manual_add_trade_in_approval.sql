-- Manual migration: Add trade-in approval workflow
-- Created: 2026-01-22

-- Create ApprovalStatus enum
DO $$ BEGIN
  CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Add new notification types to NotificationType enum
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'trade_in_submitted';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'trade_in_appraised';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'trade_in_approval_requested';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'trade_in_approved';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'trade_in_rejected';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'trade_in_converted';

-- Create trade_in_approvals table
CREATE TABLE IF NOT EXISTS "trade_in_approvals" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "trade_in_id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "requested_by" TEXT NOT NULL,
  "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "threshold" DECIMAL(12, 2) NOT NULL,
  "offered_value" DECIMAL(12, 2) NOT NULL,
  "reason" TEXT,
  "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "approved_by" TEXT,
  "approved_at" TIMESTAMP(3),
  "rejected_by" TEXT,
  "rejected_at" TIMESTAMP(3),
  "notes" TEXT,

  CONSTRAINT "trade_in_approvals_trade_in_id_fkey" FOREIGN KEY ("trade_in_id") REFERENCES "trade_ins"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "trade_in_approvals_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Create indexes
CREATE INDEX IF NOT EXISTS "trade_in_approvals_trade_in_id_idx" ON "trade_in_approvals"("trade_in_id");
CREATE INDEX IF NOT EXISTS "trade_in_approvals_tenant_id_status_idx" ON "trade_in_approvals"("tenant_id", "status");
