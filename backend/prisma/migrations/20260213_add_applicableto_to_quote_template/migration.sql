-- CreateEnum: ApplicableTo for document templates
CREATE TYPE "ApplicableTo" AS ENUM ('QUOTE', 'INVOICE', 'BOTH');

-- Add applicableTo column to quote_templates table
ALTER TABLE "quote_templates" ADD COLUMN "applicable_to" "ApplicableTo" NOT NULL DEFAULT 'BOTH';

-- Create index for filtering by applicableTo
CREATE INDEX "quote_templates_tenant_id_applicable_to_idx" ON "quote_templates"("tenant_id", "applicable_to");
