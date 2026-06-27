-- Add default tax rate to tenant billing settings
ALTER TABLE "tenant_billing_settings" ADD COLUMN IF NOT EXISTS "default_tax_rate" DECIMAL(5,2) NOT NULL DEFAULT 15.00;
