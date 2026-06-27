-- Add external calendar/video integration fields to bookings
ALTER TABLE "bookings" ADD COLUMN "google_event_id" TEXT;
ALTER TABLE "bookings" ADD COLUMN "zoom_meeting_id" TEXT;

-- Create CalendarProvider enum
CREATE TYPE "CalendarProvider" AS ENUM ('google', 'outlook');

-- Create calendar_connections table
CREATE TABLE "calendar_connections" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "provider" "CalendarProvider" NOT NULL DEFAULT 'google',
    "access_token" TEXT NOT NULL,
    "refresh_token" TEXT NOT NULL,
    "token_expires_at" TIMESTAMP(3) NOT NULL,
    "calendar_id" TEXT,
    "sync_enabled" BOOLEAN NOT NULL DEFAULT true,
    "check_conflicts" BOOLEAN NOT NULL DEFAULT true,
    "create_events" BOOLEAN NOT NULL DEFAULT true,
    "email" TEXT,
    "last_synced_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "calendar_connections_pkey" PRIMARY KEY ("id")
);

-- Create zoom_connections table
CREATE TABLE "zoom_connections" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "access_token" TEXT NOT NULL,
    "refresh_token" TEXT NOT NULL,
    "token_expires_at" TIMESTAMP(3) NOT NULL,
    "zoom_user_id" TEXT,
    "email" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zoom_connections_pkey" PRIMARY KEY ("id")
);

-- Create unique constraints
CREATE UNIQUE INDEX "calendar_connections_user_id_provider_key" ON "calendar_connections"("user_id", "provider");
CREATE UNIQUE INDEX "zoom_connections_user_id_key" ON "zoom_connections"("user_id");

-- Create indexes
CREATE INDEX "calendar_connections_tenant_id_idx" ON "calendar_connections"("tenant_id");
CREATE INDEX "calendar_connections_user_id_idx" ON "calendar_connections"("user_id");
CREATE INDEX "zoom_connections_tenant_id_idx" ON "zoom_connections"("tenant_id");

-- Add foreign key constraints
ALTER TABLE "calendar_connections" ADD CONSTRAINT "calendar_connections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "calendar_connections" ADD CONSTRAINT "calendar_connections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "zoom_connections" ADD CONSTRAINT "zoom_connections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "zoom_connections" ADD CONSTRAINT "zoom_connections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
