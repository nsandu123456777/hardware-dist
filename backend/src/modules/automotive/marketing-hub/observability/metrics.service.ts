/**
 * Marketing Hub Metrics Service
 *
 * Provides convenience methods for recording metrics with proper labels.
 * Ensures consistent metric recording across Marketing Hub services.
 */

import * as metrics from './metrics.js'
import { logger } from '../../../../utils/logger.js'

/**
 * Tenant context for metric recording
 */
export interface TenantContext {
  tenantId: string
  branchId?: string
}

/**
 * Marketing Hub Metrics Recording Service
 */
export class MetricsService {
  // ============================================
  // RESEARCH AGENTS
  // ============================================

  recordInsightGenerated(ctx: TenantContext, agentType: string, insightType: string): void {
    metrics.insightsGenerated.inc({
      tenant_id: ctx.tenantId,
      branch_id: ctx.branchId || 'corporate',
      agent_type: agentType,
      insight_type: insightType,
    })
  }

  recordInsightAccepted(ctx: TenantContext, agentType: string): void {
    metrics.insightsAccepted.inc({
      tenant_id: ctx.tenantId,
      agent_type: agentType,
    })
  }

  recordInsightDismissed(ctx: TenantContext, agentType: string, dismissReason?: string): void {
    metrics.insightsDismissed.inc({
      tenant_id: ctx.tenantId,
      agent_type: agentType,
      dismiss_reason: dismissReason || 'not_specified',
    })
  }

  recordAgentExecutionDuration(ctx: TenantContext, agentType: string, durationSeconds: number): void {
    metrics.agentExecutionDuration.observe(
      {
        tenant_id: ctx.tenantId,
        agent_type: agentType,
      },
      durationSeconds
    )
  }

  updateInsightActionRate(ctx: TenantContext, agentType: string, rate: number): void {
    metrics.insightActionRate.set(
      {
        tenant_id: ctx.tenantId,
        agent_type: agentType,
      },
      rate
    )
  }

  // ============================================
  // CAMPAIGNS
  // ============================================

  recordCampaignLaunched(ctx: TenantContext, objective: string): void {
    metrics.campaignsLaunched.inc({
      tenant_id: ctx.tenantId,
      branch_id: ctx.branchId || 'corporate',
      objective,
    })
  }

  recordCampaignSent(ctx: TenantContext, campaignId: string, channel: string): void {
    metrics.campaignsSent.inc({
      tenant_id: ctx.tenantId,
      campaign_id: campaignId,
      channel,
    })
  }

  recordCampaignDelivered(ctx: TenantContext, campaignId: string, channel: string): void {
    metrics.campaignsDelivered.inc({
      tenant_id: ctx.tenantId,
      campaign_id: campaignId,
      channel,
    })
  }

  recordCampaignOpened(ctx: TenantContext, campaignId: string, channel: string): void {
    metrics.campaignsOpened.inc({
      tenant_id: ctx.tenantId,
      campaign_id: campaignId,
      channel,
    })
  }

  recordCampaignClicked(ctx: TenantContext, campaignId: string, channel: string): void {
    metrics.campaignsClicked.inc({
      tenant_id: ctx.tenantId,
      campaign_id: campaignId,
      channel,
    })
  }

  recordCampaignBounced(ctx: TenantContext, campaignId: string, channel: string, bounceType: 'soft' | 'hard'): void {
    metrics.campaignsBounced.inc({
      tenant_id: ctx.tenantId,
      campaign_id: campaignId,
      channel,
      bounce_type: bounceType,
    })
  }

  updateActiveCampaigns(ctx: TenantContext, count: number): void {
    metrics.activeCampaigns.set(
      {
        tenant_id: ctx.tenantId,
      },
      count
    )
  }

  recordCampaignDeliveryTime(ctx: TenantContext, channel: string, durationSeconds: number): void {
    metrics.campaignDeliveryTime.observe(
      {
        tenant_id: ctx.tenantId,
        channel,
      },
      durationSeconds
    )
  }

  // ============================================
  // INQUIRIES
  // ============================================

  recordInquiryReceived(ctx: TenantContext, campaignId: string, source: string, inquiryType: string): void {
    metrics.inquiriesReceived.inc({
      tenant_id: ctx.tenantId,
      campaign_id: campaignId,
      source,
      inquiry_type: inquiryType,
    })
  }

  recordInquiryConverted(ctx: TenantContext, campaignId: string, conversionType: 'deal' | 'test_drive'): void {
    metrics.inquiriesConverted.inc({
      tenant_id: ctx.tenantId,
      campaign_id: campaignId,
      conversion_type: conversionType,
    })
  }

  updatePendingInquiries(ctx: TenantContext, count: number): void {
    metrics.pendingInquiries.set(
      {
        tenant_id: ctx.tenantId,
      },
      count
    )
  }

  recordInquiryResponseTime(
    ctx: TenantContext,
    source: string,
    responseType: 'auto' | 'manual',
    durationSeconds: number
  ): void {
    metrics.inquiryResponseTime.observe(
      {
        tenant_id: ctx.tenantId,
        source,
        response_type: responseType,
      },
      durationSeconds
    )
  }

  recordInquiryClassificationDuration(ctx: TenantContext, durationSeconds: number): void {
    metrics.inquiryClassificationDuration.observe(
      {
        tenant_id: ctx.tenantId,
      },
      durationSeconds
    )
  }

  updateInquiryAutoResponseRate(ctx: TenantContext, rate: number): void {
    metrics.inquiryAutoResponseRate.set(
      {
        tenant_id: ctx.tenantId,
      },
      rate
    )
  }

  updateInquiryConversionRate(ctx: TenantContext, source: string, rate: number): void {
    metrics.inquiryConversionRate.set(
      {
        tenant_id: ctx.tenantId,
        source,
      },
      rate
    )
  }

  // ============================================
  // CREATIVES
  // ============================================

  recordCreativeGenerated(ctx: TenantContext, creativeType: string, channel: string, provider: string): void {
    metrics.creativesGenerated.inc({
      tenant_id: ctx.tenantId,
      creative_type: creativeType,
      channel,
      provider,
    })
  }

  recordCreativeGenerationDuration(
    ctx: TenantContext,
    creativeType: string,
    provider: string,
    durationSeconds: number
  ): void {
    metrics.creativeGenerationDuration.observe(
      {
        tenant_id: ctx.tenantId,
        creative_type: creativeType,
        provider,
      },
      durationSeconds
    )
  }

  recordCreativeComplianceScore(ctx: TenantContext, creativeType: string, score: number): void {
    metrics.creativeComplianceScore.observe(
      {
        tenant_id: ctx.tenantId,
        creative_type: creativeType,
      },
      score
    )
  }

  updateCreativeApprovalRate(ctx: TenantContext, creativeType: string, rate: number): void {
    metrics.creativeApprovalRate.set(
      {
        tenant_id: ctx.tenantId,
        creative_type: creativeType,
      },
      rate
    )
  }

  // ============================================
  // AI OPERATIONS
  // ============================================

  recordAIRequest(ctx: TenantContext, provider: string, model: string, operation: string): void {
    metrics.aiRequestsTotal.inc({
      tenant_id: ctx.tenantId,
      provider,
      model,
      operation,
    })
  }

  recordAILatency(
    ctx: TenantContext,
    provider: string,
    model: string,
    operation: string,
    durationSeconds: number
  ): void {
    metrics.aiRequestLatency.observe(
      {
        tenant_id: ctx.tenantId,
        provider,
        model,
        operation,
      },
      durationSeconds
    )
  }

  recordAITokensUsed(ctx: TenantContext, provider: string, model: string, operation: string, tokens: number): void {
    metrics.aiTokensUsed.inc(
      {
        tenant_id: ctx.tenantId,
        provider,
        model,
        operation,
      },
      tokens
    )
  }

  recordAICost(ctx: TenantContext, provider: string, operation: string, costInCents: number): void {
    metrics.aiCostTotal.inc(
      {
        tenant_id: ctx.tenantId,
        provider,
        operation,
      },
      costInCents
    )
  }

  updateAIBudgetRemaining(ctx: TenantContext, remainingCents: number): void {
    metrics.aiBudgetRemaining.set(
      {
        tenant_id: ctx.tenantId,
      },
      remainingCents
    )
  }

  recordAIError(ctx: TenantContext, provider: string, errorType: string): void {
    metrics.aiErrorsTotal.inc({
      tenant_id: ctx.tenantId,
      provider,
      error_type: errorType,
    })
  }

  // ============================================
  // QUEUE OPERATIONS
  // ============================================

  updateQueueDepth(queueName: string, depth: number): void {
    metrics.queueDepth.set(
      {
        queue_name: queueName,
      },
      depth
    )
  }

  recordQueueProcessingTime(queueName: string, jobType: string, durationSeconds: number): void {
    metrics.queueProcessingTime.observe(
      {
        queue_name: queueName,
        job_type: jobType,
      },
      durationSeconds
    )
  }

  recordQueueJobCompleted(queueName: string, jobType: string): void {
    metrics.queueJobsCompleted.inc({
      queue_name: queueName,
      job_type: jobType,
    })
  }

  recordQueueJobFailed(queueName: string, jobType: string, errorType: string): void {
    metrics.queueJobsFailed.inc({
      queue_name: queueName,
      job_type: jobType,
      error_type: errorType,
    })
  }

  // ============================================
  // EXTERNAL API OPERATIONS
  // ============================================

  recordExternalApiLatency(service: string, operation: string, durationSeconds: number): void {
    metrics.externalApiLatency.observe(
      {
        service,
        operation,
      },
      durationSeconds
    )
  }

  recordExternalApiError(service: string, operation: string, errorType: string): void {
    metrics.externalApiErrors.inc({
      service,
      operation,
      error_type: errorType,
    })
  }

  // ============================================
  // TIMING HELPERS
  // ============================================

  /**
   * Start a timer for duration measurement
   * Returns a function to stop the timer and record the metric
   */
  startTimer(): () => number {
    const start = process.hrtime.bigint()
    return () => {
      const end = process.hrtime.bigint()
      return Number(end - start) / 1e9 // Convert to seconds
    }
  }

  /**
   * Execute a function and record its duration
   */
  async withTiming<T>(recordDuration: (durationSeconds: number) => void, fn: () => Promise<T>): Promise<T> {
    const endTimer = this.startTimer()
    try {
      const result = await fn()
      recordDuration(endTimer())
      return result
    } catch (error) {
      recordDuration(endTimer())
      throw error
    }
  }
}

/**
 * Singleton instance
 * Use this throughout Marketing Hub
 */
export const metricsService = new MetricsService()
