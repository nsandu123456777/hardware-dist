/**
 * Inquiries Module
 * Barrel export for inquiry handling
 */

// Schema and types
export * from './inquiry.schema.js'

// Main service
export { inquiryService, type InquiryWithRelations } from './inquiry.service.js'

// Controller handlers
export * from './inquiry.controller.js'

// Routes
export { inquiryRoutes, inquiryWebhookRoutes } from './inquiry.routes.js'

// Classification
export {
  aiClassifier,
  rulesClassifier,
  INTENT_TAXONOMY,
  getIntentDefinition,
  type IntentDefinition,
  type AIClassifierInput,
} from './classification/index.js'

// Ingestion
export {
  webhookHandler,
  getNormalizer,
  websiteFormNormalizer,
  facebookLeadNormalizer,
  autotraderNormalizer,
  carsCozaNormalizer,
  type NormalizedInquiry,
} from './ingestion/index.js'

// Routing
export {
  inquiryRouter,
  loadBalancer,
  escalationHandler,
  findMatchingRule,
  DEFAULT_ASSIGNMENT_RULES,
  DEFAULT_ESCALATION_RULES,
  type AssignmentRule,
  type EscalationRule,
  type RoutingResult,
  type SalesRepMetrics,
} from './routing/index.js'

// Response
export {
  autoResponder,
  approvalQueue,
  DEFAULT_TEMPLATES,
  getTemplate,
  getTemplatesForIntent,
  renderTemplate,
  type ResponseTemplate,
  type AutoResponseResult,
  type PendingResponse,
} from './response/index.js'

// Conversion
export { dealConverter, type ConversionResult } from './conversion/index.js'
