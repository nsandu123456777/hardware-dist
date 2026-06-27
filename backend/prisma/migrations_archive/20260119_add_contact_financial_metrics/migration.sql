-- Add financial metrics to Contact model (denormalized cache fields)

ALTER TABLE "contacts"
ADD COLUMN IF NOT EXISTS "total_revenue" DECIMAL(15, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS "outstanding_balance" DECIMAL(15, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS "quote_value_pending" DECIMAL(15, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS "paid_bookings_total" DECIMAL(15, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS "deal_pipeline_value" DECIMAL(15, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS "active_sequences_count" INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS "financial_metrics_updated_at" TIMESTAMP;

-- Indexes for sorting/filtering by financial metrics
CREATE INDEX IF NOT EXISTS "contacts_tenant_id_total_revenue_idx" ON "contacts"("tenant_id", "total_revenue");
CREATE INDEX IF NOT EXISTS "contacts_tenant_id_outstanding_balance_idx" ON "contacts"("tenant_id", "outstanding_balance");
