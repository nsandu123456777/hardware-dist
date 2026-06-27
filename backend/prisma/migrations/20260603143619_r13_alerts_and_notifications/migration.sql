-- CreateEnum
CREATE TYPE "AlertTriggerType" AS ENUM ('expiry_30d', 'expiry_60d', 'quote_overdue', 'invoice_overdue', 'conflict_detected', 'contractor_off_roster', 'high_value_quote_received');

-- CreateEnum
CREATE TYPE "NotificationSeverity" AS ENUM ('low', 'medium', 'high');

-- CreateTable
CREATE TABLE "alert_rules" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "trigger_type" "AlertTriggerType" NOT NULL,
    "trigger_threshold_days" INTEGER,
    "trigger_threshold_value" DECIMAL(15,2),
    "channels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "recipient_user_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "last_fired_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "alert_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alert_notifications" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "alert_rule_id" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "severity" "NotificationSeverity" NOT NULL DEFAULT 'medium',
    "link_url" TEXT,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alert_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "alert_rules_tenant_id_enabled_idx" ON "alert_rules"("tenant_id", "enabled");

-- CreateIndex
CREATE INDEX "alert_notifications_tenant_id_user_id_read_at_idx" ON "alert_notifications"("tenant_id", "user_id", "read_at");

-- CreateIndex
CREATE INDEX "alert_notifications_tenant_id_created_at_idx" ON "alert_notifications"("tenant_id", "created_at");

-- AddForeignKey
ALTER TABLE "alert_rules" ADD CONSTRAINT "alert_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_notifications" ADD CONSTRAINT "alert_notifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_notifications" ADD CONSTRAINT "alert_notifications_alert_rule_id_fkey" FOREIGN KEY ("alert_rule_id") REFERENCES "alert_rules"("id") ON DELETE SET NULL ON UPDATE CASCADE;
