/**
 * Marketing Hub Queue System
 *
 * Complete queue infrastructure for Marketing Hub background job processing.
 *
 * Quick Start:
 * ```typescript
 * import { marketingHubQueueService, JOB_TYPES } from './queues';
 *
 * // Initialize queues on app startup
 * await marketingHubQueueService.initialize();
 *
 * // Add a job
 * await marketingHubQueueService.addHighPriorityJob(
 *   JOB_TYPES.PROCESS_INQUIRY,
 *   {
 *     tenantId: 'tenant-123',
 *     inquiryId: 'inquiry-456',
 *     skipAutoResponse: false,
 *   }
 * );
 *
 * // Get queue stats
 * const stats = await marketingHubQueueService.getAllQueueStats();
 * console.log(stats);
 * ```
 *
 * @module marketing-hub/queues
 */

// Configuration
export {
  QUEUE_NAMES,
  JOB_TYPES,
  DEFAULT_JOB_OPTIONS,
  HIGH_PRIORITY_JOB_OPTIONS,
  NORMAL_PRIORITY_JOB_OPTIONS,
  LOW_PRIORITY_JOB_OPTIONS,
  QUEUE_OPTIONS,
  DLQ_OPTIONS,
} from './queue.config.js'

export type { QueueName, JobType } from './queue.config.js'

// Types
export type {
  TenantJobData,
  RunResearchAgentJob,
  GenerateInsightJob,
  GenerateCreativeJob,
  CheckBrandComplianceJob,
  ProcessCampaignJob,
  SendCampaignBatchJob,
  UpdateCampaignMetricsJob,
  ProcessInquiryJob,
  ClassifyInquiryJob,
  GenerateAutoResponseJob,
  AggregateMetricsJob,
  RefreshMaterializedViewsJob,
  MarketingHubJob,
  JobResult,
} from './queue.types.js'

// Queue Service
export { MarketingHubQueueService, marketingHubQueueService } from './queue.service.js'

export type { QueueStats } from './queue.service.js'

// Dead Letter Handler
export { DeadLetterHandler, deadLetterHandler } from './dead-letter.handler.js'

// Processors
export { BaseProcessor } from './processors/index.js'
