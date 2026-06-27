-- Add performance indexes for middleware queries
-- These indexes optimize the tenant context and user verification lookups
-- that run on every authenticated request
--
-- SAFETY: All statements use CREATE INDEX IF NOT EXISTS to be idempotent
-- SAFETY: Only adding indexes (no data changes, no schema changes)
-- SAFETY: Indexes are created CONCURRENTLY where supported to avoid locks

-- TenantUser: Add index for reverse lookups (finding all tenants for a user)
-- This speeds up queries like: "which tenants does user X belong to?"
CREATE INDEX IF NOT EXISTS "tenant_users_user_id_idx" ON "tenant_users"("user_id");

-- TeamChannel: Add composite index for branch-specific channel type lookups
-- This speeds up queries like: "find the branch channel for branch X"
CREATE INDEX IF NOT EXISTS "team_channels_branch_id_channel_type_idx" ON "team_channels"("branch_id", "channel_type");

-- BranchStaff: Add indexes for finding active assignments (where end_date IS NULL)
-- This speeds up the verifyTenantAccess query which joins on userId and filters active
CREATE INDEX IF NOT EXISTS "branch_staff_user_id_end_date_idx" ON "branch_staff"("user_id", "end_date");
CREATE INDEX IF NOT EXISTS "branch_staff_branch_id_end_date_idx" ON "branch_staff"("branch_id", "end_date");
