-- CreateEnum
CREATE TYPE "MarketingSource" AS ENUM (
  'GOOGLE',
  'FACEBOOK',
  'INSTAGRAM',
  'TIKTOK',
  'AUTOTRADER',
  'CARS_COZA',
  'REFERRAL',
  'WALK_IN',
  'REPEAT_CUSTOMER',
  'RADIO',
  'TV',
  'PRINT',
  'BILLBOARD',
  'EMAIL',
  'SMS',
  'OTHER'
);

-- AlterTable
ALTER TABLE "test_drives" ADD COLUMN "marketing_source" "MarketingSource";
ALTER TABLE "test_drives" ADD COLUMN "marketing_source_other" TEXT;

-- CreateIndex
CREATE INDEX "test_drives_tenant_id_marketing_source_idx" ON "test_drives"("tenant_id", "marketing_source");
