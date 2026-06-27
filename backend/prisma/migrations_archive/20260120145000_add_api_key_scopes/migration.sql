-- Create ApiKeyScope enum
DO $$ BEGIN
  CREATE TYPE "ApiKeyScope" AS ENUM (
    'contacts_read',
    'contacts_write',
    'deals_read',
    'deals_write',
    'invoices_read',
    'invoices_write',
    'all'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Add scopes field to ApiKey table with default value
ALTER TABLE "api_keys" ADD COLUMN IF NOT EXISTS "scopes" "ApiKeyScope"[] DEFAULT ARRAY['all']::"ApiKeyScope"[];
