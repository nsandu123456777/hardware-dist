-- Add ChannelScope enum
CREATE TYPE "ChannelScope" AS ENUM ('personal', 'branch', 'workspace');

-- Add scope and branchId to email_connections
ALTER TABLE "email_connections" ADD COLUMN "scope" "ChannelScope" NOT NULL DEFAULT 'workspace';
ALTER TABLE "email_connections" ADD COLUMN "branch_id" TEXT;

-- Add scope and branchId to chatwoot_inboxes
ALTER TABLE "chatwoot_inboxes" ADD COLUMN "scope" "ChannelScope" NOT NULL DEFAULT 'workspace';
ALTER TABLE "chatwoot_inboxes" ADD COLUMN "branch_id" TEXT;

-- Add branchId to conversations
ALTER TABLE "conversations" ADD COLUMN "branch_id" TEXT;

-- Add foreign key constraints
ALTER TABLE "email_connections" ADD CONSTRAINT "email_connections_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "chatwoot_inboxes" ADD CONSTRAINT "chatwoot_inboxes_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Add indexes for efficient querying
CREATE INDEX "email_connections_tenant_id_scope_idx" ON "email_connections"("tenant_id", "scope");
CREATE INDEX "email_connections_tenant_id_branch_id_idx" ON "email_connections"("tenant_id", "branch_id");
CREATE INDEX "chatwoot_inboxes_connection_id_scope_idx" ON "chatwoot_inboxes"("connection_id", "scope");
CREATE INDEX "chatwoot_inboxes_branch_id_idx" ON "chatwoot_inboxes"("branch_id");
CREATE INDEX "conversations_tenant_id_branch_id_idx" ON "conversations"("tenant_id", "branch_id");
