-- CreateEnum
CREATE TYPE "CompletionType" AS ENUM ('manual', 'document_upload');

-- AlterTable
ALTER TABLE "activities" ADD COLUMN "completion_type" "CompletionType" NOT NULL DEFAULT 'manual',
ADD COLUMN "required_document_label" TEXT,
ADD COLUMN "completion_email_to" TEXT,
ADD COLUMN "attachments" JSONB NOT NULL DEFAULT '[]';
