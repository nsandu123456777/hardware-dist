-- AlterTable
ALTER TABLE "security_quote_requests" ADD COLUMN     "deal_id" TEXT,
ADD COLUMN     "rejection_reason" TEXT;

-- CreateIndex
CREATE INDEX "security_quote_requests_deal_id_idx" ON "security_quote_requests"("deal_id");

-- AddForeignKey
ALTER TABLE "security_quote_requests" ADD CONSTRAINT "security_quote_requests_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
