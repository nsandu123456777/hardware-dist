-- CreateEnum
CREATE TYPE "RecurrenceFrequency" AS ENUM ('none', 'daily', 'weekly', 'monthly', 'custom');

-- AlterTable
ALTER TABLE "activities" ADD COLUMN "recurrence_frequency" "RecurrenceFrequency" NOT NULL DEFAULT 'none',
ADD COLUMN "recurrence_day_of_week" INTEGER,
ADD COLUMN "recurrence_day_of_month" INTEGER,
ADD COLUMN "recurrence_interval" INTEGER,
ADD COLUMN "recurrence_unit" TEXT,
ADD COLUMN "recurrence_end_date" TIMESTAMP(3),
ADD COLUMN "recurrence_parent_id" TEXT,
ADD COLUMN "recurrence_index" INTEGER;

-- CreateIndex
CREATE INDEX "activities_tenant_id_recurrence_parent_id_idx" ON "activities"("tenant_id", "recurrence_parent_id");

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_recurrence_parent_id_fkey" FOREIGN KEY ("recurrence_parent_id") REFERENCES "activities"("id") ON DELETE SET NULL ON UPDATE CASCADE;
