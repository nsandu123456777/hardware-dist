-- Migration: Add working_hours_only to sequence_steps
-- Created: 2026-01-05
-- Description: Adds working hours enforcement for sequence wait steps.
--              When enabled, scheduled emails will only be sent during
--              business hours (defined by sequence settings timezone).

-- Add working_hours_only column to sequence_steps table
-- Default is false for backward compatibility with existing sequences
ALTER TABLE "sequence_steps" ADD COLUMN IF NOT EXISTS "working_hours_only" BOOLEAN NOT NULL DEFAULT false;
