-- Remove indexes
DROP INDEX IF EXISTS "email_connections_tenant_user_idx";
DROP INDEX IF EXISTS "email_connections_user_id_idx";

-- Remove foreign key constraint
ALTER TABLE "email_connections" DROP CONSTRAINT IF EXISTS "email_connections_user_id_fkey";

-- Remove column
ALTER TABLE "email_connections" DROP COLUMN IF EXISTS "user_id";
