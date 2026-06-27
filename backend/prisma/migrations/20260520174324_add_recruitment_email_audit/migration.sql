-- CreateTable
CREATE TABLE "recruitment_emails" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "candidate_id" TEXT NOT NULL,
    "group_id" TEXT,
    "template_key" TEXT NOT NULL,
    "to_email" TEXT NOT NULL,
    "from_email" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "variables" JSONB,
    "rendered_by" TEXT NOT NULL,
    "rendered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_emails_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recruitment_emails_tenant_id_idx" ON "recruitment_emails"("tenant_id");

-- CreateIndex
CREATE INDEX "recruitment_emails_candidate_id_idx" ON "recruitment_emails"("candidate_id");

-- CreateIndex
CREATE INDEX "recruitment_emails_group_id_idx" ON "recruitment_emails"("group_id");

-- CreateIndex
CREATE INDEX "recruitment_emails_tenant_id_template_key_idx" ON "recruitment_emails"("tenant_id", "template_key");

-- AddForeignKey
ALTER TABLE "recruitment_emails" ADD CONSTRAINT "recruitment_emails_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_emails" ADD CONSTRAINT "recruitment_emails_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "recruitment_candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_emails" ADD CONSTRAINT "recruitment_emails_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "assessment_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_emails" ADD CONSTRAINT "recruitment_emails_rendered_by_fkey" FOREIGN KEY ("rendered_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
