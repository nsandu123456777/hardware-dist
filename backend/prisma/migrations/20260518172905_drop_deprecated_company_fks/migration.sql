-- Cleanup: drop FK constraints + indexes for deprecated Contact.companyId,
-- Deal.companyId, Quote.companyId, Invoice.companyId, Activity.companyId,
-- Booking.companyId.
--
-- Background: the Feb 2026 "automotive separation" removed the Company
-- relations from the Prisma schema (the column was kept for back-compat,
-- but the relation was commented out — see `// @@index([companyId])
-- -- index kept but relation removed` annotations in schema.prisma).
-- The DB-level FK constraints and indexes were never dropped.
--
-- This migration brings the database into sync with the schema. Written
-- idempotently (`IF EXISTS`) so it's a no-op for client databases that
-- already had the cleanup folded into an earlier migration (e.g. NSA fork
-- absorbed these drops into 20260518141316_add_security_module).
--
-- Plus: two unused tenants default-template indexes that were created
-- when the columns landed but are never queried.

-- DropForeignKey
ALTER TABLE "activities" DROP CONSTRAINT IF EXISTS "activities_company_id_fkey";
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_company_id_fkey";
ALTER TABLE "contacts" DROP CONSTRAINT IF EXISTS "contacts_company_id_fkey";
ALTER TABLE "deals" DROP CONSTRAINT IF EXISTS "deals_company_id_fkey";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_company_id_fkey";
ALTER TABLE "quotes" DROP CONSTRAINT IF EXISTS "quotes_company_id_fkey";

-- DropIndex
DROP INDEX IF EXISTS "activities_tenant_id_company_id_idx";
DROP INDEX IF EXISTS "bookings_company_id_idx";
DROP INDEX IF EXISTS "contacts_tenant_id_company_id_idx";
DROP INDEX IF EXISTS "deals_company_id_idx";
DROP INDEX IF EXISTS "invoices_tenant_id_company_id_idx";
DROP INDEX IF EXISTS "quotes_company_id_idx";
DROP INDEX IF EXISTS "tenants_default_invoice_template_id_idx";
DROP INDEX IF EXISTS "tenants_default_quote_template_id_idx";
