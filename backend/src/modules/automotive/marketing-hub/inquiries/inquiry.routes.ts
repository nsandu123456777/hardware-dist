/**
 * Inquiry Routes
 * Route definitions for inquiry endpoints
 */

import type { FastifyInstance } from 'fastify'
import {
  listInquiries,
  getInquiry,
  createInquiry,
  updateInquiry,
  processInquiry,
  assignInquiry,
  respondToInquiry,
  convertInquiry,
  closeInquiry,
  getInquiryStats,
  getInquiryQueue,
  getPendingApprovals,
  processApproval,
  bulkApprove,
  getApprovalStats,
  getConversionStats,
} from './inquiry.controller.js'
import { handleWebsiteFormWebhook } from './ingestion/sources/website-form.js'
import { handleFacebookVerification, handleFacebookLeadWebhook } from './ingestion/sources/facebook-leads.js'
import { handleAutotraderWebhook } from './ingestion/sources/autotrader.js'
import { handleCarsCozaWebhook } from './ingestion/sources/cars-coza.js'
import { requireMarketingHubPermission, MARKETING_HUB_PERMISSIONS } from '../middleware/permission.js'

/**
 * Register inquiry routes
 */
export async function inquiryRoutes(fastify: FastifyInstance): Promise<void> {
  // ============================================
  // Inquiry CRUD Routes (authenticated)
  // ============================================

  // Get inquiry statistics
  fastify.get('/stats', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_READ)],
    handler: getInquiryStats,
  })

  // Get unassigned queue
  fastify.get('/queue', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_READ)],
    handler: getInquiryQueue,
  })

  // List inquiries
  fastify.get('/', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_READ)],
    handler: listInquiries,
  })

  // Get single inquiry
  fastify.get('/:id', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_READ)],
    handler: getInquiry,
  })

  // Create inquiry (internal)
  fastify.post('/', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_RESPOND)],
    handler: createInquiry,
  })

  // Update inquiry
  fastify.patch('/:id', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_RESPOND)],
    handler: updateInquiry,
  })

  // Process inquiry (classify + route)
  fastify.post('/:id/process', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_RESPOND)],
    handler: processInquiry,
  })

  // Assign inquiry
  fastify.post('/:id/assign', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_RESPOND)],
    handler: assignInquiry,
  })

  // Respond to inquiry
  fastify.post('/:id/respond', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_RESPOND)],
    handler: respondToInquiry,
  })

  // Convert to deal
  fastify.post('/:id/convert', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_RESPOND)],
    handler: convertInquiry,
  })

  // Close inquiry
  fastify.post('/:id/close', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_RESPOND)],
    handler: closeInquiry,
  })

  // ============================================
  // Approval Queue Routes
  // ============================================

  // Get pending approvals
  fastify.get('/approvals', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_RESPOND)],
    handler: getPendingApprovals,
  })

  // Get approval stats
  fastify.get('/approvals/stats', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_READ)],
    handler: getApprovalStats,
  })

  // Process single approval
  fastify.post('/approvals/:id', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_RESPOND)],
    handler: processApproval,
  })

  // Bulk approve
  fastify.post('/approvals/bulk', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.INQUIRIES_RESPOND)],
    handler: bulkApprove,
  })

  // ============================================
  // Conversion Statistics
  // ============================================

  fastify.get('/conversions/stats', {
    preHandler: [requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.ANALYTICS_READ)],
    handler: getConversionStats,
  })
}

/**
 * Register webhook routes (unauthenticated but verified)
 */
export async function inquiryWebhookRoutes(fastify: FastifyInstance): Promise<void> {
  // Website form webhook
  fastify.post('/website', {
    handler: handleWebsiteFormWebhook,
  })

  // Facebook Lead Ads - verification
  fastify.get('/facebook', {
    handler: handleFacebookVerification,
  })

  // Facebook Lead Ads - webhook
  fastify.post('/facebook', {
    handler: handleFacebookLeadWebhook,
  })

  // AutoTrader.co.za webhook
  fastify.post('/autotrader', {
    handler: handleAutotraderWebhook,
  })

  // Cars.co.za webhook
  fastify.post('/cars-coza', {
    handler: handleCarsCozaWebhook,
  })
}
