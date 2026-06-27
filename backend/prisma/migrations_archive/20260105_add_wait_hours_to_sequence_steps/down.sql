-- Rollback: Add wait_hours to sequence_steps
-- Created: 2026-01-16
-- Description: Reverses the addition of wait_hours column to sequence_steps

-- Remove wait_hours column from sequence_steps table
ALTER TABLE "sequence_steps" DROP COLUMN IF EXISTS "wait_hours";
