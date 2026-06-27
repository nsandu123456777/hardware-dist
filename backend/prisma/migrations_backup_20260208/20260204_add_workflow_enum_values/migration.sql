-- Add new values to MarketingWorkflowStatus enum
ALTER TYPE "MarketingWorkflowStatus" ADD VALUE IF NOT EXISTS 'failed';

-- Add new values to MarketingWorkflowType enum
ALTER TYPE "MarketingWorkflowType" ADD VALUE IF NOT EXISTS 'automation';
ALTER TYPE "MarketingWorkflowType" ADD VALUE IF NOT EXISTS 'nurture';
