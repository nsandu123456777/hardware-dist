-- Automotive Invoice Extensions Migration
-- Adds InvoiceType, FulfillmentStatus enums and extends Invoice/InvoiceLineItem models

-- Create InvoiceType enum (if not exists)
DO $$ BEGIN
    CREATE TYPE "InvoiceType" AS ENUM ('vehicle_sale', 'service', 'general');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create FulfillmentStatus enum (if not exists)
DO $$ BEGIN
    CREATE TYPE "FulfillmentStatus" AS ENUM ('available', 'pending_transfer', 'in_transit', 'received', 'fulfilled');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Extend LineItemType enum with new values (safe - IF NOT EXISTS)
ALTER TYPE "LineItemType" ADD VALUE IF NOT EXISTS 'part';
ALTER TYPE "LineItemType" ADD VALUE IF NOT EXISTS 'sublet';
ALTER TYPE "LineItemType" ADD VALUE IF NOT EXISTS 'discount';

-- Add automotive columns to invoices table
ALTER TABLE "invoices"
ADD COLUMN IF NOT EXISTS "invoice_type" "InvoiceType",
ADD COLUMN IF NOT EXISTS "repair_order_id" TEXT,
ADD COLUMN IF NOT EXISTS "mileage_in" INTEGER,
ADD COLUMN IF NOT EXISTS "mileage_out" INTEGER,
ADD COLUMN IF NOT EXISTS "technician_id" TEXT;

-- Add automotive columns to invoice_line_items table
ALTER TABLE "invoice_line_items"
ADD COLUMN IF NOT EXISTS "part_id" TEXT,
ADD COLUMN IF NOT EXISTS "source_branch_id" TEXT,
ADD COLUMN IF NOT EXISTS "fulfillment_status" "FulfillmentStatus",
ADD COLUMN IF NOT EXISTS "labor_hours" DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS "labor_rate" DECIMAL(15,2);

-- Add foreign key for source_branch_id (if not exists)
DO $$ BEGIN
    ALTER TABLE "invoice_line_items"
    ADD CONSTRAINT "invoice_line_items_source_branch_id_fkey"
    FOREIGN KEY ("source_branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add index for source_branch_id (if not exists)
CREATE INDEX IF NOT EXISTS "invoice_line_items_source_branch_id_idx" ON "invoice_line_items"("source_branch_id");
