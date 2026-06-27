-- Rollback: Remove metadata column from oauth_states table

ALTER TABLE oauth_states
DROP COLUMN IF EXISTS metadata;
