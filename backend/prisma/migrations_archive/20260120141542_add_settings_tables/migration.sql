-- CreateEnum for ApiKeyEnvironment
DO $$ BEGIN
    CREATE TYPE "ApiKeyEnvironment" AS ENUM ('test', 'live');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable: user_notification_preferences
CREATE TABLE IF NOT EXISTS "user_notification_preferences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "email_enabled" BOOLEAN NOT NULL DEFAULT true,
    "in_app_enabled" BOOLEAN NOT NULL DEFAULT true,
    "deal_created" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "deal_stage_changed" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "deal_won" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "deal_lost" JSONB NOT NULL DEFAULT '{"email": false, "inApp": true}',
    "task_assigned" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "task_due_soon" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "task_overdue" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "task_completed" JSONB NOT NULL DEFAULT '{"email": false, "inApp": true}',
    "contact_created" JSONB NOT NULL DEFAULT '{"email": false, "inApp": true}',
    "contact_updated" JSONB NOT NULL DEFAULT '{"email": false, "inApp": false}',
    "team_member_joined" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "team_member_left" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "sequence_completed" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "sequence_error" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "invoice_paid" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "invoice_overdue" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "daily_digest" BOOLEAN NOT NULL DEFAULT false,
    "weekly_digest" BOOLEAN NOT NULL DEFAULT true,
    "digest_time" TEXT NOT NULL DEFAULT '09:00',
    "digest_timezone" TEXT NOT NULL DEFAULT 'Africa/Johannesburg',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable: two_factor_auth
CREATE TABLE IF NOT EXISTS "two_factor_auth" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "secret" VARCHAR(255) NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "enabled_at" TIMESTAMP(3),
    "backup_codes" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "two_factor_auth_pkey" PRIMARY KEY ("id")
);

-- CreateTable: sessions
CREATE TABLE IF NOT EXISTS "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token" VARCHAR(64) NOT NULL,
    "device_type" VARCHAR(20) NOT NULL,
    "browser" VARCHAR(100) NOT NULL,
    "os" VARCHAR(100) NOT NULL,
    "ip_address" VARCHAR(45) NOT NULL,
    "location" VARCHAR(200),
    "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable: login_history
CREATE TABLE IF NOT EXISTS "login_history" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL,
    "method" VARCHAR(20) NOT NULL,
    "device_type" VARCHAR(20) NOT NULL,
    "browser" VARCHAR(100) NOT NULL,
    "os" VARCHAR(100) NOT NULL,
    "ip_address" VARCHAR(45) NOT NULL,
    "location" VARCHAR(200),
    "fail_reason" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable: api_keys
CREATE TABLE IF NOT EXISTS "api_keys" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "key_prefix" VARCHAR(20) NOT NULL,
    "key_hash" VARCHAR(64) NOT NULL,
    "key_suffix" VARCHAR(6) NOT NULL,
    "environment" "ApiKeyEnvironment" NOT NULL,
    "last_used_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable: user_preferences
CREATE TABLE IF NOT EXISTS "user_preferences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "timezone" VARCHAR(50) NOT NULL DEFAULT 'Africa/Johannesburg',
    "language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "date_format" VARCHAR(20) NOT NULL DEFAULT 'DD/MM/YYYY',
    "time_format" VARCHAR(5) NOT NULL DEFAULT '24h',
    "theme" VARCHAR(10) NOT NULL DEFAULT 'system',
    "font_size" VARCHAR(10) NOT NULL DEFAULT 'medium',
    "density" VARCHAR(15) NOT NULL DEFAULT 'comfortable',
    "reduced_motion" BOOLEAN NOT NULL DEFAULT false,
    "high_contrast" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "user_notification_preferences_user_id_key" ON "user_notification_preferences"("user_id");
CREATE INDEX IF NOT EXISTS "user_notification_preferences_tenant_id_idx" ON "user_notification_preferences"("tenant_id");

CREATE UNIQUE INDEX IF NOT EXISTS "two_factor_auth_user_id_key" ON "two_factor_auth"("user_id");

CREATE UNIQUE INDEX IF NOT EXISTS "sessions_token_key" ON "sessions"("token");
CREATE INDEX IF NOT EXISTS "sessions_user_id_idx" ON "sessions"("user_id");
CREATE INDEX IF NOT EXISTS "sessions_token_idx" ON "sessions"("token");

CREATE INDEX IF NOT EXISTS "login_history_user_id_idx" ON "login_history"("user_id");

CREATE INDEX IF NOT EXISTS "api_keys_tenant_id_idx" ON "api_keys"("tenant_id");
CREATE INDEX IF NOT EXISTS "api_keys_key_hash_idx" ON "api_keys"("key_hash");

CREATE UNIQUE INDEX IF NOT EXISTS "user_preferences_user_id_key" ON "user_preferences"("user_id");
