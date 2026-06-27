-- Add userId column to EmailConnection for personal email support
ALTER TABLE "email_connections" ADD COLUMN "user_id" TEXT;

-- Add foreign key constraint (SetNull on delete - connection becomes shared if user deleted)
ALTER TABLE "email_connections"
ADD CONSTRAINT "email_connections_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Index for efficient lookup of user's connections
CREATE INDEX "email_connections_user_id_idx" ON "email_connections"("user_id");

-- Composite index for tenant + user queries (most common pattern)
CREATE INDEX "email_connections_tenant_user_idx" ON "email_connections"("tenant_id", "user_id");
