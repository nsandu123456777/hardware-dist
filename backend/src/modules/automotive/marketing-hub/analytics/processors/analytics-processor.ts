/**
 * Analytics Processor
 * Background job processor for analytics tasks
 */

import type { Job } from 'bullmq'
import { logger } from '../../../../../utils/logger.js'
import type { TenantContext } from '../../services/base.service.js'
import type { DateRange } from '../analytics.schema.js'
import { reportScheduler } from '../reports/report-scheduler.js'
import { feedbackLoop } from '../optimization/feedback-loop.js'
import { analyticsService } from '../analytics.service.js'

// Job types
export interface ScheduledReportJob {
  type: 'scheduled_report'
  scheduleId: string
}

export interface FeedbackAnalysisJob {
  type: 'feedback_analysis'
  tenantId: string
  branchId?: string
}

export interface SnapshotGenerationJob {
  type: 'snapshot_generation'
  tenantId: string
  branchId?: string
  dateRange: DateRange
}

export interface CampaignFeedbackJob {
  type: 'campaign_feedback'
  campaignId: string
  tenantId: string
  branchId?: string
  metrics: {
    openRate: number
    clickRate: number
    conversionRate: number
    unsubscribeRate: number
  }
  context: {
    type: string
    audienceSize: number
    dayOfWeek: number
    hourOfDay: number
    subjectLineLength: number
    hasPersonalization: boolean
  }
}

export interface InquiryFeedbackJob {
  type: 'inquiry_feedback'
  inquiryId: string
  tenantId: string
  branchId?: string
  outcome: {
    converted: boolean
    responseTime: number
    touchpoints: number
    dealValue?: number
  }
  context: {
    source: string
    intent: string
    urgency: string
    hasVehicleInterest: boolean
    assignedToExperienced: boolean
  }
}

export type AnalyticsJob =
  | ScheduledReportJob
  | FeedbackAnalysisJob
  | SnapshotGenerationJob
  | CampaignFeedbackJob
  | InquiryFeedbackJob

/**
 * Process analytics jobs
 */
export async function processAnalyticsJob(job: Job<AnalyticsJob>): Promise<unknown> {
  const { data } = job

  logger.info({ jobId: job.id, type: data.type }, 'Processing analytics job')

  try {
    switch (data.type) {
      case 'scheduled_report':
        return await processScheduledReport(data)

      case 'feedback_analysis':
        return await processFeedbackAnalysis(data)

      case 'snapshot_generation':
        return await processSnapshotGeneration(data)

      case 'campaign_feedback':
        return await processCampaignFeedback(data)

      case 'inquiry_feedback':
        return await processInquiryFeedback(data)

      default:
        throw new Error(`Unknown analytics job type: ${(data as any).type}`)
    }
  } catch (error) {
    logger.error({ err: error, jobId: job.id, type: data.type }, 'Analytics job failed')
    throw error
  }
}

/**
 * Process scheduled report generation
 */
async function processScheduledReport(job: ScheduledReportJob): Promise<{
  reportId: string
  success: boolean
  error?: string
}> {
  // Get all due schedules
  const dueSchedules = await reportScheduler.getDueSchedules()

  // Find the specific schedule if provided
  const targetSchedule = job.scheduleId ? dueSchedules.find((s) => s.schedule.id === job.scheduleId) : null

  if (job.scheduleId && !targetSchedule) {
    // Schedule might not be due yet or doesn't exist
    return { reportId: '', success: true, error: 'Schedule not due or not found' }
  }

  // Execute the schedule(s)
  const schedulesToProcess = targetSchedule ? [targetSchedule] : dueSchedules

  const results = await Promise.all(
    schedulesToProcess.map(async ({ schedule, ctx }) => {
      return reportScheduler.executeScheduledReport(schedule, ctx)
    })
  )

  // Return first result for single schedule, or summary for bulk
  if (job.scheduleId) {
    return results[0] || { reportId: '', success: false, error: 'No result' }
  }

  return {
    reportId: `bulk_${Date.now()}`,
    success: results.every((r) => r.success),
    error: results.some((r) => r.error) ? 'Some reports failed' : undefined,
  }
}

/**
 * Process feedback analysis
 */
async function processFeedbackAnalysis(job: FeedbackAnalysisJob): Promise<{
  insightsCount: number
  topPatterns: number
  underperformingPatterns: number
}> {
  const ctx: TenantContext = {
    tenantId: job.tenantId,
    branchId: job.branchId,
    userId: 'system',
  }

  const summary = await feedbackLoop.analyzeFeedback(ctx, { daysBack: 30 })

  return {
    insightsCount: summary.insights.length,
    topPatterns: summary.topPerformingPatterns.length,
    underperformingPatterns: summary.underperformingPatterns.length,
  }
}

/**
 * Process snapshot generation
 */
async function processSnapshotGeneration(job: SnapshotGenerationJob): Promise<{
  success: boolean
  snapshotId: string
}> {
  const ctx: TenantContext = {
    tenantId: job.tenantId,
    branchId: job.branchId,
    userId: 'system',
  }

  const snapshot = await analyticsService.getAnalyticsSnapshot(job.dateRange, ctx)

  // The snapshot is returned to the job result
  // In production, this might be stored or cached
  return {
    success: true,
    snapshotId: `snapshot_${Date.now()}`,
  }
}

/**
 * Process campaign feedback recording
 */
async function processCampaignFeedback(job: CampaignFeedbackJob): Promise<{
  success: boolean
}> {
  const ctx: TenantContext = {
    tenantId: job.tenantId,
    branchId: job.branchId,
    userId: 'system',
  }

  await feedbackLoop.recordCampaignResult(job.campaignId, job.metrics, job.context, ctx)

  return { success: true }
}

/**
 * Process inquiry feedback recording
 */
async function processInquiryFeedback(job: InquiryFeedbackJob): Promise<{
  success: boolean
}> {
  const ctx: TenantContext = {
    tenantId: job.tenantId,
    branchId: job.branchId,
    userId: 'system',
  }

  await feedbackLoop.recordInquiryOutcome(job.inquiryId, job.outcome, job.context, ctx)

  return { success: true }
}

/**
 * Create a scheduled report processor for cron jobs
 */
export function createScheduledReportProcessor() {
  return async () => {
    logger.info('Running scheduled report processor')

    const dueSchedules = await reportScheduler.getDueSchedules()

    if (dueSchedules.length === 0) {
      logger.debug('No reports due for generation')
      return
    }

    logger.info({ count: dueSchedules.length }, 'Processing due report schedules')

    const results = await Promise.allSettled(
      dueSchedules.map(async ({ schedule, ctx }) => {
        return reportScheduler.executeScheduledReport(schedule, ctx)
      })
    )

    const succeeded = results.filter((r) => r.status === 'fulfilled').length
    const failed = results.filter((r) => r.status === 'rejected').length

    logger.info({ succeeded, failed }, 'Scheduled report processing complete')
  }
}
