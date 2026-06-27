-- Add variant_id to campaign_sends table for A/B testing tracking
-- This allows tracking which A/B test variant each email was sent with

-- Add the variant_id column (TEXT to match ab_test_variants.id which is String in Prisma)
ALTER TABLE "campaign_sends" ADD COLUMN "variant_id" TEXT;

-- Create index for variant lookups
CREATE INDEX "campaign_sends_variant_id_idx" ON "campaign_sends"("variant_id");

-- Add foreign key constraint
ALTER TABLE "campaign_sends"
ADD CONSTRAINT "campaign_sends_variant_id_fkey"
FOREIGN KEY ("variant_id")
REFERENCES "ab_test_variants"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;
