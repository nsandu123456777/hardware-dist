/**
 * Winner Selector
 * Auto-selects winning variant based on statistical significance
 */

import type { TenantContext } from '../../services/base.service.js';
import { BaseService } from '../../services/base.service.js'
import type { VariantMetrics } from './statistics.js';
import { statistics } from './statistics.js'
import { auditService } from '../../services/audit.service.js'

export interface WinnerSelectionResult {
  winnerSelected: boolean
  winningVariantId?: string
  confidence?: number
  liftPercentage?: number
  reason?: string
}

/**
 * Winner Selector Service
 * Handles automatic winner selection for A/B tests
 */
export class WinnerSelector extends BaseService {
  constructor() {
    super('WinnerSelector')
  }

  /**
   * Auto-select winner based on statistical significance
   */
  async autoSelectWinner(
    ctx: TenantContext,
    campaignId: string,
    options: {
      metric: 'open_rate' | 'click_rate' | 'conversion_rate'
      confidenceThreshold?: number
      minSampleSize?: number
    }
  ): Promise<WinnerSelectionResult> {
    this.logStart('autoSelectWinner', ctx, { campaignId, metric: options.metric })

    const confidenceThreshold = options.confidenceThreshold || 0.95
    const minSampleSize = options.minSampleSize || 100

    // Get campaign with A/B test config
    const campaign = await this.prisma.marketingHubCampaign.findFirst({
      where: {
        id: campaignId,
        tenantId: ctx.tenantId,
      },
    })

    if (!campaign) {
      return {
        winnerSelected: false,
        reason: 'Campaign not found',
      }
    }

    // Get variant metrics
    const variants = await this.getVariantMetrics(ctx, campaignId)

    if (variants.length < 2) {
      return {
        winnerSelected: false,
        reason: 'Need at least 2 variants',
      }
    }

    // Check minimum sample size
    for (const variant of variants) {
      if (!statistics.isSampleSizeSufficient(variant, options.metric, minSampleSize)) {
        return {
          winnerSelected: false,
          reason: `Insufficient sample size (minimum: ${minSampleSize})`,
        }
      }
    }

    // Compare all variants pairwise
    let bestVariant = variants[0]
    let bestResult = null

    for (let i = 1; i < variants.length; i++) {
      const result = statistics.calculateSignificance(bestVariant, variants[i], options.metric, confidenceThreshold)

      if (result.isSignificant) {
        if (result.winningVariantId === variants[i].variantId) {
          bestVariant = variants[i]
          bestResult = result
        }
      }
    }

    // If we found a clear winner with significance
    if (bestResult && bestResult.isSignificant) {
      // Update campaign with winner
      await this.prisma.marketingHubCampaign.update({
        where: { id: campaignId },
        data: {
          settings: {
            ...(campaign.settings as any),
            abTest: {
              ...((campaign.settings as any)?.abTest || {}),
              winningVariantId: bestVariant.variantId,
              winnerSelectedAt: new Date(),
              winnerSelectionMethod: 'auto',
              winnerConfidence: bestResult.confidence,
            },
          },
          updatedAt: new Date(),
        },
      })

      // Audit log
      await auditService.log(ctx, {
        entityType: 'campaign',
        entityId: campaignId,
        action: 'ab_winner_selected',
        metadata: {
          winningVariantId: bestVariant.variantId,
          confidence: bestResult.confidence,
          liftPercentage: bestResult.liftPercentage,
          metric: options.metric,
          method: 'auto',
        },
      })

      this.logSuccess('autoSelectWinner', ctx, {
        winner: bestVariant.variantId,
        confidence: bestResult.confidence,
      })

      return {
        winnerSelected: true,
        winningVariantId: bestVariant.variantId,
        confidence: bestResult.confidence,
        liftPercentage: bestResult.liftPercentage,
      }
    }

    return {
      winnerSelected: false,
      reason: 'No statistically significant winner found',
    }
  }

  /**
   * Manually select winner (override auto-selection)
   */
  async manualSelectWinner(ctx: TenantContext, campaignId: string, winningVariantId: string): Promise<void> {
    this.logStart('manualSelectWinner', ctx, { campaignId, winningVariantId })

    const campaign = await this.prisma.marketingHubCampaign.findFirst({
      where: {
        id: campaignId,
        tenantId: ctx.tenantId,
      },
    })

    if (!campaign) {
      throw new Error('Campaign not found')
    }

    // Verify variant exists
    const variantExists = await this.prisma.marketingHubCampaignRecipient.findFirst({
      where: {
        campaignId,
        variantId: winningVariantId,
      },
    })

    if (!variantExists) {
      throw new Error('Variant not found in campaign')
    }

    // Update campaign
    await this.prisma.marketingHubCampaign.update({
      where: { id: campaignId },
      data: {
        settings: {
          ...(campaign.settings as any),
          abTest: {
            ...((campaign.settings as any)?.abTest || {}),
            winningVariantId,
            winnerSelectedAt: new Date(),
            winnerSelectionMethod: 'manual',
          },
        },
        updatedAt: new Date(),
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: campaignId,
      action: 'ab_winner_selected',
      metadata: {
        winningVariantId,
        method: 'manual',
      },
    })

    this.logSuccess('manualSelectWinner', ctx, { winner: winningVariantId })
  }

  /**
   * Get variant metrics for A/B test analysis
   */
  async getVariantMetrics(ctx: TenantContext, campaignId: string): Promise<VariantMetrics[]> {
    const stats = await this.prisma.marketingHubCampaignRecipient.groupBy({
      by: ['variantId'],
      where: {
        campaignId,
        variantId: { not: null },
      },
      _count: {
        id: true,
        sentAt: true,
        deliveredAt: true,
        openedAt: true,
        clickedAt: true,
        convertedAt: true,
      },
    })

    return stats.map((stat) => ({
      variantId: stat.variantId!,
      recipients: stat._count.id,
      sent: stat._count.sentAt,
      delivered: stat._count.deliveredAt,
      opens: stat._count.openedAt,
      clicks: stat._count.clickedAt,
      conversions: stat._count.convertedAt,
    }))
  }

  /**
   * Get current A/B test status
   */
  async getTestStatus(
    ctx: TenantContext,
    campaignId: string
  ): Promise<{
    hasWinner: boolean
    winningVariantId?: string
    winnerSelectedAt?: Date
    selectionMethod?: string
    variants: Array<{
      variantId: string
      recipients: number
      openRate: number
      clickRate: number
      conversionRate: number
    }>
  }> {
    const campaign = await this.prisma.marketingHubCampaign.findFirst({
      where: {
        id: campaignId,
        tenantId: ctx.tenantId,
      },
    })

    if (!campaign) {
      throw new Error('Campaign not found')
    }

    const abTest = (campaign.settings as any)?.abTest || {}
    const variants = await this.getVariantMetrics(ctx, campaignId)

    return {
      hasWinner: !!abTest.winningVariantId,
      winningVariantId: abTest.winningVariantId,
      winnerSelectedAt: abTest.winnerSelectedAt,
      selectionMethod: abTest.winnerSelectionMethod,
      variants: variants.map((v) => ({
        variantId: v.variantId,
        recipients: v.recipients,
        openRate: v.delivered > 0 ? (v.opens / v.delivered) * 100 : 0,
        clickRate: v.delivered > 0 ? (v.clicks / v.delivered) * 100 : 0,
        conversionRate: v.delivered > 0 ? (v.conversions / v.delivered) * 100 : 0,
      })),
    }
  }

  /**
   * Check if test is ready for winner selection
   */
  async isReadyForSelection(
    ctx: TenantContext,
    campaignId: string,
    options: {
      metric: 'open_rate' | 'click_rate' | 'conversion_rate'
      minSampleSize?: number
    }
  ): Promise<{
    ready: boolean
    reasons: string[]
    progress: number
  }> {
    const minSampleSize = options.minSampleSize || 100
    const variants = await this.getVariantMetrics(ctx, campaignId)

    const reasons: string[] = []

    if (variants.length < 2) {
      reasons.push('Need at least 2 variants')
    }

    let minProgress = 100
    for (const variant of variants) {
      const progress = (variant.delivered / minSampleSize) * 100
      minProgress = Math.min(minProgress, progress)

      if (!statistics.isSampleSizeSufficient(variant, options.metric, minSampleSize)) {
        reasons.push(`Variant ${variant.variantId}: ${variant.delivered}/${minSampleSize} samples`)
      }
    }

    return {
      ready: reasons.length === 0,
      reasons,
      progress: Math.min(100, minProgress),
    }
  }
}

// Export singleton instance
export const winnerSelector = new WinnerSelector()
