/**
 * Campaign Module
 * Exports for campaign management
 */

export * from './campaign.schema.js'
export { campaignService, CampaignService, CampaignWithRelations } from './campaign.service.js'
export { campaignController } from './campaign.controller.js'
export { campaignRoutes } from './campaign.routes.js'

// Sub-modules
export * from './audience/index.js'
export * from './scheduler/index.js'
export * from './delivery/index.js'
export * from './ab-testing/index.js'
export * from './webhooks/index.js'
