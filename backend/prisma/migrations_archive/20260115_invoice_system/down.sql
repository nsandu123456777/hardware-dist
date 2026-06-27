-- Rollback: Invoice System (Phase 2A)
-- Description: Remove Invoice system, revert TenantBillingSettings and related schema changes
-- Date: 2026-01-16

-- ============================================
-- Part 1: Remove Foreign Keys from Extended Tables
-- ============================================

-- Remove bookings.invoice_id
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_invoice_id_fkey";
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_invoice_id_key";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "invoice_id";

-- Remove activities invoice fields
ALTER TABLE "activities" DROP CONSTRAINT IF EXISTS "activities_invoice_id_fkey";
DROP INDEX IF EXISTS "activities_tenant_id_invoice_id_idx";
ALTER TABLE "activities" DROP COLUMN IF EXISTS "invoice_event_type";
ALTER TABLE "activities" DROP COLUMN IF EXISTS "invoice_id";

-- Remove quotes.invoice_id
ALTER TABLE "quotes" DROP CONSTRAINT IF EXISTS "quotes_invoice_id_key";
ALTER TABLE "quotes" DROP COLUMN IF EXISTS "invoice_id";

-- ============================================
-- Part 2: Drop Payment Transactions Table
-- ============================================

DROP INDEX IF EXISTS "payment_transactions_external_id_idx";
DROP INDEX IF EXISTS "payment_transactions_booking_id_idx";
DROP INDEX IF EXISTS "payment_transactions_invoice_id_idx";
DROP INDEX IF EXISTS "payment_transactions_tenant_id_idx";

ALTER TABLE "payment_transactions" DROP CONSTRAINT IF EXISTS "payment_transactions_invoice_id_fkey";
ALTER TABLE "payment_transactions" DROP CONSTRAINT IF EXISTS "payment_transactions_tenant_id_fkey";

DROP TABLE IF EXISTS "payment_transactions";

-- ============================================
-- Part 3: Drop Invoice Recipients Table
-- ============================================

DROP INDEX IF EXISTS "invoice_recipients_token_idx";
DROP INDEX IF EXISTS "invoice_recipients_invoice_id_idx";

ALTER TABLE "invoice_recipients" DROP CONSTRAINT IF EXISTS "invoice_recipients_invoice_id_fkey";
ALTER TABLE "invoice_recipients" DROP CONSTRAINT IF EXISTS "invoice_recipients_token_key";

DROP TABLE IF EXISTS "invoice_recipients";

-- ============================================
-- Part 4: Drop Invoice Line Items Table
-- ============================================

DROP INDEX IF EXISTS "invoice_line_items_product_id_idx";
DROP INDEX IF EXISTS "invoice_line_items_invoice_id_idx";

ALTER TABLE "invoice_line_items" DROP CONSTRAINT IF EXISTS "invoice_line_items_product_id_fkey";
ALTER TABLE "invoice_line_items" DROP CONSTRAINT IF EXISTS "invoice_line_items_invoice_id_fkey";

DROP TABLE IF EXISTS "invoice_line_items";

-- ============================================
-- Part 5: Drop Invoices Table
-- ============================================

DROP INDEX IF EXISTS "invoices_tenant_id_company_id_idx";
DROP INDEX IF EXISTS "invoices_tenant_id_contact_id_idx";
DROP INDEX IF EXISTS "invoices_tenant_id_due_date_idx";
DROP INDEX IF EXISTS "invoices_tenant_id_status_idx";
DROP INDEX IF EXISTS "invoices_tenant_id_idx";

ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_template_id_fkey";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_conversation_id_fkey";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_promotion_id_fkey";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_contact_id_fkey";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_company_id_fkey";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_deal_id_fkey";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_quote_id_fkey";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_tenant_id_fkey";

ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_conversation_id_key";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_public_token_key";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_booking_id_key";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_quote_id_key";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_tenant_id_invoice_number_key";

DROP TABLE IF EXISTS "invoices";

-- ============================================
-- Part 6: Drop TenantBillingSettings Table
-- ============================================

ALTER TABLE "tenant_billing_settings" DROP CONSTRAINT IF EXISTS "tenant_billing_settings_tenant_id_fkey";
ALTER TABLE "tenant_billing_settings" DROP CONSTRAINT IF EXISTS "tenant_billing_settings_tenant_id_key";

DROP TABLE IF EXISTS "tenant_billing_settings";

-- ============================================
-- Part 7: Drop Enums
-- ============================================

-- Note: We cannot remove 'invoice_event' from ActivityType enum once added
-- This is a PostgreSQL limitation - enum values cannot be dropped
-- We leave it in place (harmless if unused)

DROP TYPE IF EXISTS "InvoiceEventType";
DROP TYPE IF EXISTS "PaymentTransactionStatus";
DROP TYPE IF EXISTS "PaymentMethod";
DROP TYPE IF EXISTS "InvoiceRecipientType";
DROP TYPE IF EXISTS "InvoiceStatus";
DROP TYPE IF EXISTS "InvoiceNumberFormat";
