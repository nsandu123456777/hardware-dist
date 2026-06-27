/**
 * Marketing Hub Module
 * Aggregates all marketing hub routes for registration
 */

import type { FastifyInstance, FastifyPluginOptions } from 'fastify'
import { analyticsRoutes } from './analytics/analytics.routes.js'
import insightRoutes from './insights/insight.routes.js'
import { promotionRoutes } from './promotions/promotion.routes.js'
import { creativeRoutes } from './creatives/creative.routes.js'
import { campaignRoutes } from './campaigns/campaign.routes.js'
import { inquiryRoutes } from './inquiries/inquiry.routes.js'
import researchRoutes from './research/research.routes.js'
import configRoutes from './config/config.routes.js'
import workflowRoutes from './workflows/workflow.routes.js'
import { socialRoutes } from './integrations/social/index.js'

/**
 * Marketing Hub Routes
 * Registers all marketing hub sub-routes under /marketing-hub prefix
 */
export async function marketingHubRoutes(fastify: FastifyInstance, _opts: FastifyPluginOptions) {
  // Analytics routes - /marketing-hub/analytics/*
  await fastify.register(analyticsRoutes, { prefix: '/analytics' })

  // Insight routes - /marketing-hub/insights/*
  await fastify.register(insightRoutes, { prefix: '/insights' })

  // Promotion routes - /marketing-hub/promotions/*
  await fastify.register(promotionRoutes, { prefix: '/promotions' })

  // Creative routes - /marketing-hub/creatives/*
  await fastify.register(creativeRoutes, { prefix: '/creatives' })

  // Campaign routes - /marketing-hub/campaigns/*
  await fastify.register(campaignRoutes, { prefix: '/campaigns' })

  // Inquiry routes - /marketing-hub/inquiries/*
  await fastify.register(inquiryRoutes, { prefix: '/inquiries' })

  // Research routes - /marketing-hub/research/*
  await fastify.register(researchRoutes, { prefix: '/research' })

  // Config routes - /marketing-hub/config/*
  await fastify.register(configRoutes, { prefix: '/config' })

  // Workflow routes - /marketing-hub/workflows/*
  await fastify.register(workflowRoutes, { prefix: '/workflows' })

  // Social media routes - /marketing-hub/social/*
  await fastify.register(socialRoutes, { prefix: '/social' })
}

export default marketingHubRoutes
