-- CreateEnum
CREATE TYPE "MarketingWorkflowStatus" AS ENUM ('draft', 'scheduled', 'active', 'paused', 'completed', 'archived');

-- CreateEnum
CREATE TYPE "MarketingWorkflowType" AS ENUM ('campaign', 'sequence', 'triggered', 'insight_action');

-- CreateEnum
CREATE TYPE "WorkflowExecutionStatus" AS ENUM ('pending', 'running', 'waiting_approval', 'completed', 'failed', 'cancelled');

-- CreateTable
CREATE TABLE "marketing_workflows" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "MarketingWorkflowStatus" NOT NULL DEFAULT 'draft',
    "workflowType" "MarketingWorkflowType" NOT NULL DEFAULT 'campaign',
    "version" INTEGER NOT NULL DEFAULT 2,
    "nodes" JSONB NOT NULL DEFAULT '[]',
    "edges" JSONB NOT NULL DEFAULT '[]',
    "trigger_type" TEXT NOT NULL,
    "trigger_config" JSONB,
    "cron_expression" TEXT,
    "timezone" TEXT DEFAULT 'Africa/Johannesburg',
    "next_run_at" TIMESTAMP(3),
    "source_insight_id" TEXT,
    "source_promotion_id" TEXT,
    "audience_type" TEXT,
    "audience_config" JSONB,
    "estimated_reach" INTEGER,
    "primary_entity" TEXT,
    "entity_id" TEXT,
    "context_variables" JSONB,
    "primary_goal" TEXT,
    "target_value" DECIMAL(10,2),
    "run_count" INTEGER NOT NULL DEFAULT 0,
    "last_run_at" TIMESTAMP(3),
    "last_run_status" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_workflows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_workflow_executions" (
    "id" TEXT NOT NULL,
    "workflow_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "status" "WorkflowExecutionStatus" NOT NULL DEFAULT 'pending',
    "execution_path" TEXT[],
    "current_node_id" TEXT,
    "node_results" JSONB NOT NULL DEFAULT '[]',
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "duration_ms" INTEGER,
    "recipient_count" INTEGER,
    "success_count" INTEGER,
    "failure_count" INTEGER,
    "final_output" JSONB,
    "error" TEXT,
    "trigger_data" JSONB,
    "triggered_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_workflow_executions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "marketing_workflows_tenant_id_idx" ON "marketing_workflows"("tenant_id");

-- CreateIndex
CREATE INDEX "marketing_workflows_tenant_id_branch_id_idx" ON "marketing_workflows"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX "marketing_workflows_status_idx" ON "marketing_workflows"("status");

-- CreateIndex
CREATE INDEX "marketing_workflows_trigger_type_idx" ON "marketing_workflows"("trigger_type");

-- CreateIndex
CREATE INDEX "marketing_workflows_next_run_at_idx" ON "marketing_workflows"("next_run_at");

-- CreateIndex
CREATE INDEX "marketing_workflow_executions_workflow_id_idx" ON "marketing_workflow_executions"("workflow_id");

-- CreateIndex
CREATE INDEX "marketing_workflow_executions_tenant_id_idx" ON "marketing_workflow_executions"("tenant_id");

-- CreateIndex
CREATE INDEX "marketing_workflow_executions_status_idx" ON "marketing_workflow_executions"("status");

-- CreateIndex
CREATE INDEX "marketing_workflow_executions_started_at_idx" ON "marketing_workflow_executions"("started_at");

-- AddForeignKey
ALTER TABLE "marketing_workflows" ADD CONSTRAINT "marketing_workflows_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflows" ADD CONSTRAINT "marketing_workflows_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflows" ADD CONSTRAINT "marketing_workflows_source_insight_id_fkey" FOREIGN KEY ("source_insight_id") REFERENCES "marketing_hub_insights"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflows" ADD CONSTRAINT "marketing_workflows_source_promotion_id_fkey" FOREIGN KEY ("source_promotion_id") REFERENCES "marketing_hub_promotional_offers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflows" ADD CONSTRAINT "marketing_workflows_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflow_executions" ADD CONSTRAINT "marketing_workflow_executions_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "marketing_workflows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflow_executions" ADD CONSTRAINT "marketing_workflow_executions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
