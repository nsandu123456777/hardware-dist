-- CreateEnum
CREATE TYPE "RecruitmentCandidateStatus" AS ENUM ('pending_review', 'flagged_for_review', 'rejected', 'called_in', 'do_not_use', 'awaiting_assessment', 'grouped', 'assessment_booked', 'passed_assessment');

-- CreateEnum
CREATE TYPE "AssessmentGroupStatus" AS ENUM ('forming', 'range_contacted', 'date_selected', 'confirmed', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "AssessmentOutcome" AS ENUM ('pending', 'passed', 'failed');

-- CreateTable
CREATE TABLE "recruitment_candidates" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "contact_id" TEXT,
    "status" "RecruitmentCandidateStatus" NOT NULL DEFAULT 'pending_review',
    "status_changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status_changed_by" TEXT,
    "source_conversation_id" TEXT,
    "source_message_id" TEXT,
    "email" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT,
    "extracted_data" JSONB,
    "ai_model" TEXT,
    "ai_confidence" DOUBLE PRECISION,
    "ai_raw_response" JSONB,
    "checklist_result" JSONB,
    "checklist_score" INTEGER,
    "rejection_reason" TEXT,
    "do_not_use_reason" TEXT,
    "promoted_contractor_profile_id" TEXT,
    "promoted_at" TIMESTAMP(3),
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_status_history" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "candidate_id" TEXT NOT NULL,
    "from_status" "RecruitmentCandidateStatus",
    "to_status" "RecruitmentCandidateStatus" NOT NULL,
    "changed_by" TEXT NOT NULL,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,

    CONSTRAINT "recruitment_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shooting_ranges" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact_email" TEXT NOT NULL,
    "contact_phone" TEXT,
    "capacity" INTEGER NOT NULL DEFAULT 6,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "last_assigned_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shooting_ranges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessment_groups" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "shooting_range_id" TEXT,
    "status" "AssessmentGroupStatus" NOT NULL DEFAULT 'forming',
    "proposed_dates" JSONB,
    "selected_date" TIMESTAMP(3),
    "group_number" INTEGER NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "assessment_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessment_group_members" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "candidate_id" TEXT NOT NULL,
    "outcome" "AssessmentOutcome" NOT NULL DEFAULT 'pending',
    "outcome_notes" TEXT,
    "recorded_by" TEXT,
    "recorded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessment_group_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruitment_checklists" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "criteria" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_checklists_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_candidates_contact_id_key" ON "recruitment_candidates"("contact_id");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_candidates_promoted_contractor_profile_id_key" ON "recruitment_candidates"("promoted_contractor_profile_id");

-- CreateIndex
CREATE INDEX "recruitment_candidates_tenant_id_idx" ON "recruitment_candidates"("tenant_id");

-- CreateIndex
CREATE INDEX "recruitment_candidates_tenant_id_status_idx" ON "recruitment_candidates"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "recruitment_candidates_tenant_id_email_idx" ON "recruitment_candidates"("tenant_id", "email");

-- CreateIndex
CREATE INDEX "recruitment_candidates_source_conversation_id_idx" ON "recruitment_candidates"("source_conversation_id");

-- CreateIndex
CREATE INDEX "recruitment_status_history_tenant_id_idx" ON "recruitment_status_history"("tenant_id");

-- CreateIndex
CREATE INDEX "recruitment_status_history_candidate_id_idx" ON "recruitment_status_history"("candidate_id");

-- CreateIndex
CREATE INDEX "shooting_ranges_tenant_id_idx" ON "shooting_ranges"("tenant_id");

-- CreateIndex
CREATE INDEX "shooting_ranges_tenant_id_active_idx" ON "shooting_ranges"("tenant_id", "active");

-- CreateIndex
CREATE INDEX "assessment_groups_tenant_id_idx" ON "assessment_groups"("tenant_id");

-- CreateIndex
CREATE INDEX "assessment_groups_tenant_id_status_idx" ON "assessment_groups"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_groups_tenant_id_group_number_key" ON "assessment_groups"("tenant_id", "group_number");

-- CreateIndex
CREATE INDEX "assessment_group_members_tenant_id_idx" ON "assessment_group_members"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_group_members_group_id_candidate_id_key" ON "assessment_group_members"("group_id", "candidate_id");

-- CreateIndex
CREATE UNIQUE INDEX "recruitment_checklists_tenant_id_key" ON "recruitment_checklists"("tenant_id");

-- AddForeignKey
ALTER TABLE "recruitment_candidates" ADD CONSTRAINT "recruitment_candidates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_candidates" ADD CONSTRAINT "recruitment_candidates_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_candidates" ADD CONSTRAINT "recruitment_candidates_source_conversation_id_fkey" FOREIGN KEY ("source_conversation_id") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_candidates" ADD CONSTRAINT "recruitment_candidates_status_changed_by_fkey" FOREIGN KEY ("status_changed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_candidates" ADD CONSTRAINT "recruitment_candidates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_candidates" ADD CONSTRAINT "recruitment_candidates_promoted_contractor_profile_id_fkey" FOREIGN KEY ("promoted_contractor_profile_id") REFERENCES "contractor_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_status_history" ADD CONSTRAINT "recruitment_status_history_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_status_history" ADD CONSTRAINT "recruitment_status_history_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "recruitment_candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_status_history" ADD CONSTRAINT "recruitment_status_history_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shooting_ranges" ADD CONSTRAINT "shooting_ranges_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_groups" ADD CONSTRAINT "assessment_groups_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_groups" ADD CONSTRAINT "assessment_groups_shooting_range_id_fkey" FOREIGN KEY ("shooting_range_id") REFERENCES "shooting_ranges"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_groups" ADD CONSTRAINT "assessment_groups_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_group_members" ADD CONSTRAINT "assessment_group_members_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_group_members" ADD CONSTRAINT "assessment_group_members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "assessment_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_group_members" ADD CONSTRAINT "assessment_group_members_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "recruitment_candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_group_members" ADD CONSTRAINT "assessment_group_members_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_checklists" ADD CONSTRAINT "recruitment_checklists_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
