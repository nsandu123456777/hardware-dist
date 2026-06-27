-- Make branch_id optional on fi_claims table
-- This allows generating public claim links without pre-selecting a branch
-- The customer will select a branch on the public form before submission

-- Drop the foreign key constraint first
ALTER TABLE "fi_claims" DROP CONSTRAINT IF EXISTS "fi_claims_branch_id_fkey";

-- Make the column nullable
ALTER TABLE "fi_claims" ALTER COLUMN "branch_id" DROP NOT NULL;

-- Re-add the foreign key constraint (allowing NULL)
ALTER TABLE "fi_claims"
  ADD CONSTRAINT "fi_claims_branch_id_fkey"
  FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
