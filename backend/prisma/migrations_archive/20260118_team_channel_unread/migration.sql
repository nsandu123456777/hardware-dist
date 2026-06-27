-- Add lastReadAt column for unread tracking
ALTER TABLE "team_channel_members" ADD COLUMN "last_read_at" TIMESTAMP(3);

-- Initialize lastReadAt to joinedAt for existing members (so they don't see old messages as unread)
UPDATE "team_channel_members" SET "last_read_at" = "joined_at" WHERE "last_read_at" IS NULL;
