/**
 * Creatives Module
 * Barrel export for marketing creative functionality
 */

// Schema types (core definitions)
export * from './creative.schema.js'

// Service
export * from './creative.service.js'

// Controller - export specific items to avoid conflicts
export {
  creativeController,
  listCreatives,
  getCreative,
  createCreative,
  generateCreative,
  updateCreative,
  deleteCreative,
  checkCompliance,
  approveCreative,
  rejectCreative,
  previewCreative,
  // Note: generateVariants excluded to avoid conflict with variants module
} from './creative.controller.js'

// Routes
export { creativeRoutes } from './creative.routes.js'

// Sub-modules
export * from './generator/index.js'
export * from './compliance/index.js'

// Variants - rename exports to avoid conflicts
export {
  generateVariants as generateABVariants,
  GenerateVariantsInput as ABVariantsInput,
  VariantType,
  compareVariantPerformance,
} from './variants/ab-variant-generator.js'
