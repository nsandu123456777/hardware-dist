-- Migration: Add wait_hours to sequence_steps
-- Created: 2026-01-05
-- Description: Adds hours support to sequence wait steps (in addition to days)

-- Add wait_hours column to sequence_steps table
ALTER TABLE "sequence_steps" ADD COLUMN IF NOT EXISTS "wait_hours" INTEGER;

-- Note: This migration was applied via db push and documented here for record-keeping.
-- The column is nullable and defaults to NULL (treated as 0 hours).
-- Existing sequences with only waitDays will continue to work unchanged.
