/**
 * A/B Testing Types
 * Types for email campaign A/B testing
 */

export type ABTestStatus = 'draft' | 'running' | 'completed' | 'cancelled'
export type ABTestType = 'subject_line' | 'content' | 'send_time' | 'sender_name'
export type WinnerCriteria = 'open_rate' | 'click_rate' | 'conversion_rate'

export interface ABTestVariant {
  id: string
  testId: string
  name: string // e.g., "Variant A", "Variant B"
  percentage: number // Traffic allocation percentage
  subjectLine?: string
  previewText?: string
  senderName?: string
  content?: string
  sentCount: number
  deliveredCount: number
  openedCount: number
  clickedCount: number
  convertedCount: number
  openRate: number
  clickRate: number
  conversionRate: number
  createdAt: string
  updatedAt: string
}

export interface ABTest {
  id: string
  tenantId: string
  campaignId: string
  name: string
  description?: string | null
  testType: ABTestType
  status: ABTestStatus
  winnerCriteria: WinnerCriteria
  confidenceLevel: number // e.g., 95 for 95% confidence
  minimumSampleSize: number
  testDurationHours?: number | null
  winningVariantId?: string | null
  variants: ABTestVariant[]
  startedAt?: string | null
  completedAt?: string | null
  createdAt: string
  updatedAt: string
  createdBy: string
  sendWinnerToRemaining?: boolean // Auto-send winner to remaining recipients when selected
  campaign?: {
    id: string
    name: string
    totalRecipients: number
  }
}

export interface ABTestResultsVariant {
  id: string
  name: string
  isControl?: boolean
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
  improvementOverControl?: number // Percentage improvement vs control
}

export interface ABTestResults {
  testId: string
  status: ABTestStatus
  totalSent: number
  totalDelivered: number
  variants: ABTestResultsVariant[]
  winner?: {
    variantId: string
    variantName: string
    criteria: WinnerCriteria
    value: number
    confidence: number
  } | null
  recommendations: string[]
}

export interface CreateABTestInput {
  campaignId: string
  name: string
  description?: string
  testType: ABTestType
  winnerCriteria?: WinnerCriteria
  confidenceLevel?: number
  minimumSampleSize?: number
  testDurationHours?: number
  variants: Array<{
    name: string
    percentage: number
    subjectLine?: string
    previewText?: string
    senderName?: string
    content?: string
  }>
}

export interface UpdateABTestInput {
  name?: string
  description?: string
  winnerCriteria?: WinnerCriteria
  confidenceLevel?: number
  minimumSampleSize?: number
  testDurationHours?: number
}
