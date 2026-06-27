-- Rollback: Add working_hours_only to sequence_steps
-- Created: 2026-01-16
-- Description: Reverses the addition of working_hours_only column to sequence_steps

-- Remove working_hours_only column from sequence_steps table
ALTER TABLE "sequence_steps" DROP COLUMN IF EXISTS "working_hours_only";
