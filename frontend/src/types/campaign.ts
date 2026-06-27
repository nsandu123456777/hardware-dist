import type { EmailTemplate } from './email-template'

export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'completed' | 'paused' | 'failed'

export type CampaignType =
  | 'service_reminder'
  | 'inventory_alert'
  | 'promotional'
  | 'lease_maturity'
  | 'deal_followup'
  | 'recall_notification'
  | 'seasonal'

export type CampaignChannel = 'email' | 'facebook' | 'instagram'

export type SendStatus = 'pending' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'bounced' | 'complained' | 'failed'

export interface Campaign {
  id: string
  tenantId: string
  templateId: string | null
  name: string
  description: string | null
  type: CampaignType
  status: CampaignStatus
  channels: CampaignChannel[]
  metadata: Record<string, unknown>
  segmentation: Record<string, unknown>
  branchId: string | null
  departmentId: string | null
  scheduledFor: string | null
  totalRecipients: number
  sentCount: number
  deliveredCount: number
  openedCount: number
  clickedCount: number
  bouncedCount: number
  complainedCount: number
  failedCount: number
  createdBy: string
  createdAt: string
  updatedAt: string
  completedAt: string | null
  template?: EmailTemplate
}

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

export interface CampaignSend {
  id: string
  campaignId: string
  contactId: string
  email: string
  status: SendStatus
  messageId: string | null
  errorMessage: string | null
  sentAt: string | null
  deliveredAt: string | null
  openedAt: string | null
  clickedAt: string | null
  bouncedAt: string | null
  complainedAt: string | null
}
