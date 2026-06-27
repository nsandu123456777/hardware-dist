/**
 * Marketing Hub Queue Configuration
 *
 * Defines queue names, job types, and default options for the Marketing Hub module.
 * Uses BullMQ for distributed job processing with Redis.
 *
 * Queue Priority Levels:
 * - High: Urgent jobs (inquiry auto-response, critical alerts)
 * - Normal: Standard processing (campaign delivery, creative generation)
 * - Low: Background work (research agents, analytics aggregation)
 * - Dead Letter: Failed jobs requiring manual intervention
 */

import type { QueueOptions, JobsOptions } from 'bullmq'

/**
 * Queue names for Marketing Hub
 */
export const QUEUE_NAMES = {
  HIGH_PRIORITY: 'marketing-hub-high',
  NORMAL_PRIORITY: 'marketing-hub-normal',
  LOW_PRIORITY: 'marketing-hub-low',
  DEAD_LETTER: 'marketing-hub-dlq',
} as const

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES]

/**
 * Job type constants
 * Used as job names when adding jobs to queues
 */
export const JOB_TYPES = {
  // Research Agent Jobs
  RUN_RESEARCH_AGENT: 'run_research_agent',
  GENERATE_INSIGHT: 'generate_insight',

  // Creative Generation Jobs
  GENERATE_CREATIVE: 'generate_creative',
  CHECK_BRAND_COMPLIANCE: 'check_brand_compliance',

  // Campaign Jobs
  PROCESS_CAMPAIGN: 'process_campaign',
  SEND_CAMPAIGN_BATCH: 'send_campaign_batch',
  UPDATE_CAMPAIGN_METRICS: 'update_campaign_metrics',
  CAMPAIGN_DELIVERY: 'campaign-delivery',
  CAMPAIGN_DELIVERY_RETRY: 'campaign-delivery-retry',
  CAMPAIGN_SCHEDULER: 'campaign-scheduler',

  // Inquiry Processing Jobs
  PROCESS_INQUIRY: 'process_inquiry',
  CLASSIFY_INQUIRY: 'classify_inquiry',
  GENERATE_AUTO_RESPONSE: 'generate_auto_response',
  ROUTE_INQUIRY: 'route-inquiry',
  RESPOND_INQUIRY: 'respond-inquiry',

  // Analytics Jobs
  AGGREGATE_METRICS: 'aggregate_metrics',
  REFRESH_MATERIALIZED_VIEWS: 'refresh_materialized_views',
} as const

export type JobType = (typeof JOB_TYPES)[keyof typeof JOB_TYPES]

/**
 * Default job options for all Marketing Hub jobs
 */
export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 1000, // 1s, 2s, 4s
  },
  removeOnComplete: {
    count: 1000,
    age: 24 * 3600, // 24 hours
  },
  removeOnFail: false, // Keep failed jobs for DLQ processing
}

/**
 * High priority queue options
 * For urgent jobs like inquiry auto-responses
 */
export const HIGH_PRIORITY_JOB_OPTIONS: JobsOptions = {
  ...DEFAULT_JOB_OPTIONS,
  attempts: 4, // More retries for critical jobs
  backoff: {
    type: 'exponential',
    delay: 500, // Faster retries: 0.5s, 1s, 2s, 4s
  },
  priority: 1, // Highest priority
}

/**
 * Normal priority queue options
 * For standard processing like campaign delivery
 */
export const NORMAL_PRIORITY_JOB_OPTIONS: JobsOptions = {
  ...DEFAULT_JOB_OPTIONS,
  priority: 5, // Medium priority
}

/**
 * Low priority queue options
 * For background work like research agents
 */
export const LOW_PRIORITY_JOB_OPTIONS: JobsOptions = {
  ...DEFAULT_JOB_OPTIONS,
  attempts: 2, // Fewer retries for background jobs
  backoff: {
    type: 'exponential',
    delay: 5000, // Slower retries: 5s, 10s
  },
  priority: 10, // Lowest priority
}

/**
 * Base queue options (shared by all queues)
 */
export const QUEUE_OPTIONS: Partial<QueueOptions> = {
  defaultJobOptions: DEFAULT_JOB_OPTIONS,
}

/**
 * Dead letter queue options
 * Jobs here are kept indefinitely for manual review
 */
export const DLQ_OPTIONS: Partial<QueueOptions> = {
  defaultJobOptions: {
    removeOnComplete: {
      count: 10000,
      age: 604800, // 7 days
    },
    removeOnFail: false, // Never auto-remove failed DLQ jobs
  },
}
