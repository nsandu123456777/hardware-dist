# Plan 09-01: Database Migration - Soft Delete Fields

## Context

Phase 9 requires soft delete support for messages and conversations. The Message and Conversation models currently have no deletedAt field, meaning deletes would be permanent. Team channels already have the pattern (TeamChannelMessage has deletedAt).

**Success Criteria addressed:**
- SC 1-5: Inbox message soft delete support
- SC 6-9: Inbox conversation soft delete support
- SC 10-15: Team channel edit timestamp support (already has updatedAt)

## Tasks

### Task 1: Add soft delete fields to Message model

**File:** `backend/prisma/schema.prisma`

Add to Message model:
```prisma
model Message {
  // existing fields...
  deletedAt    DateTime? @map("deleted_at")
  deletedBy    String?   @map("deleted_by")
}
```

**Rationale:**
- deletedAt: soft delete timestamp (null = not deleted)
- deletedBy: userId who deleted (audit trail, admin delete tracking)

### Task 2: Add soft delete fields to Conversation model

**File:** `backend/prisma/schema.prisma`

Add to Conversation model:
```prisma
model Conversation {
  // existing fields...
  deletedAt    DateTime? @map("deleted_at")
  deletedBy    String?   @map("deleted_by")
}
```

### Task 3: Add editedAt field to TeamChannelMessage model

**File:** `backend/prisma/schema.prisma`

The model already has updatedAt, but we need explicit editedAt for display:
```prisma
model TeamChannelMessage {
  // existing fields...
  editedAt    DateTime? @map("edited_at")
}
```

**Rationale:**
- editedAt is only set when user explicitly edits content
- updatedAt changes on any update (including soft delete)
- This distinction is important for "edited" indicator display

### Task 4: Create migration file

**File:** `backend/prisma/migrations/YYYYMMDD_message_soft_delete/migration.sql`

```sql
-- Add soft delete fields to messages
ALTER TABLE "messages" ADD COLUMN "deleted_at" TIMESTAMP(3);
ALTER TABLE "messages" ADD COLUMN "deleted_by" UUID;

-- Add soft delete fields to conversations
ALTER TABLE "conversations" ADD COLUMN "deleted_at" TIMESTAMP(3);
ALTER TABLE "conversations" ADD COLUMN "deleted_by" UUID;

-- Add edited timestamp to team channel messages
ALTER TABLE "team_channel_messages" ADD COLUMN "edited_at" TIMESTAMP(3);

-- Index for filtering out deleted messages efficiently
CREATE INDEX "messages_deleted_at_idx" ON "messages"("deleted_at") WHERE "deleted_at" IS NULL;

-- Index for filtering out deleted conversations efficiently
CREATE INDEX "conversations_deleted_at_idx" ON "conversations"("deleted_at") WHERE "deleted_at" IS NULL;
```

### Task 5: Create rollback file

**File:** `backend/prisma/migrations/YYYYMMDD_message_soft_delete/down.sql`

```sql
-- Remove indexes
DROP INDEX IF EXISTS "messages_deleted_at_idx";
DROP INDEX IF EXISTS "conversations_deleted_at_idx";

-- Remove columns from team_channel_messages
ALTER TABLE "team_channel_messages" DROP COLUMN IF EXISTS "edited_at";

-- Remove columns from conversations
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "deleted_by";
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "deleted_at";

-- Remove columns from messages
ALTER TABLE "messages" DROP COLUMN IF EXISTS "deleted_by";
ALTER TABLE "messages" DROP COLUMN IF EXISTS "deleted_at";
```

### Task 6: Run migration and generate Prisma client

```bash
cd backend
npx prisma migrate dev --name message_soft_delete
npx prisma generate
```

## Verification

```bash
# Verify schema compiles
npx prisma validate

# Verify migration runs
npx prisma migrate dev

# Verify fields exist
npx prisma db execute --stdin <<< "SELECT column_name FROM information_schema.columns WHERE table_name = 'messages' AND column_name IN ('deleted_at', 'deleted_by');"
```

## Dependencies

- None (first plan in phase)

## Outputs

- Updated Prisma schema with soft delete support
- Migration files with rollback
- Generated Prisma client with new fields

## Estimated Complexity

Low - Schema changes only, no business logic
