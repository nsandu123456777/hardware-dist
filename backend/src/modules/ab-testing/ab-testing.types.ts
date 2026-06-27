/**
 * A/B Testing Types
 * TypeScript types for email campaign A/B testing
 */

export type ABTestStatus = 'draft' | 'running' | 'paused' | 'completed'
export type ABTestMetric = 'open_rate' | 'click_rate' | 'conversion_rate'
export type ABTestDurationType = 'fixed' | 'until_significance'

export interface ABTestVariant {
  id: string
  testId: string
  name: string
  isControl: boolean
  percentage: number
  subject?: string | null
  previewText?: string | null
  content?: string | null
  sent: number
  delivered: number
  opened: number
  clicked: number
  converted: number
  bounced: number
  createdAt: Date
  updatedAt: Date
}

export interface ABTest {
  id: string
  tenantId: string
  campaignId: string
  name: string
  hypothesis?: string | null
  primaryMetric: string
  secondaryMetrics: string[]
  confidenceLevel: number
  durationType: string
  durationValue?: number | null
  minSampleSize?: number | null
  autoSelectWinner: boolean
  sendWinnerToRemaining: boolean
  status: ABTestStatus
  startedAt?: Date | null
  completedAt?: Date | null
  winnerId?: string | null
  createdAt: Date
  updatedAt: Date
  createdBy: string
  variants: ABTestVariant[]
  campaign?: {
    id: string
    name: string
    totalRecipients: number
  }
}

export interface ABTestResults {
  testId: string
  status: ABTestStatus
  totalSent: number
  totalDelivered: number
  variants: Array<{
    id: string
    name: string
    isControl: boolean
    sent: number
    delivered: number
    opened: number
    clicked: number
    converted: number
    openRate: number
    clickRate: number
    conversionRate: number
    confidenceScore?: number
    isStatisticallySignificant: boolean
    improvementOverControl?: number
  }>
  winner?: {
    variantId: string
    variantName: string
    criteria: string
    value: number
    confidence: number
  } | null
  recommendations: string[]
}

export interface ABTestListQuery {
  page?: number
  limit?: number
  campaignId?: string
  status?: ABTestStatus
}
