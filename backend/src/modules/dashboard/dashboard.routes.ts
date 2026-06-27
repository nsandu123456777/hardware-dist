/**
 * dashboard.routes.ts - Express Route Definitions for Dashboard Module
 *
 * Defines the HTTP endpoints for the dashboard module using Fastify's
 * routing system. This file wires together:
 * - URL paths
 * - HTTP methods
 * - Middleware (authentication, tenant context)
 * - Controller handlers
 *
 * Available endpoints:
 * - GET /dashboard     - V1 dashboard (stats + widgets)
 * - GET /dashboard/v2  - V2 dashboard (action queue)
 *
 * Middleware applied to all routes:
 * - authenticate: Verifies JWT token, sets request.userId
 * - requireTenant: Verifies tenant context, sets request.tenant
 *
 * Security note:
 * No specific permission is required beyond authentication and tenant context
 * since the dashboard shows a summary view. Individual data access is still
 * controlled by the underlying queries (e.g., user can only see their own data
 * if that's how the tenant is configured via data access levels).
 *
 * @module dashboardRoutes
 */

import type { FastifyInstance } from 'fastify'
import { DashboardService } from './dashboard.service.js'
import { DashboardController } from './dashboard.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'

/**
 * Dashboard Routes
 *
 * Provides a single optimized endpoint for fetching all dashboard data.
 * This endpoint aggregates multiple data sources to minimize HTTP requests
 * and improve frontend loading performance.
 *
 * Route registration pattern:
 * 1. Instantiate service (business logic)
 * 2. Instantiate controller (HTTP handling)
 * 3. Register routes with middleware and handlers
 *
 * Note: The handler is bound to the controller instance to preserve 'this' context.
 *
 * @param app - Fastify instance to register routes on
 */
export default async function dashboardRoutes(app: FastifyInstance) {
  // Create service and controller instances
  // Service contains business logic, controller handles HTTP
  const dashboardService = new DashboardService()
  const dashboardController = new DashboardController(dashboardService)

  /**
   * GET /dashboard - Aggregated dashboard data (v1 - legacy)
   *
   * Returns:
   * - counts: { contacts, companies, activeDeals, pipelineValue }
   * - tasks: Array of upcoming tasks
   * - topDeals: Array of highest value deals
   * - recentActivity: Array of recent activities
   * - pipeline: Pipeline with stage statistics
   *
   * Middleware:
   * - authenticate: Requires valid JWT token
   * - requireTenant: Requires tenant context header
   */
  app.get('/', {
    preHandler: [authenticate, requireTenant],
    handler: dashboardController.getDashboard.bind(dashboardController),
  })

  /**
   * GET /dashboard/v2 - Urgency-focused action queue dashboard
   *
   * Returns:
   * - greeting: { name, timeOfDay }
   * - summary: { overdueCount, todayCount, meetingsToday }
   * - actionItems: Array of unified action items
   * - pipelinePulse: { closingThisMonth, stalledDeals, activeDeals }
   *
   * Action items are aggregated from:
   * - Tasks (overdue, today, this week)
   * - Inbox conversations (unread)
   * - Quotes (pending response)
   * - Deals (closing soon)
   * - Bookings (today, this week)
   *
   * Middleware:
   * - authenticate: Requires valid JWT token
   * - requireTenant: Requires tenant context header
   */
  app.get('/v2', {
    preHandler: [authenticate, requireTenant],
    handler: dashboardController.getDashboardV2.bind(dashboardController),
  })
}
