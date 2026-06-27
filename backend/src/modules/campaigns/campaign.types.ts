import type { Campaign, CampaignSend, EmailTemplate } from '../../generated/prisma/client.js'

export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'completed' | 'paused' | 'failed'

export type CampaignType =
  | 'service_reminder'
  | 'inventory_alert'
  | 'promotional'
  | 'lease_maturity'
  | 'deal_followup'
  | 'recall_notification'
  | 'seasonal'

export type SendStatus = 'pending' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'bounced' | 'complained' | 'failed'

export type SuppressionReason = 'BOUNCE' | 'COMPLAINT' | 'MANUAL' | 'UNSUBSCRIBE'

export type SuppressionSource = 'ses_webhook' | 'manual' | 'import' | 'unsubscribe_link'

export interface CampaignSegmentation {
  // Vehicle-based
  vehicleMake?: string[]
  vehicleModel?: string[]
  vehicleYearMin?: number
  vehicleYearMax?: number
  mileageMin?: number
  mileageMax?: number

  // Contact-based
  lifecycleStage?: string[]
  tags?: string[]
  branchIds?: string[]

  // Service history
  lastServiceDaysAgo?: number
  totalPurchases?: number

  // Date-based
  purchaseDateAfter?: string
  purchaseDateBefore?: string

  // Index signature for JSON compatibility
  [key: string]: string[] | number | string | undefined
}

export interface CampaignMetadata {
  vehicleIds?: string[]
  dealIds?: string[]
  customData?: Record<string, unknown>
  // Index signature for JSON compatibility
  [key: string]: string[] | Record<string, unknown> | undefined
}

export interface EmailTemplateBranding {
  primaryColor?: string
  accentColor?: string
  logoUrl?: string
  headerText?: string
  footerText?: string
  // Index signature for JSON compatibility
  [key: string]: string | undefined
}

export interface TemplateGlobalStyles {
  fontFamily?: string
  fontSize?: string
  lineHeight?: string
  [key: string]: string | undefined
}

export interface TemplateBuilderState {
  sections: TemplateSection[]
  globalStyles?: TemplateGlobalStyles
  // Index signature for JSON compatibility
  [key: string]: TemplateSection[] | TemplateGlobalStyles | undefined
}

export interface TemplateSection {
  id: string
  type: 'header' | 'text' | 'image' | 'button' | 'divider' | 'vehicle' | 'footer'
  content?: unknown
  styles?: Record<string, string>
  // Index signature for JSON compatibility
  [key: string]: string | unknown | Record<string, string> | undefined
}

// Note: CreateEmailTemplateInput, UpdateEmailTemplateInput, CreateCampaignInput, UpdateCampaignInput,
// and CreateSuppressionInput are defined in campaign.schema.ts using Zod inference for validation

export interface CampaignStats {
  totalRecipients: number
  sentCount: number
  deliveredCount: number
  openedCount: number
  clickedCount: number
  bouncedCount: number
  complainedCount: number
  failedCount: number
  openRate: number
  clickRate: number
  bounceRate: number
  complaintRate: number
}

export interface CampaignProgress {
  /** Current campaign status */
  status: string
  /** Total number of batches queued */
  totalBatches: number
  /** Number of batches that have completed */
  completedBatches: number
  /** Percentage of batches completed (0-100) */
  batchProgress: number
  /** Number of emails sent so far */
  sentCount: number
  /** Total recipients in campaign */
  totalRecipients: number
  /** Percentage of emails sent (0-100) */
  emailProgress: number
}

export interface CampaignWithTemplate extends Campaign {
  template: EmailTemplate
}

export interface CampaignSendWithContact extends CampaignSend {
  contact: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
}

export interface PersonalizationData {
  firstName: string
  lastName: string
  email: string
  vehicleMake?: string
  vehicleModel?: string
  vehicleYear?: number
  branchName?: string
  branchAddress?: string
  branchPhone?: string
  salesRepName?: string
  [key: string]: any
}
