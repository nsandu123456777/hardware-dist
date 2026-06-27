import { z } from 'zod'

export const ALERT_TRIGGER_TYPES = [
  'expiry_30d',
  'expiry_60d',
  'quote_overdue',
  'invoice_overdue',
  'conflict_detected',
  'contractor_off_roster',
  'high_value_quote_received',
] as const

export const createAlertRuleSchema = z.object({
  name: z.string().min(1).max(200),
  triggerType: z.enum(ALERT_TRIGGER_TYPES),
  triggerThresholdDays: z.number().int().min(0).max(3650).optional().nullable(),
  triggerThresholdValue: z.number().min(0).optional().nullable(),
  channels: z.array(z.enum(['email', 'in_app'])).optional(),
  recipientUserIds: z.array(z.string().uuid()).optional(),
  enabled: z.boolean().optional(),
})

export const updateAlertRuleSchema = createAlertRuleSchema.partial()

export type CreateAlertRuleInput = z.infer<typeof createAlertRuleSchema>
export type UpdateAlertRuleInput = z.infer<typeof updateAlertRuleSchema>
