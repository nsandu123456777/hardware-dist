/**
 * Statistics Calculator
 * Statistical significance calculations for A/B tests
 */

import { BaseService } from '../../services/base.service.js'

export interface VariantMetrics {
  variantId: string
  recipients: number
  sent: number
  delivered: number
  opens: number
  clicks: number
  conversions: number
}

export interface StatisticalResult {
  isSignificant: boolean
  confidence: number
  pValue: number
  winningVariantId?: string
  liftPercentage?: number
}

/**
 * Statistics Service
 * Calculates statistical significance for A/B tests
 */
export class Statistics extends BaseService {
  constructor() {
    super('Statistics')
  }

  /**
   * Calculate statistical significance between two variants
   * Uses Z-test for proportions
   */
  calculateSignificance(
    variantA: VariantMetrics,
    variantB: VariantMetrics,
    metric: 'open_rate' | 'click_rate' | 'conversion_rate',
    confidenceThreshold: number = 0.95
  ): StatisticalResult {
    // Calculate rates
    const rateA = this.calculateRate(variantA, metric)
    const rateB = this.calculateRate(variantB, metric)

    // Get sample sizes
    const nA = this.getSampleSize(variantA, metric)
    const nB = this.getSampleSize(variantB, metric)

    // Need minimum sample size for valid test
    if (nA < 30 || nB < 30) {
      return {
        isSignificant: false,
        confidence: 0,
        pValue: 1,
      }
    }

    // Calculate pooled proportion
    const successA = Math.round(rateA * nA)
    const successB = Math.round(rateB * nB)
    const pooledP = (successA + successB) / (nA + nB)

    // Calculate standard error
    const se = Math.sqrt(pooledP * (1 - pooledP) * (1 / nA + 1 / nB))

    // Calculate Z-score
    const zScore = se > 0 ? (rateA - rateB) / se : 0

    // Calculate p-value (two-tailed test)
    const pValue = this.calculatePValue(Math.abs(zScore))

    // Check significance
    const isSignificant = pValue < 1 - confidenceThreshold
    const confidence = 1 - pValue

    // Determine winner
    let winningVariantId: string | undefined
    let liftPercentage: number | undefined

    if (isSignificant) {
      if (rateA > rateB) {
        winningVariantId = variantA.variantId
        liftPercentage = ((rateA - rateB) / rateB) * 100
      } else {
        winningVariantId = variantB.variantId
        liftPercentage = ((rateB - rateA) / rateA) * 100
      }
    }

    return {
      isSignificant,
      confidence,
      pValue,
      winningVariantId,
      liftPercentage,
    }
  }

  /**
   * Calculate rate for a specific metric
   */
  private calculateRate(variant: VariantMetrics, metric: 'open_rate' | 'click_rate' | 'conversion_rate'): number {
    switch (metric) {
      case 'open_rate':
        return variant.delivered > 0 ? variant.opens / variant.delivered : 0
      case 'click_rate':
        return variant.delivered > 0 ? variant.clicks / variant.delivered : 0
      case 'conversion_rate':
        return variant.delivered > 0 ? variant.conversions / variant.delivered : 0
    }
  }

  /**
   * Get sample size for a specific metric
   */
  private getSampleSize(variant: VariantMetrics, metric: 'open_rate' | 'click_rate' | 'conversion_rate'): number {
    // Sample size is always delivered count for email metrics
    return variant.delivered
  }

  /**
   * Calculate p-value from Z-score using normal distribution approximation
   */
  private calculatePValue(zScore: number): number {
    // Using complementary error function approximation
    const t = 1 / (1 + 0.2316419 * zScore)
    const d = 0.3989423 * Math.exp((-zScore * zScore) / 2)
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))

    // Two-tailed test
    return 2 * p
  }

  /**
   * Calculate required sample size for desired power
   */
  calculateRequiredSampleSize(
    baselineRate: number,
    minimumDetectableEffect: number,
    confidenceLevel: number = 0.95,
    power: number = 0.8
  ): number {
    // Z-scores for confidence and power
    const zAlpha = this.getZScore(confidenceLevel)
    const zBeta = this.getZScore(power)

    // Calculate effect size
    const p1 = baselineRate
    const p2 = baselineRate * (1 + minimumDetectableEffect)

    // Calculate pooled variance
    const pBar = (p1 + p2) / 2
    const variance = 2 * pBar * (1 - pBar)

    // Calculate required sample size per variant
    const n = (Math.pow(zAlpha + zBeta, 2) * variance) / Math.pow(p2 - p1, 2)

    return Math.ceil(n)
  }

  /**
   * Get Z-score for confidence level
   */
  private getZScore(confidenceLevel: number): number {
    // Common Z-scores
    const zScores: Record<number, number> = {
      0.9: 1.645,
      0.95: 1.96,
      0.99: 2.576,
    }

    return zScores[confidenceLevel] || 1.96
  }

  /**
   * Calculate confidence intervals
   */
  calculateConfidenceInterval(
    rate: number,
    sampleSize: number,
    confidenceLevel: number = 0.95
  ): { lower: number; upper: number } {
    if (sampleSize === 0) {
      return { lower: 0, upper: 0 }
    }

    const zScore = this.getZScore(confidenceLevel)
    const se = Math.sqrt((rate * (1 - rate)) / sampleSize)
    const margin = zScore * se

    return {
      lower: Math.max(0, rate - margin),
      upper: Math.min(1, rate + margin),
    }
  }

  /**
   * Check if sample size is sufficient for test
   */
  isSampleSizeSufficient(
    variant: VariantMetrics,
    metric: 'open_rate' | 'click_rate' | 'conversion_rate',
    minSampleSize: number = 100
  ): boolean {
    const sampleSize = this.getSampleSize(variant, metric)
    return sampleSize >= minSampleSize
  }

  /**
   * Calculate expected completion time based on current traffic
   */
  estimateCompletionTime(
    currentSampleSize: number,
    requiredSampleSize: number,
    dailyTraffic: number
  ): { days: number; completionDate: Date } {
    const remaining = requiredSampleSize - currentSampleSize
    const days = Math.ceil(remaining / dailyTraffic)

    const completionDate = new Date()
    completionDate.setDate(completionDate.getDate() + days)

    return { days, completionDate }
  }
}

// Export singleton instance
export const statistics = new Statistics()
