-- CreateTable
CREATE TABLE "inbox_folders" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#6b7280',
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "inbox_folders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_folders" (
    "id" TEXT NOT NULL,
    "folder_id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "added_by" TEXT,

    CONSTRAINT "conversation_folders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inbox_folders_tenant_id_idx" ON "inbox_folders"("tenant_id");
CREATE INDEX "inbox_folders_tenant_id_order_idx" ON "inbox_folders"("tenant_id", "order");
CREATE UNIQUE INDEX "inbox_folders_tenant_id_name_deleted_at_key" ON "inbox_folders"("tenant_id", "name", "deleted_at");

-- CreateIndex
CREATE INDEX "conversation_folders_folder_id_idx" ON "conversation_folders"("folder_id");
CREATE INDEX "conversation_folders_conversation_id_idx" ON "conversation_folders"("conversation_id");
CREATE UNIQUE INDEX "conversation_folders_folder_id_conversation_id_key" ON "conversation_folders"("folder_id", "conversation_id");

-- AddForeignKey
ALTER TABLE "inbox_folders" ADD CONSTRAINT "inbox_folders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_folders" ADD CONSTRAINT "conversation_folders_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "inbox_folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_folders" ADD CONSTRAINT "conversation_folders_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
