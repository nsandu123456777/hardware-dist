-- Marketing Hub Analytics Tables Migration
-- Phase 6: Analytics & Optimization

-- Create feedback events table
CREATE TABLE IF NOT EXISTS marketing_hub_feedback_events (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
    type VARCHAR(50) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(255) NOT NULL,
    outcome VARCHAR(20) NOT NULL,
    metrics JSONB NOT NULL DEFAULT '{}',
    context JSONB NOT NULL DEFAULT '{}',
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create reports table
CREATE TABLE IF NOT EXISTS marketing_hub_reports (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
    template_id VARCHAR(100) NOT NULL,
    template_name VARCHAR(255) NOT NULL,
    date_range JSONB NOT NULL,
    data JSONB NOT NULL DEFAULT '{}',
    generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    generation_time_ms INTEGER NOT NULL DEFAULT 0
);

-- Create report schedules table
CREATE TABLE IF NOT EXISTS marketing_hub_report_schedules (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
    template_id VARCHAR(100) NOT NULL,
    template_name VARCHAR(255) NOT NULL,
    frequency VARCHAR(20) NOT NULL,
    day_of_week INTEGER,
    day_of_month INTEGER,
    hour INTEGER NOT NULL,
    timezone VARCHAR(50) NOT NULL DEFAULT 'Africa/Johannesburg',
    recipients JSONB NOT NULL DEFAULT '[]',
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_run_at TIMESTAMPTZ,
    next_run_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for feedback events
CREATE INDEX IF NOT EXISTS idx_mh_feedback_tenant_type ON marketing_hub_feedback_events(tenant_id, type);
CREATE INDEX IF NOT EXISTS idx_mh_feedback_tenant_recorded ON marketing_hub_feedback_events(tenant_id, recorded_at);
CREATE INDEX IF NOT EXISTS idx_mh_feedback_entity ON marketing_hub_feedback_events(entity_type, entity_id);

-- Indexes for reports
CREATE INDEX IF NOT EXISTS idx_mh_reports_tenant_template ON marketing_hub_reports(tenant_id, template_id);
CREATE INDEX IF NOT EXISTS idx_mh_reports_tenant_generated ON marketing_hub_reports(tenant_id, generated_at);

-- Indexes for report schedules
CREATE INDEX IF NOT EXISTS idx_mh_schedules_tenant ON marketing_hub_report_schedules(tenant_id);
CREATE INDEX IF NOT EXISTS idx_mh_schedules_active_next ON marketing_hub_report_schedules(is_active, next_run_at);

-- Add constraints
ALTER TABLE marketing_hub_feedback_events ADD CONSTRAINT chk_feedback_type
    CHECK (type IN ('campaign_result', 'inquiry_outcome', 'response_effectiveness', 'ai_accuracy'));
ALTER TABLE marketing_hub_feedback_events ADD CONSTRAINT chk_feedback_outcome
    CHECK (outcome IN ('positive', 'negative', 'neutral'));
ALTER TABLE marketing_hub_report_schedules ADD CONSTRAINT chk_schedule_frequency
    CHECK (frequency IN ('daily', 'weekly', 'monthly'));
ALTER TABLE marketing_hub_report_schedules ADD CONSTRAINT chk_schedule_hour
    CHECK (hour >= 0 AND hour <= 23);
ALTER TABLE marketing_hub_report_schedules ADD CONSTRAINT chk_schedule_dow
    CHECK (day_of_week IS NULL OR (day_of_week >= 0 AND day_of_week <= 6));
ALTER TABLE marketing_hub_report_schedules ADD CONSTRAINT chk_schedule_dom
    CHECK (day_of_month IS NULL OR (day_of_month >= 1 AND day_of_month <= 31));
