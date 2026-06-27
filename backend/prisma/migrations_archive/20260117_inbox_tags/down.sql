-- DropForeignKey
ALTER TABLE "conversation_tags" DROP CONSTRAINT "conversation_tags_conversation_id_fkey";
ALTER TABLE "conversation_tags" DROP CONSTRAINT "conversation_tags_tag_id_fkey";
ALTER TABLE "inbox_tags" DROP CONSTRAINT "inbox_tags_tenant_id_fkey";

-- DropIndex
DROP INDEX "conversation_tags_tag_id_conversation_id_key";
DROP INDEX "conversation_tags_conversation_id_idx";
DROP INDEX "conversation_tags_tag_id_idx";
DROP INDEX "inbox_tags_tenant_id_name_deleted_at_key";
DROP INDEX "inbox_tags_tenant_id_order_idx";
DROP INDEX "inbox_tags_tenant_id_idx";

-- DropTable
DROP TABLE "conversation_tags";
DROP TABLE "inbox_tags";
