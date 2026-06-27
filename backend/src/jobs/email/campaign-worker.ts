/**
 * Campaign Email Workers
 *
 * BullMQ workers for processing campaign email batches.
 * Uses a factory pattern to allow controlled lifecycle management.
 *
 * Workers:
 * - campaignWorker: Processes email batches (sends emails via SES)
 * - campaignParentWorker: Aggregates batch results and updates campaign status
 * - dlqWorker: Stores permanently failed emails for manual review
 *
 * Usage:
 *   import { createCampaignWorkers } from './campaign-worker.js';
 *   const workers = createCampaignWorkers(redisConnection);
 *   // ... later ...
 *   await workers.campaignWorker.close();
 */

import type { Job } from 'bullmq'
import type * as EmailQueuesModule from './email-queues.js'
import { Worker, UnrecoverableError } from 'bullmq'
import { prisma } from '../../config/index.js'
import { env } from '../../config/env.js'
import { sendEmailViaSES } from '../../lib/ses/ses-email-sender.js'
import { logger } from '../../utils/logger.js'
import suppressionService from '../../modules/campaigns/suppression.service.js'
import { generateUnsubscribeToken } from '../../modules/compliance/unsubscribe.routes.js'
import type { PersonalizationData } from '../../modules/campaigns/campaign.types.js'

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

interface BatchJobData {
  campaignId: string
  templateId: string
  tenantId: string
  batchIndex: number
  batchStartIndex: number
  totalRecipients: number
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

interface ParentJobData {
  campaignId: string
  totalRecipients: number
  totalBatches: number
}

interface BatchResult {
  sent: number
  failed: number
  bounced: number
}

interface RedisConnectionOptions {
  host: string
  port: number
  password: string | undefined
  db: number
  maxRetriesPerRequest: null
}

interface CampaignWorkers {
  campaignWorker: Worker<BatchJobData, BatchResult>
  campaignParentWorker: Worker<ParentJobData, void>
  dlqWorker: Worker
}

// ============================================================================
// A/B Test Variant Assignment
// ============================================================================

/**
 * Assign a recipient to an A/B test variant based on their index
 * Uses deterministic assignment based on position for reproducibility
 * (same recipient always gets same variant if campaign is paused/resumed)
 *
 * @param recipientIndex - Global index of recipient in the campaign
 * @param totalRecipients - Total number of recipients in the campaign
 * @param variants - Array of A/B test variants with percentages
 * @returns The assigned variant or null if no A/B test
 */
function assignRecipientToVariant(
  recipientIndex: number,
  totalRecipients: number,
  variants: ABTestVariantData[]
): ABTestVariantData | null {
  if (!variants || variants.length === 0) {
    return null
  }

  // If only one variant (forced winner scenario), always use it
  if (variants.length === 1) {
    return variants[0]
  }

  // Use deterministic assignment based on position
  // This ensures reproducibility if campaign is paused and resumed
  const normalizedPosition = recipientIndex / totalRecipients
  let cumulative = 0

  for (const variant of variants) {
    cumulative += variant.percentage / 100
    if (normalizedPosition < cumulative) {
      return variant
    }
  }

  // Fallback to last variant (handles floating point edge cases)
  return variants[variants.length - 1]
}

// ============================================================================
// Template Rendering
// ============================================================================

/**
 * Render email template with personalization data
 */
function renderTemplate(html: string, subject: string, data: PersonalizationData): { html: string; subject: string } {
  let renderedHtml = html
  let renderedSubject = subject

  const tokens: Record<string, string> = {
    firstName: data.firstName || '',
    lastName: data.lastName || '',
    fullName: `${data.firstName || ''} ${data.lastName || ''}`.trim(),
    email: data.email || '',
    vehicleMake: data.vehicleMake || '',
    vehicleModel: data.vehicleModel || '',
    vehicleYear: data.vehicleYear?.toString() || '',
    branchName: data.branchName || '',
    branchAddress: data.branchAddress || '',
    branchPhone: data.branchPhone || '',
    salesRepName: data.salesRepName || '',
  }

  // Include any additional data fields
  for (const [key, value] of Object.entries(data)) {
    if (!(key in tokens) && value !== undefined) {
      tokens[key] = String(value)
    }
  }

  // Replace all {{token}} placeholders
  for (const [key, value] of Object.entries(tokens)) {
    const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g')
    renderedHtml = renderedHtml.replace(regex, String(value))
    renderedSubject = renderedSubject.replace(regex, String(value))
  }

  return { html: renderedHtml, subject: renderedSubject }
}

// ============================================================================
// Job Processors
// ============================================================================

/**
 * Process a batch of campaign emails
 */
async function processBatch(job: Job<BatchJobData>): Promise<BatchResult> {
  const {
    campaignId,
    templateId,
    tenantId,
    batchIndex,
    batchStartIndex,
    totalRecipients,
    recipients,
    fromEmail,
    configSetName,
    tenantName,
    abTest,
  } = job.data

  logger.info(
    {
      campaignId,
      batchIndex,
      recipientCount: recipients.length,
      abTestId: abTest?.id,
      variantCount: abTest?.variants.length,
    },
    'Processing campaign batch'
  )

  const template = await prisma.emailTemplate.findUnique({
    where: { id: templateId },
  })

  if (!template) {
    throw new UnrecoverableError(`Email template ${templateId} not found`)
  }

  // Filter out suppressed emails (bounced, complained, unsubscribed)
  const recipientEmails = recipients.map((r) => r.email)
  const { allowed, suppressed } = await suppressionService.filterSuppressed(tenantId, recipientEmails)
  const allowedSet = new Set(allowed)
  const filteredRecipients = recipients.filter((r) => allowedSet.has(r.email.toLowerCase().trim()))

  if (suppressed.length > 0) {
    logger.info({ campaignId, batchIndex, suppressedCount: suppressed.length }, 'Skipping suppressed recipients')
  }

  const stats: BatchResult = { sent: 0, failed: 0, bounced: 0 }

  // Track variant stats for batch-level atomic updates
  const variantStats = new Map<string, { sent: number; failed: number }>()

  for (let i = 0; i < filteredRecipients.length; i++) {
    const recipient = filteredRecipients[i]

    // Calculate global recipient index for A/B test assignment
    const globalRecipientIndex = (batchStartIndex || 0) + i

    // Assign recipient to a variant (if A/B test active)
    const variant = abTest
      ? assignRecipientToVariant(globalRecipientIndex, totalRecipients || 1, abTest.variants)
      : null

    try {
      // Use variant's subject/content if provided, otherwise fall back to template
      const subjectToUse = variant?.subject || template.subject
      const htmlToUse = variant?.content || template.html

      const { html, subject } = renderTemplate(htmlToUse, subjectToUse, {
        firstName: recipient.firstName,
        lastName: recipient.lastName,
        email: recipient.email,
      })

      // Create CampaignSend record BEFORE sending so we have an ID for SES tags
      // Now includes variantId for A/B test tracking
      const campaignSend = await prisma.campaignSend.create({
        data: {
          campaignId,
          contactId: recipient.contactId,
          toEmail: recipient.email,
          fromEmail,
          subject,
          status: 'pending',
          variantId: variant?.id || null,
        },
      })

      // Generate unsubscribe URL and headers for CAN-SPAM/GDPR compliance
      const unsubscribeToken = generateUnsubscribeToken({
        tenantId,
        contactId: recipient.contactId,
        email: recipient.email,
      })
      const backendUrl = env.BACKEND_URL || 'http://localhost:4000'
      const unsubscribeUrl = `${backendUrl}/api/compliance/unsubscribe/list?token=${unsubscribeToken}`

      const result = await sendEmailViaSES({
        tenantName,
        configSetName,
        fromEmail,
        toEmail: recipient.email,
        subject,
        htmlBody: html,
        textBody: template.text || undefined,
        tags: {
          // These tags are sent to SES and returned in webhook events
          campaign_send_id: campaignSend.id,
          tenant_id: tenantId,
          campaign_id: campaignId,
        },
        headers: [
          // RFC 8058 One-Click Unsubscribe headers
          { name: 'List-Unsubscribe', value: `<${unsubscribeUrl}>` },
          { name: 'List-Unsubscribe-Post', value: 'List-Unsubscribe=One-Click' },
        ],
      })

      if (result.success) {
        stats.sent++
        await prisma.campaignSend.update({
          where: { id: campaignSend.id },
          data: {
            status: 'sent',
            sesMessageId: result.messageId,
            sentAt: new Date(),
          },
        })

        // Track variant-level sent stats
        if (variant) {
          const vStats = variantStats.get(variant.id) || { sent: 0, failed: 0 }
          vStats.sent++
          variantStats.set(variant.id, vStats)
        }
      } else {
        stats.failed++
        await prisma.campaignSend.update({
          where: { id: campaignSend.id },
          data: {
            status: 'failed',
            errorMessage: result.error?.message,
          },
        })

        // Track variant-level failed stats
        if (variant) {
          const vStats = variantStats.get(variant.id) || { sent: 0, failed: 0 }
          vStats.failed++
          variantStats.set(variant.id, vStats)
        }

        logger.warn(
          { campaignId, campaignSendId: campaignSend.id, variantId: variant?.id, error: result.error },
          'Campaign send failed'
        )
      }

      // Update progress every 100 recipients
      if (i % 100 === 0) {
        await job.updateProgress({
          batchIndex,
          processed: i + 1,
          total: filteredRecipients.length,
        })
      }
    } catch (error: unknown) {
      stats.failed++
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      logger.error(
        { campaignId, contactId: recipient.contactId, variantId: variant?.id, error: errorMessage },
        'Error sending campaign email'
      )

      // Track variant-level failed stats
      if (variant) {
        const vStats = variantStats.get(variant.id) || { sent: 0, failed: 0 }
        vStats.failed++
        variantStats.set(variant.id, vStats)
      }
    }
  }

  logger.info(
    { campaignId, batchIndex, stats, variantStats: Object.fromEntries(variantStats) },
    'Batch processing completed'
  )

  // Atomically increment campaign stats after batch completes
  // This provides real-time progress updates to the frontend
  await prisma.$executeRaw`
    UPDATE campaigns
    SET
      sent_count = sent_count + ${stats.sent},
      failed_count = failed_count + ${stats.failed},
      bounced_count = bounced_count + ${stats.bounced},
      updated_at = NOW()
    WHERE id = ${campaignId}::uuid
  `

  // Atomically update variant stats for A/B testing
  for (const [variantId, vStats] of variantStats) {
    await prisma.$executeRaw`
      UPDATE ab_test_variants
      SET
        sent = sent + ${vStats.sent},
        updated_at = NOW()
      WHERE id = ${variantId}
    `
  }

  logger.debug({ campaignId, batchIndex, incrementedBy: stats }, 'Campaign stats incremented')

  return stats
}

/**
 * Process parent job - finalizes campaign after all batches complete
 *
 * Since batches now increment stats atomically, we only need to:
 * 1. Mark the campaign as completed
 * 2. Set the completion timestamp
 * 3. Verify final counts match expectations (log warning if drift detected)
 */
async function processParent(job: Job<ParentJobData>): Promise<void> {
  const { campaignId, totalRecipients, totalBatches } = job.data

  logger.info({ campaignId, totalRecipients, totalBatches }, 'Finalizing campaign after all batches complete')

  // Get expected totals from child job results for verification
  const childResults = await job.getChildrenValues()
  const expected = { sent: 0, failed: 0, bounced: 0 }

  Object.values(childResults).forEach((result: unknown) => {
    const typedResult = result as BatchResult | null
    if (typedResult) {
      expected.sent += typedResult.sent || 0
      expected.failed += typedResult.failed || 0
      expected.bounced += typedResult.bounced || 0
    }
  })

  // Get current campaign stats (should match expected from batch increments)
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: { sentCount: true, failedCount: true, bouncedCount: true },
  })

  // Log warning if counts drifted (shouldn't happen, but good to detect)
  if (campaign) {
    const drift = {
      sent: expected.sent - campaign.sentCount,
      failed: expected.failed - campaign.failedCount,
      bounced: expected.bounced - campaign.bouncedCount,
    }

    if (drift.sent !== 0 || drift.failed !== 0 || drift.bounced !== 0) {
      logger.warn({ campaignId, expected, actual: campaign, drift }, 'Campaign stats drift detected - reconciling')

      // Reconcile by setting final counts from child results
      await prisma.campaign.update({
        where: { id: campaignId },
        data: {
          status: 'completed',
          sentCount: expected.sent,
          failedCount: expected.failed,
          bouncedCount: expected.bounced,
          completedAt: new Date(),
        },
      })
    } else {
      // No drift - just mark completed
      await prisma.campaign.update({
        where: { id: campaignId },
        data: {
          status: 'completed',
          completedAt: new Date(),
        },
      })
    }
  } else {
    // Campaign not found - log error but don't throw (job should complete)
    logger.error({ campaignId }, 'Campaign not found during finalization')
  }

  logger.info({ campaignId, stats: expected }, 'Campaign completed')
}

// ============================================================================
// Worker Factory
// ============================================================================

/**
 * Create campaign workers with the provided Redis connection
 *
 * This factory function creates all campaign-related workers.
 * Workers are not created until this function is called, preventing
 * side effects on module import.
 *
 * @param connection - Redis connection options for BullMQ
 * @returns Object containing all worker instances
 */
export function createCampaignWorkers(connection: RedisConnectionOptions): CampaignWorkers {
  // Create the dead letter queue reference for failed job handling
  // Note: We need to import this lazily to avoid circular dependencies
  let deadLetterQueuePromise: Promise<typeof EmailQueuesModule> | null = null

  const getDeadLetterQueue = async () => {
    if (!deadLetterQueuePromise) {
      deadLetterQueuePromise = import('./email-queues.js')
    }
    return (await deadLetterQueuePromise).getDeadLetterQueue()
  }

  // Campaign batch worker
  const campaignWorker = new Worker<BatchJobData, BatchResult>('email:campaign', processBatch, {
    connection,
    concurrency: 10,
    limiter: { max: 14, duration: 1000 }, // SES rate limit: 14/sec
    settings: {
      backoffStrategy: (attemptsMade: number, _type: string | undefined, err: Error | undefined) => {
        // Longer backoff for SES throttling
        if (err?.message?.includes('Throttling')) {
          return Math.pow(2, attemptsMade) * 10000
        }

        // Backoff with jitter for service unavailable
        if (err?.message?.includes('ServiceUnavailable')) {
          const baseDelay = Math.pow(2, attemptsMade) * 5000
          const jitter = Math.random() * 0.3
          return baseDelay * (1 + jitter)
        }

        // Standard exponential backoff
        return Math.pow(2, attemptsMade) * 1000
      },
    },
  })

  // Campaign parent worker (aggregates batch results)
  const campaignParentWorker = new Worker<ParentJobData, void>('email:campaign-parent', processParent, {
    connection,
    concurrency: 5,
  })

  // Dead letter queue worker (stores failed emails)
  const dlqWorker = new Worker(
    'email:dead-letter',
    async (job: Job) => {
      // NOTE: FailedEmail model not in Prisma schema yet
      // When added, store failed emails in database for manual review
      // For now, just log them

      logger.error(
        {
          jobId: job.id,
          campaignId: job.data.data?.campaignId,
          contactId: job.data.data?.contactId,
          email: job.data.data?.toEmail,
          errorMessage: job.data.error?.message,
          errorCode: job.data.error?.code,
          attempts: job.data.attemptsMade,
        },
        'Failed email (not persisted - FailedEmail model not in schema)'
      )
    },
    {
      connection,
      concurrency: 5,
    }
  )

  // ============================================================================
  // Event Handlers
  // ============================================================================

  campaignWorker.on('failed', async (job, err) => {
    if (!job) return

    const isUnrecoverable = err instanceof UnrecoverableError
    const retriesExhausted = job.attemptsMade >= (job.opts.attempts || 1)

    if (isUnrecoverable || retriesExhausted) {
      try {
        const dlq = await getDeadLetterQueue()
        await dlq.add('failed-email', {
          originalQueue: 'email:campaign',
          jobId: job.id,
          jobName: job.name,
          data: job.data,
          error: {
            message: err.message,
            stack: err.stack,
            code: (err as NodeJS.ErrnoException).code,
          },
          attemptsMade: job.attemptsMade,
          timestamp: new Date().toISOString(),
        })

        logger.error(
          { jobId: job.id, campaignId: job.data.campaignId, error: err.message },
          'Job moved to dead letter queue'
        )
      } catch (dlqError) {
        logger.error({ jobId: job.id, error: dlqError }, 'Failed to move job to dead letter queue')
      }
    }
  })

  campaignWorker.on('error', async (err) => {
    if (err.message.includes('Throttling') || err.message.includes('429')) {
      logger.warn('SES throttling detected, pausing queue for 60 seconds')
      await campaignWorker.rateLimit(60000)
    }
  })

  campaignWorker.on('completed', (job) => {
    logger.debug(
      { jobId: job.id, campaignId: job.data.campaignId, batchIndex: job.data.batchIndex },
      'Batch job completed'
    )
  })

  campaignParentWorker.on('completed', (job) => {
    logger.info({ jobId: job.id, campaignId: job.data.campaignId }, 'Campaign parent job completed')
  })

  campaignParentWorker.on('failed', (job, err) => {
    if (!job) return
    logger.error({ jobId: job.id, campaignId: job.data.campaignId, error: err.message }, 'Campaign parent job failed')
  })

  dlqWorker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, error: err.message }, 'Dead letter queue job failed')
  })

  logger.info('Campaign workers created')

  return {
    campaignWorker,
    campaignParentWorker,
    dlqWorker,
  }
}
