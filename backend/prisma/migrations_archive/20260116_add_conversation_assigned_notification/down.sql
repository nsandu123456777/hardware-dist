-- Rollback for: Add conversation_assigned notification type
--
-- LIMITATION: PostgreSQL does not support removing enum values.
-- Attempting to remove 'conversation_assigned' from NotificationType would require:
-- 1. Creating a new enum type without the value
-- 2. Altering all tables to use the new type
-- 3. Dropping the old type
-- 4. Renaming the new type
--
-- This is complex and risky in production. If rollback is needed:
-- - Ensure no Notification records exist with type='conversation_assigned'
-- - Then manually execute the enum recreation steps
--
-- For safety, this migration is considered irreversible.
-- The enum value will remain in the schema but can be marked as deprecated.

-- NO-OP: Cannot safely remove enum value
SELECT 1;
