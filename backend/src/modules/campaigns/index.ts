export { default as emailTemplateRoutes } from './email-template.routes.js'
export { default as campaignRoutes } from './campaign.routes.js'
export { default as suppressionRoutes } from './suppression.routes.js'
export { default as sesWebhookRoutes } from './ses-webhook.routes.js'

export { default as emailTemplateService } from './email-template.service.js'
export { default as campaignService } from './campaign.service.js'
export { default as suppressionService } from './suppression.service.js'

// Export types from campaign.types.ts (interfaces)
export type {
  CampaignStatus,
  CampaignType,
  SendStatus,
  SuppressionReason,
  SuppressionSource,
  CampaignSegmentation,
  CampaignMetadata,
  EmailTemplateBranding,
  TemplateBuilderState,
  TemplateGlobalStyles,
  TemplateSection,
  CampaignStats,
  CampaignWithTemplate,
  CampaignSendWithContact,
  PersonalizationData,
} from './campaign.types.js'

// Export Zod schemas (for validation)
export {
  emailTemplateBrandingSchema,
  templateBuilderStateSchema,
  createEmailTemplateSchema,
  updateEmailTemplateSchema,
  campaignSegmentationSchema,
  campaignMetadataSchema,
  createCampaignSchema,
  updateCampaignSchema,
  createSuppressionSchema,
  executeCampaignSchema,
  testEmailSchema,
} from './campaign.schema.js'

// Export Zod-inferred types (for schema validation results)
export type {
  CreateEmailTemplateInput,
  UpdateEmailTemplateInput,
  CreateCampaignInput,
  UpdateCampaignInput,
  CreateSuppressionInput,
  ExecuteCampaignInput,
  TestEmailInput,
} from './campaign.schema.js'
