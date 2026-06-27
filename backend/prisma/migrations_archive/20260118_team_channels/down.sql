-- Rollback Team Channels Migration

-- Drop tables (in reverse order due to foreign key dependencies)
DROP TABLE IF EXISTS "team_channel_messages";
DROP TABLE IF EXISTS "team_channel_members";
DROP TABLE IF EXISTS "team_channels";

-- Drop enums
DROP TYPE IF EXISTS "ChannelNotificationPref";
DROP TYPE IF EXISTS "TeamChannelRole";

-- Note: Cannot remove enum values from NotificationType (PostgreSQL limitation)
-- channel_message and channel_mention values will remain in the enum
