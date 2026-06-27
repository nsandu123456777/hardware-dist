-- Add deletion fields to User table for GDPR compliance
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "deletion_scheduled_at" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "deletion_requested_at" TIMESTAMP(3);
