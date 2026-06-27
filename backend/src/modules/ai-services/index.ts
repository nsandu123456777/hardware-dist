/**
 * AI Services Module
 * Exports for AI generation features
 */

export { aiRoutes } from './ai.routes.js'
export { agentRoutes } from './agent.routes.js'

// Service exports
export {
  generateBrandedImages,
  generateBrandedCopy,
  generateVehicleSpotlight,
  getBrandContext,
  getDefaultBrand,
  getUsageStats,
  getGenerationHistory,
  getGeneratedAssets,
  analyzeLogo,
  generateSubjectLines,
} from './ai.service.js'

// Claude service exports
export { generateCopy, checkBrandCompliance, generateVehicleDescription } from './claude.service.js'

// Agent exports
export { sendAgentMessage, getConversation, listConversations, archiveConversation } from './agent.service.js'

// Gemini service exports
export { generateImages, analyzeImage } from './gemini.service.js'

// Type exports
export type {
  AIProvider,
  AIGenerationType,
  AIGenerationStatus,
  ImageGenerationRequest,
  ImageGenerationResult,
  CopyGenerationRequest,
  CopyGenerationResult,
  BrandComplianceCheck,
  BrandContext,
  VehicleSpotlightRequest,
  VehicleSpotlightResult,
  SpotlightOutputType,
  AIUsagePeriod,
  AgentMessage,
  AgentConversationContext,
} from './ai.types.js'

// Schema exports
export {
  generateImagesSchema,
  generateCopySchema,
  generateSubjectLinesSchema,
  generateVehicleDescriptionSchema,
  generateVehicleSpotlightSchema,
  checkBrandComplianceSchema,
  analyzeLogoSchema,
} from './ai.schema.js'
