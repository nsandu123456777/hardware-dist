-- CreateTable
CREATE TABLE "inbox_tags" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#6b7280',
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "inbox_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_tags" (
    "id" TEXT NOT NULL,
    "tag_id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "added_by" TEXT,

    CONSTRAINT "conversation_tags_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inbox_tags_tenant_id_idx" ON "inbox_tags"("tenant_id");
CREATE INDEX "inbox_tags_tenant_id_order_idx" ON "inbox_tags"("tenant_id", "order");
CREATE UNIQUE INDEX "inbox_tags_tenant_id_name_deleted_at_key" ON "inbox_tags"("tenant_id", "name", "deleted_at");

-- CreateIndex
CREATE INDEX "conversation_tags_tag_id_idx" ON "conversation_tags"("tag_id");
CREATE INDEX "conversation_tags_conversation_id_idx" ON "conversation_tags"("conversation_id");
CREATE UNIQUE INDEX "conversation_tags_tag_id_conversation_id_key" ON "conversation_tags"("tag_id", "conversation_id");

-- AddForeignKey
ALTER TABLE "inbox_tags" ADD CONSTRAINT "inbox_tags_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_tags" ADD CONSTRAINT "conversation_tags_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "inbox_tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_tags" ADD CONSTRAINT "conversation_tags_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
