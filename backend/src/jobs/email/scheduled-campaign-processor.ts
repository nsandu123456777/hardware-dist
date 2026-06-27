/**
 * Scheduled Campaign Processor
 *
 * BullMQ worker that periodically checks for campaigns scheduled to be sent.
 * Uses a repeatable job that runs every minute to find campaigns where
 * scheduledFor <= now() and status = 'scheduled'.
 *
 * Architecture:
 * - Runs as a repeatable job every minute (configurable)
 * - Finds all due campaigns across all tenants
 * - Triggers execution via the campaign queue service
 * - Updates campaign status to 'sending'
 *
 * Usage:
 *   import { createScheduledCampaignProcessor, addScheduledCampaignJob } from './scheduled-campaign-processor.js';
 *   const worker = createScheduledCampaignProcessor(redisConnection);
 *   await addScheduledCampaignJob(); // Adds the repeatable job
 */

import type { Job } from 'bullmq';
import { Worker, Queue } from 'bullmq'
import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'

// ============================================================================
// Types
// ============================================================================

interface ScheduledCampaignJobData {
  type: 'check-scheduled-campaigns'
}

interface RedisConnectionOptions {
  host: string
  port: number
  password: string | undefined
  db: number
  maxRetriesPerRequest: null
}

// ============================================================================
// Queue
// ============================================================================

const QUEUE_NAME = 'email:scheduled-campaigns'
let scheduledCampaignQueue: Queue | null = null

/**
 * Get or create the scheduled campaign queue
 */
export function getScheduledCampaignQueue(connection: RedisConnectionOptions): Queue {
  if (!scheduledCampaignQueue) {
    scheduledCampaignQueue = new Queue(QUEUE_NAME, { connection })
    logger.info('Scheduled campaign queue initialized')
  }
  return scheduledCampaignQueue
}

/**
 * Close the scheduled campaign queue
 */
export async function closeScheduledCampaignQueue(): Promise<void> {
  if (scheduledCampaignQueue) {
    await scheduledCampaignQueue.close()
    scheduledCampaignQueue = null
    logger.info('Scheduled campaign queue closed')
  }
}

// ============================================================================
// Job Processor
// ============================================================================

/**
 * Process scheduled campaign check job
 * Finds all campaigns where scheduledFor has passed and triggers execution
 */
async function processScheduledCampaigns(job: Job<ScheduledCampaignJobData>): Promise<{ processed: number }> {
  const now = new Date()

  logger.debug({ timestamp: now.toISOString() }, 'Checking for scheduled campaigns')

  // Find all campaigns that are scheduled and due
  const dueCampaigns = await prisma.campaign.findMany({
    where: {
      status: 'scheduled',
      scheduledFor: {
        lte: now,
      },
    },
    select: {
      id: true,
      name: true,
      tenantId: true,
      templateId: true,
      segmentation: true,
      branchId: true,
      departmentId: true,
      scheduledFor: true,
    },
  })

  if (dueCampaigns.length === 0) {
    logger.debug('No scheduled campaigns due')
    return { processed: 0 }
  }

  logger.info(
    { count: dueCampaigns.length, campaignIds: dueCampaigns.map((c) => c.id) },
    'Found scheduled campaigns to execute'
  )

  let processed = 0

  for (const campaign of dueCampaigns) {
    try {
      await executeCampaign(campaign)
      processed++
    } catch (error) {
      logger.error({ campaignId: campaign.id, error }, 'Failed to execute scheduled campaign')
      // Mark campaign as failed so it doesn't retry forever
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: {
          status: 'failed',
          metadata: {
            ...(typeof campaign.segmentation === 'object' ? {} : {}),
            scheduledExecutionError: error instanceof Error ? error.message : 'Unknown error',
            scheduledExecutionFailedAt: new Date().toISOString(),
          },
        },
      })
    }
  }

  return { processed }
}

/**
 * Execute a single scheduled campaign
 */
async function executeCampaign(campaign: {
  id: string
  name: string
  tenantId: string
  templateId: string | null
  segmentation: unknown
  branchId: string | null
  departmentId: string | null
}): Promise<void> {
  const { id, tenantId, templateId, segmentation, branchId, departmentId } = campaign

  // Import dynamically to avoid circular dependencies
  const { queueCampaign } = await import('./campaign-queue-service.js')

  // Calculate recipients
  const where: Record<string, unknown> = {
    tenantId,
    email: { not: null },
    emailVerified: true,
  }

  // Apply segmentation filters (simplified - full logic is in campaign.service.ts)
  const seg = segmentation as Record<string, unknown> | undefined
  if (seg) {
    if (seg.lifecycleStage) {
      where.lifecycleStage = { in: seg.lifecycleStage }
    }
    if (seg.tags && Array.isArray(seg.tags) && seg.tags.length > 0) {
      where.tags = { hasSome: seg.tags }
    }
  }

  // Apply branch scope
  if (branchId) {
    where.OR = [{ deals: { some: { branchId } } }, { vehicles: { some: { branchId } } }]
  }

  const contacts = await prisma.contact.findMany({
    where,
    select: { id: true, email: true, firstName: true, lastName: true },
  })

  if (contacts.length === 0) {
    logger.warn({ campaignId: id }, 'Scheduled campaign has no recipients')
    await prisma.campaign.update({
      where: { id },
      data: { status: 'completed', completedAt: new Date() },
    })
    return
  }

  // Get tenant info
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { name: true, settings: true },
  })

  // Fetch branch if campaign is branch-specific
  let branch: { email: string | null; settings: unknown } | null = null
  if (branchId) {
    branch = await prisma.branch.findUnique({
      where: { id: branchId },
      select: { email: true, settings: true },
    })
  }

  // Determine from email with priority:
  // 1. Branch settings.campaignFromEmail (explicit campaign email for branch)
  // 2. Branch email field (general branch contact email)
  // 3. Tenant settings.campaignFromEmail (tenant-wide campaign email)
  // 4. Tenant settings.defaultFromEmail (tenant-wide default)
  // 5. AWS_SES_FROM_EMAIL env var
  // 6. Hardcoded fallback
  const branchSettings = branch?.settings as Record<string, unknown> | null
  const tenantSettings = tenant?.settings as Record<string, unknown> | null

  const fromEmail =
    (branchSettings?.campaignFromEmail as string) ||
    branch?.email ||
    (tenantSettings?.campaignFromEmail as string) ||
    (tenantSettings?.defaultFromEmail as string) ||
    process.env.AWS_SES_FROM_EMAIL ||
    'noreply@zorah.app'

  const configSetName = process.env.AWS_SES_CONFIG_SET || 'zorah-campaigns'

  // Mark as sending before queueing
  await prisma.campaign.update({
    where: { id },
    data: {
      status: 'sending',
      startedAt: new Date(),
      totalRecipients: contacts.length,
    },
  })

  // Queue the campaign
  await queueCampaign({
    campaignId: id,
    templateId,
    tenantId,
    recipients: contacts.map((c) => ({
      contactId: c.id,
      email: c.email!,
      firstName: c.firstName,
      lastName: c.lastName,
    })),
    fromEmail,
    configSetName,
    tenantName: tenant?.name,
  })

  logger.info({ campaignId: id, recipients: contacts.length }, 'Scheduled campaign execution started')
}

// ============================================================================
// Worker Factory
// ============================================================================

/**
 * Create the scheduled campaign processor worker
 */
export function createScheduledCampaignProcessor(connection: RedisConnectionOptions): Worker<ScheduledCampaignJobData> {
  const worker = new Worker<ScheduledCampaignJobData>(QUEUE_NAME, processScheduledCampaigns, {
    connection,
    concurrency: 1, // Only one check at a time
    limiter: {
      max: 1,
      duration: 30000, // Max 1 job per 30 seconds (safety)
    },
  })

  worker.on('completed', (job, result) => {
    if (result.processed > 0) {
      logger.info({ jobId: job?.id, processed: result.processed }, 'Scheduled campaign check completed')
    }
  })

  worker.on('failed', (job, error) => {
    logger.error({ jobId: job?.id, error }, 'Scheduled campaign check failed')
  })

  logger.info('Scheduled campaign processor worker created')

  return worker
}

/**
 * Add the repeatable job for checking scheduled campaigns
 * Should be called once during worker startup
 */
export async function addScheduledCampaignJob(connection: RedisConnectionOptions): Promise<void> {
  const queue = getScheduledCampaignQueue(connection)

  // Remove any existing repeatable jobs first (to handle config changes)
  const existingJobs = await queue.getRepeatableJobs()
  for (const job of existingJobs) {
    await queue.removeRepeatableByKey(job.key)
  }

  // Add the repeatable job - runs every minute
  await queue.add(
    'check-scheduled',
    { type: 'check-scheduled-campaigns' },
    {
      repeat: {
        pattern: '* * * * *', // Every minute
      },
      removeOnComplete: 100, // Keep last 100 completed jobs for debugging
      removeOnFail: 100,
    }
  )

  logger.info('Scheduled campaign repeatable job added (runs every minute)')
}
