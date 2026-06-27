/**
 * dashboard.controller.ts - HTTP Request Handlers for Dashboard Endpoints
 *
 * This controller handles all HTTP requests for the dashboard module.
 * It follows the standard MVC pattern where:
 * - Controller: Handles HTTP request/response (this file)
 * - Service: Contains business logic (dashboard.service.ts)
 * - Schema: Defines data shapes and validation (dashboard.schema.ts)
 *
 * The dashboard endpoints are read-only - they aggregate data from
 * multiple sources but don't create, update, or delete records.
 *
 * Authentication:
 * - All endpoints require authentication (handled by middleware)
 * - Tenant context is required (handled by middleware)
 * - No additional permission checks are needed since the dashboard
 *   shows only data the user already has access to
 *
 * @module DashboardController
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import type { DashboardService } from './dashboard.service.js'
import { success } from '../../utils/response.js'

/**
 * DashboardController
 *
 * Handles HTTP requests for the dashboard endpoint.
 * This controller is intentionally minimal since the dashboard
 * only has read-only endpoints.
 *
 * Pattern:
 * - Receives FastifyRequest with authenticated user context
 * - Delegates to DashboardService for business logic
 * - Returns standardized success response
 *
 * Error handling:
 * - Errors thrown by the service are caught by Fastify's error handler
 * - No try/catch needed here - Fastify handles uncaught promise rejections
 */
export class DashboardController {
  /**
   * Creates a new DashboardController instance
   *
   * @param dashboardService - The service instance to delegate to
   *   This follows dependency injection pattern, making testing easier
   */
  constructor(private dashboardService: DashboardService) {}

  /**
   * GET /dashboard
   *
   * Returns aggregated dashboard data including:
   * - Summary counts (contacts, companies, deals, pipeline value)
   * - Upcoming tasks
   * - Top deals by value
   * - Recent activity feed
   * - Pipeline overview with stage counts
   *
   * This single endpoint replaces 7+ individual API calls that
   * were previously made on the dashboard page.
   *
   * Request context used:
   * - request.tenant.id: For filtering data to current tenant
   * - request.userId: For user-specific pipeline preferences
   *
   * @param request - Fastify request object with auth context
   * @param reply - Fastify reply object for sending response
   * @returns Promise<void> - Response sent via success() helper
   */
  async getDashboard(request: FastifyRequest, reply: FastifyReply) {
    // Delegate to service - all business logic is there
    const data = await this.dashboardService.getDashboardData(request)
    // Wrap in standard API response format: { success: true, data: { dashboard: {...} } }
    return success(reply, { dashboard: data })
  }

  /**
   * GET /dashboard/v2
   *
   * Returns urgency-focused dashboard data including:
   * - Greeting with user name and time of day
   * - Summary counts (overdue, today, meetings)
   * - Action items aggregated from tasks, inbox, quotes, deals, bookings
   * - Pipeline pulse (closing this month, stalled deals)
   *
   * Action items are sorted by urgency tier (overdue > today > this_week)
   * and respect user's data access level via buildAccessFilter().
   *
   * Key differences from v1:
   * - Aggregates items from more sources (inbox, quotes, bookings)
   * - Groups by urgency instead of entity type
   * - Includes greeting based on time of day
   * - Respects user's timezone for date calculations
   *
   * @param request - Fastify request object with auth context
   * @param reply - Fastify reply object for sending response
   * @returns Promise<void> - Response sent via success() helper
   */
  async getDashboardV2(request: FastifyRequest, reply: FastifyReply) {
    const data = await this.dashboardService.getDashboardV2(request)
    return success(reply, { dashboard: data })
  }
}
