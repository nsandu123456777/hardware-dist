-- Add PayFast fields to tenant_billing_settings
ALTER TABLE tenant_billing_settings
ADD COLUMN IF NOT EXISTS payfast_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS payfast_merchant_id VARCHAR(100),
ADD COLUMN IF NOT EXISTS payfast_merchant_key VARCHAR(100),
ADD COLUMN IF NOT EXISTS payfast_passphrase VARCHAR(100),
ADD COLUMN IF NOT EXISTS payfast_sandbox BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS payfast_webhook_secret VARCHAR(100),
ADD COLUMN IF NOT EXISTS native_payment_enabled BOOLEAN DEFAULT false;

-- Add comment for documentation
COMMENT ON COLUMN tenant_billing_settings.payfast_enabled IS 'Enable PayFast payment gateway integration';
COMMENT ON COLUMN tenant_billing_settings.payfast_sandbox IS 'Use PayFast sandbox mode (true) or production (false)';
COMMENT ON COLUMN tenant_billing_settings.native_payment_enabled IS 'Future: Enable native payment partner integration';
