import { z } from 'zod'

export const emailTemplateBrandingSchema = z.object({
  primaryColor: z.string().optional(),
  accentColor: z.string().optional(),
  logoUrl: z.string().url().optional(),
  headerText: z.string().optional(),
  footerText: z.string().optional(),
})

export const templateBuilderStateSchema = z.object({
  sections: z.array(
    z.object({
      id: z.string(),
      type: z.enum(['header', 'text', 'image', 'button', 'divider', 'vehicle', 'footer']),
      content: z.any().optional(),
      styles: z.record(z.string()).optional(),
    })
  ),
  globalStyles: z
    .object({
      fontFamily: z.string().optional(),
      fontSize: z.string().optional(),
      lineHeight: z.string().optional(),
    })
    .optional(),
})

export const createEmailTemplateSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  subject: z.string().min(1, 'Subject is required'),
  description: z.string().optional(),
  html: z.string().min(1, 'HTML content is required'),
  text: z.string().optional(),
  json: templateBuilderStateSchema.optional(),
  branding: emailTemplateBrandingSchema.optional(),
  type: z.string().optional(),
  branchId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  isActive: z.boolean().optional(),
  isDefault: z.boolean().optional(),
})

export const updateEmailTemplateSchema = createEmailTemplateSchema.partial()

// Reusable validation patterns
const safeStringSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[\w\s\-'.]+$/i, 'Invalid characters') // Alphanumeric, spaces, hyphens, apostrophes, dots

const tagSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[\w\-]+$/i, 'Tags can only contain letters, numbers, underscores, and hyphens')

const lifecycleStageSchema = z.enum(['lead', 'mql', 'sql', 'opportunity', 'customer', 'evangelist', 'churned'])

export const campaignSegmentationSchema = z.object({
  // Vehicle filters - max 20 items per array to prevent abuse
  vehicleMake: z.array(safeStringSchema).max(20).optional(),
  vehicleModel: z.array(safeStringSchema).max(20).optional(),
  vehicleYearMin: z.number().int().min(1900).max(2100).optional(),
  vehicleYearMax: z.number().int().min(1900).max(2100).optional(),
  mileageMin: z.number().int().min(0).max(10000000).optional(),
  mileageMax: z.number().int().min(0).max(10000000).optional(),

  // Contact filters - enforce valid enum values and limit array sizes
  lifecycleStage: z.array(lifecycleStageSchema).max(10).optional(),
  tags: z.array(tagSchema).max(50).optional(),

  // Branch filter - limit to reasonable number
  branchIds: z.array(z.string().uuid()).max(100).optional(),

  // Service filter (placeholder for future implementation)
  lastServiceDaysAgo: z.number().int().min(0).max(3650).optional(), // Max 10 years

  // Purchase filters
  totalPurchases: z.number().int().min(0).max(1000).optional(),
  purchaseDateAfter: z.string().datetime().optional(),
  purchaseDateBefore: z.string().datetime().optional(),
})

export const campaignMetadataSchema = z.object({
  vehicleIds: z.array(z.string().uuid()).optional(),
  dealIds: z.array(z.string().uuid()).optional(),
  customData: z.record(z.any()).optional(),
})

// Channel types for multi-channel campaigns
export const campaignChannelSchema = z.enum(['email', 'facebook', 'instagram'])

// Social content for a single platform
export const socialContentDataSchema = z.object({
  caption: z.string().min(1, 'Caption is required').max(2200),
  imageUrl: z.string().url().optional(),
  linkUrl: z.string().url().optional(),
  accountId: z.string().uuid('Invalid social account ID'),
})

// Social content for all platforms
export const socialContentSchema = z.object({
  facebook: socialContentDataSchema.optional(),
  instagram: socialContentDataSchema.optional(),
})

export const createCampaignSchema = z
  .object({
    name: z.string().min(1, 'Name is required'),
    description: z.string().optional(),
    templateId: z.string().uuid('Invalid template ID').optional(), // Optional for social-only campaigns
    type: z.enum([
      'service_reminder',
      'inventory_alert',
      'promotional',
      'lease_maturity',
      'deal_followup',
      'recall_notification',
      'seasonal',
    ]),
    channels: z.array(campaignChannelSchema).min(1, 'At least one channel is required').default(['email']),
    metadata: campaignMetadataSchema.optional(),
    segmentation: campaignSegmentationSchema.optional(),
    branchId: z.string().uuid().optional(),
    departmentId: z.string().uuid().optional(),
    scheduledFor: z.string().datetime().optional(),
    socialContent: socialContentSchema.optional(),
  })
  .refine(
    (data) => {
      // If email channel is selected, templateId is required
      if (data.channels.includes('email') && !data.templateId) {
        return false
      }
      return true
    },
    { message: 'Email template is required when email channel is selected', path: ['templateId'] }
  )
  .refine(
    (data) => {
      // If facebook channel is selected, facebook content is required
      if (data.channels.includes('facebook') && !data.socialContent?.facebook) {
        return false
      }
      return true
    },
    { message: 'Facebook content is required when Facebook channel is selected', path: ['socialContent'] }
  )
  .refine(
    (data) => {
      // If instagram channel is selected, instagram content is required
      if (data.channels.includes('instagram') && !data.socialContent?.instagram) {
        return false
      }
      return true
    },
    { message: 'Instagram content is required when Instagram channel is selected', path: ['socialContent'] }
  )

export const updateCampaignSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  templateId: z.string().uuid().optional(),
  segmentation: campaignSegmentationSchema.optional(),
  scheduledFor: z.string().datetime().optional(),
  status: z.enum(['draft', 'scheduled', 'sending', 'completed', 'paused', 'failed']).optional(),
})

export const createSuppressionSchema = z.object({
  email: z.string().email('Invalid email address'),
  reason: z.enum(['BOUNCE', 'COMPLAINT', 'MANUAL', 'UNSUBSCRIBE']),
  source: z.enum(['ses_webhook', 'manual', 'import', 'unsubscribe_link']),
  bounceType: z.string().optional(),
  bounceSubtype: z.string().optional(),
  metadata: z.record(z.any()).optional(),
})

export const executeCampaignSchema = z.object({
  campaignId: z.string().uuid('Invalid campaign ID'),
})

export const testEmailSchema = z.object({
  templateId: z.string().uuid('Invalid template ID'),
  toEmail: z.string().email('Invalid email address'),
  personalizationData: z.record(z.any()).optional(),
})

export type CreateEmailTemplateInput = z.infer<typeof createEmailTemplateSchema>
export type UpdateEmailTemplateInput = z.infer<typeof updateEmailTemplateSchema>
export type CreateCampaignInput = z.infer<typeof createCampaignSchema>
export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>
export const previewRecipientsSchema = z.object({
  segmentation: campaignSegmentationSchema.optional(),
  branchId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
})

export type CreateSuppressionInput = z.infer<typeof createSuppressionSchema>
export type ExecuteCampaignInput = z.infer<typeof executeCampaignSchema>
export type TestEmailInput = z.infer<typeof testEmailSchema>
export type PreviewRecipientsInput = z.infer<typeof previewRecipientsSchema>
