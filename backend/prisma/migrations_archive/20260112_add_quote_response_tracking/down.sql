-- Rollback: Remove quote response tracking and comments
--
-- This migration removes:
-- 1. 'comment' value from QuoteEventType enum (NOTE: Cannot be removed easily)
-- 2. QuoteComment table and its constraints
-- 3. Response tracking fields and conversation link from quotes table
--
-- NOTE: PostgreSQL does not support removing enum values. The 'comment' value
-- will remain in QuoteEventType enum but will not be used after this rollback.

-- ============================================
-- Step 1: Drop quote_comments table
-- ============================================

-- Drop indexes
DROP INDEX IF EXISTS "quote_comments_created_at_idx";
DROP INDEX IF EXISTS "quote_comments_quote_id_idx";

-- Drop foreign key constraint
ALTER TABLE "quote_comments" DROP CONSTRAINT IF EXISTS "quote_comments_quote_id_fkey";

-- Drop table
DROP TABLE IF EXISTS "quote_comments";


-- ============================================
-- Step 2: Remove response tracking fields from quotes
-- ============================================

-- Drop index
DROP INDEX IF EXISTS "quotes_conversation_id_idx";

-- Drop foreign key constraint
ALTER TABLE "quotes" DROP CONSTRAINT IF EXISTS "quotes_conversation_id_fkey";

-- Drop unique constraint
ALTER TABLE "quotes" DROP CONSTRAINT IF EXISTS "quotes_conversation_id_key";

-- Drop columns
ALTER TABLE "quotes" DROP COLUMN IF EXISTS "conversation_id";
ALTER TABLE "quotes" DROP COLUMN IF EXISTS "responded_by_name";
ALTER TABLE "quotes" DROP COLUMN IF EXISTS "responded_by_email";
ALTER TABLE "quotes" DROP COLUMN IF EXISTS "rejection_category";
ALTER TABLE "quotes" DROP COLUMN IF EXISTS "rejection_reason";


-- ============================================
-- Step 3: Cannot remove 'comment' from QuoteEventType enum
-- ============================================

-- NOTE: PostgreSQL does not support ALTER TYPE ... DROP VALUE
-- The 'comment' enum value will remain but will be unused.
-- If you need to remove it, you must:
-- 1. Create a new enum without 'comment'
-- 2. Alter all columns using the old enum to use the new enum
-- 3. Drop the old enum
-- 4. Rename the new enum
--
-- This is complex and risky, so we leave the enum value in place.
