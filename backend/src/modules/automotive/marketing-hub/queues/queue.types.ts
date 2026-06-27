/**
 * Marketing Hub Job Type Definitions
 *
 * TypeScript interfaces for all Marketing Hub background job payloads.
 * All jobs must include tenant context for multi-tenant isolation.
 */

/**
 * Base interface for all Marketing Hub jobs
 * Ensures tenant isolation and optional branch/user context
 */
export interface TenantJobData {
  tenantId: string
  branchId?: string
  userId?: string
}

// ==========================================
// Research Agent Jobs
// ==========================================

/**
 * Run a research agent to gather market/competitor intelligence
 */
export interface RunResearchAgentJob extends TenantJobData {
  /** Research agent configuration ID */
  agentId: string
  /** Unique run identifier for tracking */
  runId: string
  /** Optional parameters to override agent defaults */
  params?: Record<string, unknown>
  /** Whether this is a scheduled run or manual trigger */
  scheduled?: boolean
}

/**
 * Generate insights from research agent results
 */
export interface GenerateInsightJob extends TenantJobData {
  /** Research run ID to analyze */
  runId: string
  /** Type of insight to generate */
  insightType: 'trend' | 'opportunity' | 'threat' | 'summary'
  /** Optional focus areas for the insight */
  focusAreas?: string[]
}

// ==========================================
// Creative Generation Jobs
// ==========================================

/**
 * Generate marketing creative using AI
 */
export interface GenerateCreativeJob extends TenantJobData {
  /** Promotional offer to create creative for */
  promotionalOfferId: string
  /** Target channel for the creative */
  channel: 'email' | 'sms' | 'whatsapp' | 'social' | 'push'
  /** Creative format/template */
  format: string
  /** Brand identity to use (optional - uses tenant default if not provided) */
  brandIdentityId?: string
  /** Target audience segment */
  audienceSegment?: string
  /** A/B test variant identifier */
  variantId?: string
}

/**
 * Check creative for brand compliance
 */
export interface CheckBrandComplianceJob extends TenantJobData {
  /** Creative ID to check */
  creativeId: string
  /** Brand identity to validate against */
  brandIdentityId: string
  /** Compliance checks to perform */
  checks?: ('logo' | 'colors' | 'fonts' | 'tone' | 'legal')[]
}

// ==========================================
// Campaign Jobs
// ==========================================

/**
 * Process a campaign for execution
 * This is the parent job that orchestrates campaign delivery
 */
export interface ProcessCampaignJob extends TenantJobData {
  /** Campaign ID to process */
  campaignId: string
  /** Whether to force re-processing (e.g., after failure) */
  forceReprocess?: boolean
}

/**
 * Send a batch of campaign messages
 * Child jobs created by ProcessCampaignJob
 */
export interface SendCampaignBatchJob extends TenantJobData {
  /** Parent campaign ID */
  campaignId: string
  /** Batch number for tracking */
  batchNumber: number
  /** List of recipient IDs in this batch */
  recipientIds: string[]
  /** Creative variant for A/B testing */
  variantId?: string
}

/**
 * Update campaign performance metrics
 * Runs periodically to aggregate stats
 */
export interface UpdateCampaignMetricsJob extends TenantJobData {
  /** Campaign ID to update metrics for */
  campaignId: string
  /** Metric types to update */
  metrics?: ('sent' | 'delivered' | 'opened' | 'clicked' | 'converted')[]
}

// ==========================================
// Inquiry Processing Jobs
// ==========================================

/**
 * Process an incoming inquiry
 * Parent job that orchestrates classification and routing
 */
export interface ProcessInquiryJob extends TenantJobData {
  /** Inquiry ID to process */
  inquiryId: string
  /** Whether to skip auto-response */
  skipAutoResponse?: boolean
}

/**
 * Classify an inquiry using AI
 */
export interface ClassifyInquiryJob extends TenantJobData {
  /** Inquiry ID to classify */
  inquiryId: string
  /** Inquiry content/message */
  content: string
  /** Source channel */
  source: 'email' | 'web' | 'sms' | 'whatsapp' | 'social'
  /** Optional metadata for classification */
  metadata?: Record<string, unknown>
}

/**
 * Generate and send an automated response to inquiry
 */
export interface GenerateAutoResponseJob extends TenantJobData {
  /** Inquiry ID to respond to */
  inquiryId: string
  /** Classification result to guide response */
  classification?: {
    category: string
    intent: string
    sentiment: 'positive' | 'neutral' | 'negative'
    urgency: 'low' | 'medium' | 'high'
  }
  /** Suggested products/services based on inquiry */
  suggestedProducts?: string[]
}

// ==========================================
// Analytics Jobs
// ==========================================

/**
 * Aggregate metrics for a time period
 */
export interface AggregateMetricsJob extends TenantJobData {
  /** Type of metrics to aggregate */
  metricType: 'campaign' | 'inquiry' | 'creative' | 'research' | 'overall'
  /** Date range for aggregation */
  dateRange: {
    start: Date
    end: Date
  }
  /** Granularity of aggregation */
  granularity?: 'hour' | 'day' | 'week' | 'month'
  /** Optional filters */
  filters?: Record<string, unknown>
}

/**
 * Refresh materialized views for analytics
 * Used to speed up dashboard queries
 */
export interface RefreshMaterializedViewsJob extends TenantJobData {
  /** Specific views to refresh (if empty, refreshes all) */
  views?: string[]
  /** Whether to refresh concurrently (faster but more resource intensive) */
  concurrent?: boolean
}

// ==========================================
// Union Types
// ==========================================

/**
 * Union of all Marketing Hub job types
 * Useful for type-safe job processing
 */
export type MarketingHubJob =
  | RunResearchAgentJob
  | GenerateInsightJob
  | GenerateCreativeJob
  | CheckBrandComplianceJob
  | ProcessCampaignJob
  | SendCampaignBatchJob
  | UpdateCampaignMetricsJob
  | ProcessInquiryJob
  | ClassifyInquiryJob
  | GenerateAutoResponseJob
  | AggregateMetricsJob
  | RefreshMaterializedViewsJob

/**
 * Job result interface for tracking completion
 */
export interface JobResult {
  success: boolean
  message?: string
  data?: Record<string, unknown>
  error?: {
    code: string
    message: string
    details?: unknown
  }
}
