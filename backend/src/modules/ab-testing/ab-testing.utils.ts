/**
 * A/B Testing Utilities
 * Statistical significance calculations and analysis
 */

import type { ABTestVariant } from './ab-testing.types.js'

// =====================================================
// STATISTICAL CALCULATIONS
// =====================================================

/**
 * Calculate conversion rate
 */
export function calculateRate(numerator: number, denominator: number): number {
  if (denominator === 0) return 0
  return (numerator / denominator) * 100
}

/**
 * Calculate standard error for a proportion
 */
function calculateStandardError(rate: number, sampleSize: number): number {
  if (sampleSize === 0) return 0
  const p = rate / 100 // Convert percentage to proportion
  return Math.sqrt((p * (1 - p)) / sampleSize)
}

/**
 * Calculate z-score for two proportions
 */
function calculateZScore(rate1: number, n1: number, rate2: number, n2: number): number {
  const p1 = rate1 / 100
  const p2 = rate2 / 100

  // Pooled proportion
  const pPool = (p1 * n1 + p2 * n2) / (n1 + n2)

  // Pooled standard error
  const se = Math.sqrt(pPool * (1 - pPool) * (1 / n1 + 1 / n2))

  if (se === 0) return 0

  // Z-score
  return (p1 - p2) / se
}

/**
 * Get confidence level threshold
 */
function getConfidenceThreshold(confidenceLevel: number): number {
  if (confidenceLevel >= 0.99) return 2.576 // 99%
  if (confidenceLevel >= 0.95) return 1.96 // 95%
  if (confidenceLevel >= 0.9) return 1.645 // 90%
  return 1.645 // Default to 90%
}

/**
 * Calculate statistical significance between two variants
 */
export function calculateStatisticalSignificance(
  variant: ABTestVariant,
  control: ABTestVariant,
  metric: 'open_rate' | 'click_rate' | 'conversion_rate',
  confidenceLevel: number
): {
  isSignificant: boolean
  confidenceScore: number
  zScore: number
} {
  let variantRate: number
  let controlRate: number
  let variantSample: number
  let controlSample: number

  // Determine which metric to use
  switch (metric) {
    case 'open_rate':
      variantRate = calculateRate(variant.opened, variant.delivered)
      controlRate = calculateRate(control.opened, control.delivered)
      variantSample = variant.delivered
      controlSample = control.delivered
      break
    case 'click_rate':
      variantRate = calculateRate(variant.clicked, variant.delivered)
      controlRate = calculateRate(control.clicked, control.delivered)
      variantSample = variant.delivered
      controlSample = control.delivered
      break
    case 'conversion_rate':
      variantRate = calculateRate(variant.converted, variant.delivered)
      controlRate = calculateRate(control.converted, control.delivered)
      variantSample = variant.delivered
      controlSample = control.delivered
      break
    default:
      return { isSignificant: false, confidenceScore: 0, zScore: 0 }
  }

  // Need minimum sample size
  if (variantSample < 100 || controlSample < 100) {
    return { isSignificant: false, confidenceScore: 0, zScore: 0 }
  }

  const zScore = Math.abs(calculateZScore(variantRate, variantSample, controlRate, controlSample))
  const threshold = getConfidenceThreshold(confidenceLevel)
  const isSignificant = zScore >= threshold

  // Calculate confidence score (approximate from z-score)
  let confidenceScore = 0
  if (zScore >= 2.576) confidenceScore = 99
  else if (zScore >= 1.96) confidenceScore = 95
  else if (zScore >= 1.645) confidenceScore = 90
  else confidenceScore = Math.round((zScore / 1.645) * 90)

  return {
    isSignificant,
    confidenceScore,
    zScore,
  }
}

/**
 * Calculate improvement over control
 */
export function calculateImprovement(variantRate: number, controlRate: number): number {
  if (controlRate === 0) return 0
  return ((variantRate - controlRate) / controlRate) * 100
}

/**
 * Get metric value from variant
 */
export function getMetricValue(variant: ABTestVariant, metric: 'open_rate' | 'click_rate' | 'conversion_rate'): number {
  switch (metric) {
    case 'open_rate':
      return calculateRate(variant.opened, variant.delivered)
    case 'click_rate':
      return calculateRate(variant.clicked, variant.delivered)
    case 'conversion_rate':
      return calculateRate(variant.converted, variant.delivered)
    default:
      return 0
  }
}

// =====================================================
// RECOMMENDATIONS
// =====================================================

/**
 * Generate recommendations based on test results
 */
export function generateRecommendations(
  variants: ABTestVariant[],
  primaryMetric: string,
  confidenceLevel: number,
  minSampleSize?: number
): string[] {
  const recommendations: string[] = []
  const control = variants.find((v) => v.isControl)

  if (!control) {
    recommendations.push('No control variant identified. Ensure one variant is marked as control.')
    return recommendations
  }

  // Check sample size
  const minRequired = minSampleSize || 1000
  variants.forEach((variant) => {
    if (variant.delivered < minRequired) {
      recommendations.push(
        `${variant.name} has insufficient sample size (${variant.delivered}/${minRequired}). Continue test for more conclusive results.`
      )
    }
  })

  // Check for winners
  const metric = primaryMetric as 'open_rate' | 'click_rate' | 'conversion_rate'
  const controlRate = getMetricValue(control, metric)

  variants.forEach((variant) => {
    if (variant.isControl) return

    const variantRate = getMetricValue(variant, metric)
    const { isSignificant, confidenceScore } = calculateStatisticalSignificance(
      variant,
      control,
      metric,
      confidenceLevel
    )

    if (isSignificant) {
      const improvement = calculateImprovement(variantRate, controlRate)
      if (improvement > 0) {
        recommendations.push(
          `${variant.name} shows ${improvement.toFixed(1)}% improvement over control with ${confidenceScore}% confidence. Consider selecting as winner.`
        )
      } else if (improvement < 0) {
        recommendations.push(
          `${variant.name} performs ${Math.abs(improvement).toFixed(1)}% worse than control with ${confidenceScore}% confidence.`
        )
      }
    } else {
      recommendations.push(
        `${variant.name} shows no statistically significant difference from control. More data needed.`
      )
    }
  })

  // General recommendations
  if (recommendations.length === 0 || !recommendations.some((r) => r.includes('improvement'))) {
    recommendations.push('No clear winner yet. Continue running the test to gather more data.')
  }

  return recommendations
}
