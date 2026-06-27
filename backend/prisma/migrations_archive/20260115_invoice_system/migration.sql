-- Migration: Invoice System (Phase 2A)
-- Description: Add TenantBillingSettings, rename QuoteTemplate to DocumentTemplate,
--              add Invoice system with line items, recipients, and payment transactions
-- Date: 2026-01-15

-- ============================================
-- Part 1: Create Enums
-- ============================================

-- Invoice number format enum
DO $$ BEGIN
    CREATE TYPE "InvoiceNumberFormat" AS ENUM ('prefix_year_seq', 'prefix_seq', 'year_seq', 'seq_only');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Invoice status enum
DO $$ BEGIN
    CREATE TYPE "InvoiceStatus" AS ENUM ('draft', 'sent', 'viewed', 'paid', 'partially_paid', 'overdue', 'cancelled', 'written_off');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Invoice recipient type enum
DO $$ BEGIN
    CREATE TYPE "InvoiceRecipientType" AS ENUM ('to', 'cc', 'bcc');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Payment method enum
DO $$ BEGIN
    CREATE TYPE "PaymentMethod" AS ENUM ('bank_transfer', 'card', 'cash', 'payfast', 'eft', 'cheque', 'other');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Payment transaction status enum
DO $$ BEGIN
    CREATE TYPE "PaymentTransactionStatus" AS ENUM ('pending', 'completed', 'failed', 'refunded');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Invoice event type enum (for activities)
DO $$ BEGIN
    CREATE TYPE "InvoiceEventType" AS ENUM ('created', 'sent', 'viewed', 'paid', 'partially_paid', 'overdue', 'cancelled', 'reminder_sent', 'payment_recorded');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add invoice_event to ActivityType enum if not exists
DO $$ BEGIN
    ALTER TYPE "ActivityType" ADD VALUE IF NOT EXISTS 'invoice_event';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ============================================
-- Part 2: Create TenantBillingSettings Table
-- ============================================

CREATE TABLE IF NOT EXISTS "tenant_billing_settings" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,

    -- Legal/Tax Information
    "vat_number" VARCHAR(50),
    "company_registration" VARCHAR(100),
    "tax_exempt" BOOLEAN NOT NULL DEFAULT false,

    -- Primary Bank Account
    "bank_name" VARCHAR(100),
    "bank_account_name" VARCHAR(200),
    "bank_account_number" VARCHAR(50),
    "bank_branch_code" VARCHAR(20),
    "bank_swift_code" VARCHAR(20),

    -- Invoice Defaults
    "default_payment_terms_days" INTEGER NOT NULL DEFAULT 30,
    "default_invoice_notes" TEXT,
    "default_payment_instructions" TEXT,

    -- Invoice Numbering
    "invoice_number_prefix" VARCHAR(20) NOT NULL DEFAULT 'INV',
    "invoice_number_format" "InvoiceNumberFormat" NOT NULL DEFAULT 'prefix_year_seq',
    "invoice_number_padding" INTEGER NOT NULL DEFAULT 4,
    "next_invoice_sequence" INTEGER NOT NULL DEFAULT 1,

    -- Overdue Settings
    "overdue_reminder_enabled" BOOLEAN NOT NULL DEFAULT false,
    "overdue_reminder_days" INTEGER[] NOT NULL DEFAULT ARRAY[7, 14, 30],

    -- Audit
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_billing_settings_pkey" PRIMARY KEY ("id")
);

-- Add unique constraint for tenant_id
ALTER TABLE "tenant_billing_settings" ADD CONSTRAINT "tenant_billing_settings_tenant_id_key" UNIQUE ("tenant_id");

-- Add foreign key to tenants
ALTER TABLE "tenant_billing_settings" ADD CONSTRAINT "tenant_billing_settings_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================
-- Part 3: DocumentTemplate (DEFERRED)
-- ============================================
-- NOTE: The rename from QuoteTemplate to DocumentTemplate has been DEFERRED.
-- The existing quote_templates table remains unchanged.
-- Shared templates for quotes and invoices will be implemented in a future phase.
--
-- REVERTED ON 2026-01-15: The rename was causing issues because the codebase
-- still references QuoteTemplate/quote_templates. The following was rolled back:
-- - ALTER TABLE "quote_templates" RENAME TO "document_templates";
-- - Added columns: document_types, default_payment_terms_days, show_bank_details, show_vat_number
--
-- For now, invoices will use a separate template system or reference quote_templates directly.

-- ============================================
-- Part 4: Create Invoice Table
-- ============================================

CREATE TABLE IF NOT EXISTS "invoices" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "invoice_number" VARCHAR(50) NOT NULL,

    -- Source - Where did this invoice come from?
    "quote_id" TEXT,
    "booking_id" TEXT,
    "deal_id" TEXT,

    -- Customer
    "company_id" TEXT,
    "contact_id" TEXT,

    -- Billing Details (snapshot at invoice time)
    "billing_name" VARCHAR(500) NOT NULL,
    "billing_email" VARCHAR(255) NOT NULL,
    "billing_address" TEXT,

    -- Status
    "status" "InvoiceStatus" NOT NULL DEFAULT 'draft',

    -- Dates
    "issue_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_date" TIMESTAMP(3) NOT NULL,
    "paid_at" TIMESTAMP(3),

    -- Amounts
    "subtotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "discount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'ZAR',
    "amount_paid" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "amount_due" DECIMAL(15,2) NOT NULL DEFAULT 0,

    -- Promotion
    "promotion_id" TEXT,
    "promotion_code" VARCHAR(50),
    "promotion_discount" DECIMAL(15,2),

    -- Content
    "notes" TEXT,
    "internal_notes" TEXT,
    "terms" TEXT,
    "payment_instructions" TEXT,

    -- Public Access
    "public_token" TEXT,
    "public_token_expires_at" TIMESTAMP(3),

    -- PDF Storage
    "pdf_key" TEXT,
    "pdf_generated_at" TIMESTAMP(3),

    -- Communication
    "sent_at" TIMESTAMP(3),
    "viewed_at" TIMESTAMP(3),
    "conversation_id" TEXT,

    -- Overdue tracking
    "last_reminder_sent_at" TIMESTAMP(3),
    "reminder_count" INTEGER NOT NULL DEFAULT 0,

    -- Template
    "template_id" TEXT,

    -- Finalization (immutability lock)
    "finalized_at" TIMESTAMP(3),
    "finalized_by" TEXT,

    -- Audit
    "owner_id" TEXT NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- Add unique constraints
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_tenant_id_invoice_number_key" UNIQUE ("tenant_id", "invoice_number");
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_quote_id_key" UNIQUE ("quote_id");
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_booking_id_key" UNIQUE ("booking_id");
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_public_token_key" UNIQUE ("public_token");
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_conversation_id_key" UNIQUE ("conversation_id");

-- Add indexes
CREATE INDEX IF NOT EXISTS "invoices_tenant_id_idx" ON "invoices"("tenant_id");
CREATE INDEX IF NOT EXISTS "invoices_tenant_id_status_idx" ON "invoices"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "invoices_tenant_id_due_date_idx" ON "invoices"("tenant_id", "due_date");
CREATE INDEX IF NOT EXISTS "invoices_tenant_id_contact_id_idx" ON "invoices"("tenant_id", "contact_id");
CREATE INDEX IF NOT EXISTS "invoices_tenant_id_company_id_idx" ON "invoices"("tenant_id", "company_id");

-- Add foreign keys
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_quote_id_fkey"
    FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_deal_id_fkey"
    FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_company_id_fkey"
    FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_contact_id_fkey"
    FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_promotion_id_fkey"
    FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_conversation_id_fkey"
    FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_template_id_fkey"
    FOREIGN KEY ("template_id") REFERENCES "quote_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================
-- Part 5: Create InvoiceLineItem Table
-- ============================================

CREATE TABLE IF NOT EXISTS "invoice_line_items" (
    "id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "product_id" TEXT,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(15,2) NOT NULL DEFAULT 1,
    "unit_price" DECIMAL(15,2) NOT NULL,
    "discount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "tax_rate" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "total" DECIMAL(15,2) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    -- Dynamic pricing fields (same as QuoteLineItem)
    "original_quantity" DECIMAL(15,2),
    "primary_unit" VARCHAR(50),
    "variable_values" JSONB,
    "calculation_breakdown" JSONB,

    CONSTRAINT "invoice_line_items_pkey" PRIMARY KEY ("id")
);

-- Add indexes
CREATE INDEX IF NOT EXISTS "invoice_line_items_invoice_id_idx" ON "invoice_line_items"("invoice_id");
CREATE INDEX IF NOT EXISTS "invoice_line_items_product_id_idx" ON "invoice_line_items"("product_id");

-- Add foreign keys
ALTER TABLE "invoice_line_items" ADD CONSTRAINT "invoice_line_items_invoice_id_fkey"
    FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invoice_line_items" ADD CONSTRAINT "invoice_line_items_product_id_fkey"
    FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================
-- Part 6: Create InvoiceRecipient Table
-- ============================================

CREATE TABLE IF NOT EXISTS "invoice_recipients" (
    "id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "type" "InvoiceRecipientType" NOT NULL,
    "token" TEXT NOT NULL,
    "token_expires_at" TIMESTAMP(3),
    "viewed_at" TIMESTAMP(3),
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "last_viewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoice_recipients_pkey" PRIMARY KEY ("id")
);

-- Add unique constraint for token
ALTER TABLE "invoice_recipients" ADD CONSTRAINT "invoice_recipients_token_key" UNIQUE ("token");

-- Add indexes
CREATE INDEX IF NOT EXISTS "invoice_recipients_invoice_id_idx" ON "invoice_recipients"("invoice_id");
CREATE INDEX IF NOT EXISTS "invoice_recipients_token_idx" ON "invoice_recipients"("token");

-- Add foreign key
ALTER TABLE "invoice_recipients" ADD CONSTRAINT "invoice_recipients_invoice_id_fkey"
    FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================
-- Part 7: Create PaymentTransaction Table
-- ============================================

CREATE TABLE IF NOT EXISTS "payment_transactions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,

    -- What is being paid
    "invoice_id" TEXT,
    "booking_id" TEXT,

    -- Payment details
    "amount" DECIMAL(15,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'ZAR',
    "payment_method" "PaymentMethod" NOT NULL,
    "reference" VARCHAR(255),

    -- Status
    "status" "PaymentTransactionStatus" NOT NULL DEFAULT 'completed',

    -- Timestamps
    "paid_at" TIMESTAMP(3) NOT NULL,

    -- Notes
    "notes" TEXT,

    -- For PayFast integration (Phase 2B)
    "external_id" VARCHAR(255),
    "provider_id" TEXT,
    "webhook_payload" JSONB,

    -- Audit
    "recorded_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id")
);

-- Add indexes
CREATE INDEX IF NOT EXISTS "payment_transactions_tenant_id_idx" ON "payment_transactions"("tenant_id");
CREATE INDEX IF NOT EXISTS "payment_transactions_invoice_id_idx" ON "payment_transactions"("invoice_id");
CREATE INDEX IF NOT EXISTS "payment_transactions_booking_id_idx" ON "payment_transactions"("booking_id");
CREATE INDEX IF NOT EXISTS "payment_transactions_external_id_idx" ON "payment_transactions"("external_id");

-- Add foreign keys
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_invoice_id_fkey"
    FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================
-- Part 8: Add Invoice Reference to Quote
-- ============================================

-- Add invoice_id column to quotes table for bidirectional link
ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "invoice_id" TEXT;

-- Add unique constraint (one quote = one invoice max)
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_invoice_id_key" UNIQUE ("invoice_id");

-- Note: We don't add FK here because it would be circular with invoices.quote_id
-- The bidirectional relationship is managed at application level

-- ============================================
-- Part 9: Add Invoice Reference to Activity
-- ============================================

-- Add invoice event fields to activities table
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "invoice_id" TEXT;
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "invoice_event_type" "InvoiceEventType";

-- Add index for invoice activities
CREATE INDEX IF NOT EXISTS "activities_tenant_id_invoice_id_idx" ON "activities"("tenant_id", "invoice_id");

-- Add foreign key for invoice
ALTER TABLE "activities" ADD CONSTRAINT "activities_invoice_id_fkey"
    FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================
-- Part 10: Add Invoice Reference to Booking
-- ============================================

-- Add invoice_id column to bookings table
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "invoice_id" TEXT;

-- Add unique constraint (one booking = one invoice max)
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_invoice_id_key" UNIQUE ("invoice_id");

-- Add foreign key
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_invoice_id_fkey"
    FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;
