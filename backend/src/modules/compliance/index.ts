/**
 * Compliance Module
 *
 * Provides comprehensive POPIA/GDPR compliance features:
 * - Suppression list management
 * - Consent tracking and verification
 * - Data Subject Request (DSR) handling
 * - Bulk compliance operations
 * - Unsubscribe handling
 * - Compliance email footers
 * - POPIA compliance dashboard and analytics
 * - Compliance audit logging
 */

// Suppression Service
export { suppressionService, SuppressionService, type SuppressionListOptions } from './suppression.service.js'

// Consent Service
export { consentService, ConsentService, type CanSendResult } from './consent.service.js'

// POPIA Compliance Service
export {
  popiaComplianceService,
  POPIAComplianceService,
  type POPIADashboardResponse,
  type POPIAOverviewMetrics,
  type ConsentMetrics,
  type DataQualityMetrics,
  type RetentionMetrics,
  type SpecialPIMetrics,
  type BranchComplianceComparison,
} from './popia.service.js'

// Data Subject Request Service
export {
  dsrService,
  DataSubjectRequestService,
  type CreateDSRInput,
  type UpdateDSRInput,
  type VerifyIdentityInput,
  type CompleteAccessRequestInput,
  type CompleteRectificationInput,
  type CompleteDeletionInput,
  type DSRListOptions,
  type DSRMetrics,
} from './dsr.service.js'

// Bulk Compliance Service
export {
  bulkComplianceService,
  BulkComplianceService,
  type BulkConsentInput,
  type BulkAnonymizeInput,
  type BulkDeleteInput,
  type ComplianceExportOptions,
  type BulkOperationResult,
} from './bulk-compliance.service.js'

// Email Footer Service
export {
  generateEmailFooter,
  generatePlainTextFooter,
  generateUnsubscribeHeaders,
  appendFooterToEmail,
  prepareCompliantEmail,
  type EmailFooterData,
} from './email-footer.service.js'

// Unsubscribe Routes
export {
  generateUnsubscribeToken,
  verifyUnsubscribeToken,
  generateUnsubscribeUrl,
  generateListUnsubscribeHeader,
  unsubscribeRoutes,
  type UnsubscribeToken,
} from './unsubscribe.routes.js'

// Main Routes
export { complianceRoutes } from './compliance.routes.js'
