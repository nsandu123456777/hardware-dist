-- Add Test Drive Scheduler Integration Fields
-- Migration: 20260127_add_test_drive_scheduler_fields
-- Description: Add legal compliance, survey responses, and assignment tracking fields to test_drives table
--              Add lead qualification profile to contacts table

-- Create enum for assignment source
CREATE TYPE "TestDriveAssignmentSource" AS ENUM ('public_auto', 'rep_link', 'inbox_sent', 'staff_manual');

-- Add new columns to test_drives table
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "assignment_source" "TestDriveAssignmentSource";

-- Driver's License fields (SA legal requirement - Road Traffic Act)
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "license_number" TEXT;
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "license_code" TEXT;
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "license_expiry" TIMESTAMP(3);
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "license_doc_url" TEXT;
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "is_learner_license" BOOLEAN NOT NULL DEFAULT false;

-- Indemnity acceptance fields (SA legal requirement)
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "indemnity_accepted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "indemnity_accepted_at" TIMESTAMP(3);
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "indemnity_version" TEXT;

-- Pre-drive survey / Lead qualification (JSON field)
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "survey_responses" JSONB;

-- Self-service tokens for customer-initiated cancel/reschedule
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "cancel_token" TEXT;
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "reschedule_token" TEXT;

-- Google Calendar integration (stores event ID for updates/deletion)
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "google_calendar_event_id" TEXT;

-- Track if booked via public link (for reporting)
ALTER TABLE "test_drives" ADD COLUMN IF NOT EXISTS "booked_via_public_link" BOOLEAN NOT NULL DEFAULT false;

-- Create index for license expiry validation/reporting
CREATE INDEX IF NOT EXISTS "test_drives_license_expiry_idx" ON "test_drives"("license_expiry");

-- Create unique index for self-service tokens
CREATE UNIQUE INDEX IF NOT EXISTS "test_drives_cancel_token_idx" ON "test_drives"("cancel_token") WHERE "cancel_token" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "test_drives_reschedule_token_idx" ON "test_drives"("reschedule_token") WHERE "reschedule_token" IS NOT NULL;

-- Add qualification_profile to contacts table
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "qualification_profile" JSONB;

-- Create GIN index for efficient JSONB queries on qualification_profile
CREATE INDEX IF NOT EXISTS "contacts_qualification_profile_idx" ON "contacts" USING GIN ("qualification_profile");
