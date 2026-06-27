-- Automotive Quote Extensions Migration
-- Extends Quote and QuoteLineItem models to match Invoice automotive features

-- Add type column to quotes table (uses existing InvoiceType enum)
ALTER TABLE "quotes"
ADD COLUMN IF NOT EXISTS "type" "InvoiceType";

-- Add automotive columns to quote_line_items table
ALTER TABLE "quote_line_items"
ADD COLUMN IF NOT EXISTS "part_id" TEXT,
ADD COLUMN IF NOT EXISTS "source_branch_id" TEXT,
ADD COLUMN IF NOT EXISTS "fulfillment_status" "FulfillmentStatus",
ADD COLUMN IF NOT EXISTS "labor_hours" DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS "labor_rate" DECIMAL(15,2);

-- Add foreign key for part_id (if not exists)
DO $$ BEGIN
    ALTER TABLE "quote_line_items"
    ADD CONSTRAINT "quote_line_items_part_id_fkey"
    FOREIGN KEY ("part_id") REFERENCES "parts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add foreign key for source_branch_id (if not exists)
DO $$ BEGIN
    ALTER TABLE "quote_line_items"
    ADD CONSTRAINT "quote_line_items_source_branch_id_fkey"
    FOREIGN KEY ("source_branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add indexes for new columns
CREATE INDEX IF NOT EXISTS "quote_line_items_part_id_idx" ON "quote_line_items"("part_id");
CREATE INDEX IF NOT EXISTS "quote_line_items_source_branch_id_idx" ON "quote_line_items"("source_branch_id");
CREATE INDEX IF NOT EXISTS "quotes_type_idx" ON "quotes"("type");
