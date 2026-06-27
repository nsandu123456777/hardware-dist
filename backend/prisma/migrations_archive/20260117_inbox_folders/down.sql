-- DropForeignKey
ALTER TABLE "conversation_folders" DROP CONSTRAINT "conversation_folders_conversation_id_fkey";
ALTER TABLE "conversation_folders" DROP CONSTRAINT "conversation_folders_folder_id_fkey";
ALTER TABLE "inbox_folders" DROP CONSTRAINT "inbox_folders_tenant_id_fkey";

-- DropIndex
DROP INDEX "conversation_folders_folder_id_conversation_id_key";
DROP INDEX "conversation_folders_conversation_id_idx";
DROP INDEX "conversation_folders_folder_id_idx";
DROP INDEX "inbox_folders_tenant_id_name_deleted_at_key";
DROP INDEX "inbox_folders_tenant_id_order_idx";
DROP INDEX "inbox_folders_tenant_id_idx";

-- DropTable
DROP TABLE "conversation_folders";
DROP TABLE "inbox_folders";
