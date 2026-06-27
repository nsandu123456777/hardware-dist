-- Add metadata column to oauth_states table for storing OAuth flow context
-- This allows passing additional data (like isPersonal flag) through the OAuth callback

-- Add metadata column (nullable JSONB)
ALTER TABLE oauth_states
ADD COLUMN IF NOT EXISTS metadata JSONB;
