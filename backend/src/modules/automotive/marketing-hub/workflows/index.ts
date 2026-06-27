/**
 * Marketing Workflows Module
 *
 * Visual workflow builder for marketing campaigns.
 */

// Types
export * from './workflow.types.js'

// Schemas
export * from './workflow.schema.js'

// Service
export { workflowService, WorkflowService } from './workflow.service.js'

// Controller
export { workflowController, WorkflowController } from './workflow.controller.js'

// Routes
export { default as workflowRoutes } from './workflow.routes.js'
