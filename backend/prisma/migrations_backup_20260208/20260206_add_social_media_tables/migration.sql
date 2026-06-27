-- CreateEnum (only if not exists)
DO $$ BEGIN
    CREATE TYPE "SocialPlatform" AS ENUM ('facebook', 'instagram');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "SocialPostType" AS ENUM ('text', 'image', 'video', 'link');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "SocialPostStatus" AS ENUM ('draft', 'scheduled', 'publishing', 'published', 'failed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "SocialCommentStatus" AS ENUM ('new', 'responded', 'ignored', 'spam');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "social_media_accounts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "platform" "SocialPlatform" NOT NULL,
    "platform_id" TEXT NOT NULL,
    "platform_name" TEXT NOT NULL,
    "access_token" TEXT NOT NULL,
    "token_expiry" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_sync_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_media_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "social_posts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "platform" "SocialPlatform" NOT NULL,
    "post_type" "SocialPostType" NOT NULL DEFAULT 'text',
    "status" "SocialPostStatus" NOT NULL DEFAULT 'draft',
    "content" TEXT NOT NULL,
    "image_url" TEXT,
    "link_url" TEXT,
    "platform_post_id" TEXT,
    "platform_permalink" TEXT,
    "scheduled_at" TIMESTAMP(3),
    "published_at" TIMESTAMP(3),
    "likes_count" INTEGER NOT NULL DEFAULT 0,
    "comments_count" INTEGER NOT NULL DEFAULT 0,
    "shares_count" INTEGER NOT NULL DEFAULT 0,
    "campaign_id" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "social_comments" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "post_id" TEXT,
    "platform" "SocialPlatform" NOT NULL,
    "platform_comment_id" TEXT NOT NULL,
    "platform_post_id" TEXT NOT NULL,
    "parent_comment_id" TEXT,
    "author_id" TEXT NOT NULL,
    "author_name" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "sentiment" TEXT,
    "status" "SocialCommentStatus" NOT NULL DEFAULT 'new',
    "responded_at" TIMESTAMP(3),
    "responded_by" TEXT,
    "response_content" TEXT,
    "response_platform_id" TEXT,
    "platform_created_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_comments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "social_media_accounts_tenant_id_idx" ON "social_media_accounts"("tenant_id");
CREATE UNIQUE INDEX IF NOT EXISTS "social_media_accounts_tenant_id_platform_platform_id_key" ON "social_media_accounts"("tenant_id", "platform", "platform_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "social_posts_tenant_id_idx" ON "social_posts"("tenant_id");
CREATE INDEX IF NOT EXISTS "social_posts_account_id_idx" ON "social_posts"("account_id");
CREATE INDEX IF NOT EXISTS "social_posts_status_idx" ON "social_posts"("status");
CREATE INDEX IF NOT EXISTS "social_posts_platform_post_id_idx" ON "social_posts"("platform_post_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "social_comments_tenant_id_idx" ON "social_comments"("tenant_id");
CREATE INDEX IF NOT EXISTS "social_comments_post_id_idx" ON "social_comments"("post_id");
CREATE INDEX IF NOT EXISTS "social_comments_status_idx" ON "social_comments"("status");
CREATE UNIQUE INDEX IF NOT EXISTS "social_comments_tenant_id_platform_platform_comment_id_key" ON "social_comments"("tenant_id", "platform", "platform_comment_id");

-- AddForeignKey
ALTER TABLE "social_media_accounts" ADD CONSTRAINT "social_media_accounts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "social_media_accounts" ADD CONSTRAINT "social_media_accounts_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "social_media_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "marketing_hub_campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_comments" ADD CONSTRAINT "social_comments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "social_comments" ADD CONSTRAINT "social_comments_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "social_media_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "social_comments" ADD CONSTRAINT "social_comments_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "social_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "social_comments" ADD CONSTRAINT "social_comments_responded_by_fkey" FOREIGN KEY ("responded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "social_comments" ADD CONSTRAINT "social_comments_parent_comment_id_fkey" FOREIGN KEY ("parent_comment_id") REFERENCES "social_comments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
