-- Add lead scoring fields for advanced algorithm-based lead qualification
-- leadScoreBreakdown stores the component scores and signals for transparency
-- leadScoreUpdatedAt tracks when the score was last computed

ALTER TABLE "contacts" ADD COLUMN "lead_score_breakdown" JSONB;
ALTER TABLE "contacts" ADD COLUMN "lead_score_updated_at" TIMESTAMPTZ;

-- Add index for querying by lead score (useful for lead prioritization)
CREATE INDEX IF NOT EXISTS "contacts_tenant_lead_score_idx" ON "contacts" ("tenant_id", "lead_score" DESC);

-- Comment for documentation
COMMENT ON COLUMN "contacts"."lead_score_breakdown" IS 'JSON breakdown of scoring components: intent, engagement, fit, value, recency, negative, signals[]';
COMMENT ON COLUMN "contacts"."lead_score_updated_at" IS 'Timestamp of last lead score calculation';
