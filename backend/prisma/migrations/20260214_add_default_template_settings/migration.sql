-- Add default template settings to tenants table
-- Note: quote_templates.id is TEXT (not UUID), so we use TEXT here
ALTER TABLE "tenants" ADD COLUMN "default_quote_template_id" TEXT;
ALTER TABLE "tenants" ADD COLUMN "default_invoice_template_id" TEXT;

-- Add foreign key constraints with ON DELETE SET NULL
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_default_quote_template_id_fkey"
  FOREIGN KEY ("default_quote_template_id") REFERENCES "quote_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "tenants" ADD CONSTRAINT "tenants_default_invoice_template_id_fkey"
  FOREIGN KEY ("default_invoice_template_id") REFERENCES "quote_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Add indexes for efficient lookups
CREATE INDEX "tenants_default_quote_template_id_idx" ON "tenants"("default_quote_template_id");
CREATE INDEX "tenants_default_invoice_template_id_idx" ON "tenants"("default_invoice_template_id");
