export type AlertTriggerType =
  | 'expiry_30d'
  | 'expiry_60d'
  | 'quote_overdue'
  | 'invoice_overdue'
  | 'conflict_detected'
  | 'contractor_off_roster'
  | 'high_value_quote_received'

export type NotificationSeverity = 'low' | 'medium' | 'high'

export interface AlertRule {
  id: string
  tenantId: string
  name: string
  triggerType: AlertTriggerType
  triggerThresholdDays: number | null
  triggerThresholdValue: number | null
  channels: string[]
  recipientUserIds: string[]
  enabled: boolean
  lastFiredAt: string | null
  createdAt: string
  updatedAt: string
}

export interface AlertNotification {
  id: string
  alertRuleId: string | null
  title: string
  body: string
  severity: NotificationSeverity
  linkUrl: string | null
  readAt: string | null
  createdAt: string
}

export interface CreateAlertRuleInput {
  name: string
  triggerType: AlertTriggerType
  triggerThresholdDays?: number | null
  triggerThresholdValue?: number | null
  channels?: string[]
  recipientUserIds?: string[]
  enabled?: boolean
}

export const TRIGGER_LABELS: Record<AlertTriggerType, string> = {
  expiry_30d: 'Expiry within 30 days',
  expiry_60d: 'Expiry within 60 days',
  quote_overdue: 'Quote overdue (no response)',
  invoice_overdue: 'Invoice unpaid',
  conflict_detected: 'Scheduling conflict',
  contractor_off_roster: 'Contractor off-roster',
  high_value_quote_received: 'High-value quote received',
}
