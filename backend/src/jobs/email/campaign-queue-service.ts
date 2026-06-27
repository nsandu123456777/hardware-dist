/**
 * Campaign Queue Service
 *
 * Provides functions for queueing campaign email jobs.
 * Uses BullMQ FlowProducer for parent/child job relationships.
 *
 * The FlowProducer is lazily initialized to avoid side effects on import.
 *
 * Usage:
 *   import { queueCampaign, closeFlowProducer } from './campaign-queue-service.js';
 *   await queueCampaign({ campaignId, templateId, recipients, ... });
 */

import { FlowProducer } from 'bullmq'
import { logger } from '../../utils/logger.js'

// ============================================================================
// Types
// ============================================================================

interface ABTestVariantData {
  id: string
  name: string
  percentage: number
  subject: string | null
  previewText: string | null
  content: string | null
}

interface ABTestData {
  id: string
  variants: ABTestVariantData[]
}

interface QueueCampaignParams {
  campaignId: string
  templateId: string | null
  tenantId: string
  recipients: Array<{
    contactId: string
    email: string
    firstName: string
    lastName: string
  }>
  fromEmail: string
  configSetName: string
  tenantName?: string
  abTest?: ABTestData
}

interface CampaignProgress {
  status: string
  totalBatches: number
  completedBatches: number
  progress: number
}

interface RedisConnectionOptions {
  host: string
  port: number
  password: string | undefined
  db: number
  maxRetriesPerRequest: null
}

// ============================================================================
// FlowProducer (lazy initialized)
// ============================================================================

let flowProducer: FlowProducer | null = null

/**
 * Get Redis connection options from environment
 */
function getRedisConnection(): RedisConnectionOptions {
  const redisUrl = process.env.REDIS_URL
  if (!redisUrl) {
    throw new Error('REDIS_URL environment variable is required for campaign queue')
  }

  const url = new URL(redisUrl)
  return {
    host: url.hostname,
    port: parseInt(url.port || '6379', 10),
    password: url.password || undefined,
    db: parseInt(url.pathname.slice(1) || '0', 10),
    maxRetriesPerRequest: null, // Required for BullMQ
  }
}

/**
 * Get or create the FlowProducer instance
 */
function getFlowProducer(): FlowProducer {
  if (!flowProducer) {
    flowProducer = new FlowProducer({ connection: getRedisConnection() })
    logger.info('Campaign FlowProducer initialized')
  }
  return flowProducer
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Split array into chunks of specified size
 */
function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size))
  }
  return chunks
}

// ============================================================================
// Queue Operations
// ============================================================================

/**
 * Queue a campaign for execution
 *
 * Creates a parent job with child batch jobs for parallel processing.
 * Each batch contains up to 1000 recipients to balance parallelism and memory.
 *
 * @param params - Campaign parameters including recipients
 * @throws Error if REDIS_URL is not configured
 */
export async function queueCampaign(params: QueueCampaignParams): Promise<void> {
  const { campaignId, templateId, tenantId, recipients, fromEmail, configSetName, tenantName, abTest } = params

  const BATCH_SIZE = 1000
  const batches = chunkArray(recipients, BATCH_SIZE)

  logger.info(
    {
      campaignId,
      totalRecipients: recipients.length,
      totalBatches: batches.length,
      batchSize: BATCH_SIZE,
      abTestId: abTest?.id,
      abTestVariantCount: abTest?.variants.length,
    },
    'Queueing campaign for execution'
  )

  // Track cumulative recipient index for consistent A/B test assignment across batches
  let cumulativeRecipientIndex = 0

  // Create child jobs for each batch
  const children = batches.map((batch, idx) => {
    const batchStartIndex = cumulativeRecipientIndex
    cumulativeRecipientIndex += batch.length

    return {
      name: 'send-batch',
      queueName: 'email:campaign',
      data: {
        campaignId,
        templateId,
        tenantId,
        batchIndex: idx,
        batchStartIndex, // Starting index for this batch in the overall recipient list
        totalRecipients: recipients.length, // Total for deterministic variant assignment
        recipients: batch,
        fromEmail,
        configSetName,
        tenantName,
        abTest, // Pass A/B test data to each batch
      },
      opts: { priority: 1000 },
    }
  })

  // Create parent job with all children
  const producer = getFlowProducer()
  await producer.add({
    name: 'campaign-execution',
    queueName: 'email:campaign-parent',
    data: {
      campaignId,
      totalRecipients: recipients.length,
      totalBatches: batches.length,
      abTestId: abTest?.id,
    },
    children,
  })

  logger.info({ campaignId, batches: batches.length, abTestId: abTest?.id }, 'Campaign queued successfully')
}

/**
 * Get campaign progress from BullMQ job states
 *
 * Queries the parent job and its children to calculate real-time progress.
 * This supplements the database-based progress (sentCount updates) with
 * queue-level metrics like batch completion status.
 *
 * @param campaignId - The campaign ID to check
 * @returns Progress information or null if no active job found
 */
export async function getCampaignProgress(campaignId: string): Promise<CampaignProgress | null> {
  try {
    // Import queue getters lazily to avoid circular dependencies
    const { getCampaignParentQueue, getCampaignQueue } = await import('./email-queues.js')

    const parentQueue = getCampaignParentQueue()
    const batchQueue = getCampaignQueue()

    // Find the parent job for this campaign
    // Jobs are named 'campaign-execution' with campaignId in data
    const parentJobs = await parentQueue.getJobs(['waiting', 'active', 'delayed'])
    const parentJob = parentJobs.find((job) => job.data?.campaignId === campaignId)

    if (!parentJob) {
      // No active parent job - campaign might be completed or not started
      return null
    }

    const totalBatches = parentJob.data.totalBatches || 0

    // Get all batch jobs for this campaign
    const allBatchJobs = await batchQueue.getJobs(['waiting', 'active', 'completed', 'failed'])
    const campaignBatchJobs = allBatchJobs.filter((job) => job.data?.campaignId === campaignId)

    // Count completed batches
    const completedBatches = campaignBatchJobs.filter((job) => job.finishedOn !== undefined).length

    // Calculate progress percentage
    const progress = totalBatches > 0 ? Math.round((completedBatches / totalBatches) * 100) : 0

    // Determine status based on job state
    let status: string
    const jobState = await parentJob.getState()

    if (jobState === 'completed') {
      status = 'completed'
    } else if (jobState === 'failed') {
      status = 'failed'
    } else if (jobState === 'active' || completedBatches > 0) {
      status = 'sending'
    } else {
      status = 'queued'
    }

    return {
      status,
      totalBatches,
      completedBatches,
      progress,
    }
  } catch (error) {
    logger.error({ campaignId, err: error }, 'Error getting campaign progress')
    return null
  }
}

// ============================================================================
// Lifecycle Management
// ============================================================================

/**
 * Close the FlowProducer gracefully
 * Should be called during application shutdown
 */
export async function closeFlowProducer(): Promise<void> {
  if (flowProducer) {
    try {
      await flowProducer.close()
      flowProducer = null
      logger.info('Campaign FlowProducer closed')
    } catch (error) {
      logger.error({ err: error }, 'Error closing FlowProducer')
    }
  }
}

/**
 * Check if FlowProducer is initialized
 */
export function isFlowProducerInitialized(): boolean {
  return flowProducer !== null
}
