/**
 * Variant Assigner
 * Assigns A/B test variants to campaign recipients
 */

import type { TenantContext } from '../../services/base.service.js';
import { BaseService } from '../../services/base.service.js'
import { createHash } from 'crypto'

export interface VariantAssignment {
  contactId: string
  variantId: string
}

/**
 * Variant Assigner Service
 * Handles A/B test variant assignment
 */
export class VariantAssigner extends BaseService {
  constructor() {
    super('VariantAssigner')
  }

  /**
   * Assign variants to recipients
   * Uses consistent hashing to ensure same contact always gets same variant
   */
  async assignVariants(
    ctx: TenantContext,
    campaignId: string,
    contactIds: string[],
    variantIds: string[],
    splitPercentages?: number[]
  ): Promise<VariantAssignment[]> {
    this.logStart('assignVariants', ctx, {
      campaignId,
      contactCount: contactIds.length,
      variantCount: variantIds.length,
    })

    // Validate inputs
    if (variantIds.length < 2) {
      throw new Error('At least 2 variants required for A/B test')
    }

    // Default to equal split if not provided
    const splits = splitPercentages || this.calculateEqualSplits(variantIds.length)

    // Validate splits sum to 100
    const sum = splits.reduce((a, b) => a + b, 0)
    if (Math.abs(sum - 100) > 0.01) {
      throw new Error('Split percentages must sum to 100')
    }

    // Build cumulative thresholds
    const thresholds: number[] = []
    let cumulative = 0
    for (const split of splits) {
      cumulative += split
      thresholds.push(cumulative)
    }

    // Assign each contact to a variant
    const assignments: VariantAssignment[] = []

    for (const contactId of contactIds) {
      // Hash contact ID + campaign ID for consistent assignment
      const hash = this.hashContact(campaignId, contactId)
      const percentage = (hash % 10000) / 100 // 0-100

      // Find which variant based on thresholds
      let variantIndex = 0
      for (let i = 0; i < thresholds.length; i++) {
        if (percentage < thresholds[i]) {
          variantIndex = i
          break
        }
      }

      assignments.push({
        contactId,
        variantId: variantIds[variantIndex],
      })
    }

    this.logSuccess('assignVariants', ctx, {
      assignmentCount: assignments.length,
    })

    return assignments
  }

  /**
   * Get variant for a specific contact (for consistency checks)
   */
  getVariantForContact(
    campaignId: string,
    contactId: string,
    variantIds: string[],
    splitPercentages?: number[]
  ): string {
    const splits = splitPercentages || this.calculateEqualSplits(variantIds.length)

    // Build thresholds
    const thresholds: number[] = []
    let cumulative = 0
    for (const split of splits) {
      cumulative += split
      thresholds.push(cumulative)
    }

    // Hash and assign
    const hash = this.hashContact(campaignId, contactId)
    const percentage = (hash % 10000) / 100

    let variantIndex = 0
    for (let i = 0; i < thresholds.length; i++) {
      if (percentage < thresholds[i]) {
        variantIndex = i
        break
      }
    }

    return variantIds[variantIndex]
  }

  /**
   * Update recipient records with variant assignments
   */
  async applyAssignments(ctx: TenantContext, campaignId: string, assignments: VariantAssignment[]): Promise<void> {
    this.logStart('applyAssignments', ctx, { count: assignments.length })

    // Batch update in chunks
    const chunkSize = 100
    for (let i = 0; i < assignments.length; i += chunkSize) {
      const chunk = assignments.slice(i, i + chunkSize)

      // Update each recipient with their variant
      await Promise.all(
        chunk.map((assignment) =>
          this.prisma.marketingHubCampaignRecipient.updateMany({
            where: {
              campaignId,
              contactId: assignment.contactId,
            },
            data: {
              variantId: assignment.variantId,
            },
          })
        )
      )
    }

    this.logSuccess('applyAssignments', ctx, { count: assignments.length })
  }

  /**
   * Get variant distribution stats
   */
  async getVariantDistribution(
    ctx: TenantContext,
    campaignId: string
  ): Promise<
    Array<{
      variantId: string
      count: number
      percentage: number
    }>
  > {
    const stats = await this.prisma.marketingHubCampaignRecipient.groupBy({
      by: ['variantId'],
      where: {
        campaignId,
        variantId: { not: null },
      },
      _count: true,
    })

    const total = stats.reduce((sum, stat) => sum + stat._count, 0)

    return stats.map((stat) => ({
      variantId: stat.variantId!,
      count: stat._count,
      percentage: total > 0 ? (stat._count / total) * 100 : 0,
    }))
  }

  /**
   * Validate variant split is balanced
   */
  async validateSplit(
    ctx: TenantContext,
    campaignId: string,
    expectedSplits: number[]
  ): Promise<{
    isBalanced: boolean
    actualSplits: number[]
    deviation: number
  }> {
    const distribution = await this.getVariantDistribution(ctx, campaignId)

    const actualSplits = distribution.map((d) => d.percentage)

    // Calculate max deviation from expected
    let maxDeviation = 0
    for (let i = 0; i < Math.min(expectedSplits.length, actualSplits.length); i++) {
      const deviation = Math.abs(expectedSplits[i] - actualSplits[i])
      maxDeviation = Math.max(maxDeviation, deviation)
    }

    // Consider balanced if deviation is less than 5%
    const isBalanced = maxDeviation < 5

    return {
      isBalanced,
      actualSplits,
      deviation: maxDeviation,
    }
  }

  /**
   * Calculate equal splits
   */
  private calculateEqualSplits(variantCount: number): number[] {
    const splitSize = 100 / variantCount
    return Array(variantCount).fill(splitSize)
  }

  /**
   * Hash contact ID for consistent assignment
   * Uses MD5 for speed (cryptographic security not needed here)
   */
  private hashContact(campaignId: string, contactId: string): number {
    const hash = createHash('md5').update(`${campaignId}:${contactId}`).digest('hex')

    // Convert first 8 hex chars to integer
    return parseInt(hash.substring(0, 8), 16)
  }
}

// Export singleton instance
export const variantAssigner = new VariantAssigner()
