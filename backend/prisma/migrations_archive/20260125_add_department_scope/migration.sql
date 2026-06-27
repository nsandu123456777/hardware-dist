-- Add 'department' value to ChannelScope enum
ALTER TYPE "ChannelScope" ADD VALUE IF NOT EXISTS 'department';

-- Add departmentId to email_connections (UUID type to match automotive_departments.id)
ALTER TABLE "email_connections" ADD COLUMN IF NOT EXISTS "department_id" UUID;

-- Add departmentId to chatwoot_inboxes
ALTER TABLE "chatwoot_inboxes" ADD COLUMN IF NOT EXISTS "department_id" UUID;

-- Add departmentId to conversations
ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "department_id" UUID;

-- Add foreign key constraints
ALTER TABLE "email_connections"
  ADD CONSTRAINT "email_connections_department_id_fkey"
  FOREIGN KEY ("department_id")
  REFERENCES "automotive_departments"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "chatwoot_inboxes"
  ADD CONSTRAINT "chatwoot_inboxes_department_id_fkey"
  FOREIGN KEY ("department_id")
  REFERENCES "automotive_departments"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "conversations"
  ADD CONSTRAINT "conversations_department_id_fkey"
  FOREIGN KEY ("department_id")
  REFERENCES "automotive_departments"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Add indexes for efficient filtering
CREATE INDEX IF NOT EXISTS "email_connections_tenant_id_department_id_idx" ON "email_connections"("tenant_id", "department_id");
CREATE INDEX IF NOT EXISTS "chatwoot_inboxes_department_id_idx" ON "chatwoot_inboxes"("department_id");
CREATE INDEX IF NOT EXISTS "conversations_tenant_id_department_id_idx" ON "conversations"("tenant_id", "department_id");
