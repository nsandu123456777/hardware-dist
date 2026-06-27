/**
 * Test Drive Scheduler Routes
 *
 * Public routes (unauthenticated):
 * - GET  /test-drive/public/:tenantSlug/:branchSlug/:vehicleSlug        - Booking page data (branch-scoped)
 * - GET  /test-drive/public/:tenantSlug/:branchSlug/:vehicleSlug/slots  - Available slots (branch-scoped)
 * - POST /test-drive/public/:tenantSlug/:branchSlug/:vehicleSlug/book   - Create booking (branch-scoped)
 * - GET  /test-drive/public/:tenantSlug/rep/:repId/:vehicleId           - Booking page data (rep-specific)
 * - GET  /test-drive/public/:tenantSlug/rep/:repId/:vehicleId/slots     - Available slots (rep-specific)
 * - POST /test-drive/public/:tenantSlug/rep/:repId/:vehicleId/book      - Create booking (rep-specific)
 *
 * Internal routes (authenticated):
 * - GET  /test-drives/scheduler                     - List test drives
 * - POST /test-drives/scheduler                     - Create test drive
 * - GET  /test-drives/scheduler/slots               - Get available slots
 * - GET  /test-drives/scheduler/assignment-preview  - Preview rep assignment
 * - GET  /test-drives/scheduler/available-reps      - Get available reps
 * - POST /test-drives/scheduler/booking-link        - Generate booking link
 */

import type { FastifyInstance, FastifyRequest } from 'fastify'
import rateLimit from '@fastify/rate-limit'
import { authenticate } from '../../../middleware/authenticate.js'
import * as controller from './test-drive-scheduler.controller.js'

// Rate limit constants for public booking endpoints
const PUBLIC_RATE_LIMIT_MAX = 30 // 30 requests per minute for fetching
const BOOKING_RATE_LIMIT_MAX = 5 // 5 bookings per hour per IP

/**
 * Register public routes (no auth required)
 */
export async function registerPublicRoutes(fastify: FastifyInstance) {
  // Register rate limiting
  await fastify.register(rateLimit, {
    max: PUBLIC_RATE_LIMIT_MAX,
    timeWindow: '1 minute',
    keyGenerator: (request: FastifyRequest) => {
      return `test-drive:public:${request.ip}`
    },
  })

  // Get booking page data
  fastify.get('/:tenantSlug/:branchSlug/:vehicleSlug', controller.getPublicBookingPage)

  // Get available slots
  fastify.get('/:tenantSlug/:branchSlug/:vehicleSlug/slots', controller.getPublicAvailableSlots)

  // Create booking (stricter rate limit)
  fastify.post(
    '/:tenantSlug/:branchSlug/:vehicleSlug/book',
    {
      config: {
        rateLimit: {
          max: BOOKING_RATE_LIMIT_MAX,
          timeWindow: '1 hour',
          keyGenerator: (request: FastifyRequest) => {
            return `test-drive:book:${request.ip}`
          },
        },
      },
    },
    controller.createPublicBooking
  )

  // ============================================
  // Rep-Specific Routes (auto-assigned to specific rep)
  // URL format: /test-drive/public/:tenantSlug/rep/:repId/:vehicleId
  // ============================================

  // Get booking page data (rep-specific)
  fastify.get('/:tenantSlug/rep/:repId/:vehicleId', controller.getRepBookingPage)

  // Get available slots (rep-specific - only rep's availability)
  fastify.get('/:tenantSlug/rep/:repId/:vehicleId/slots', controller.getRepAvailableSlots)

  // Create booking (rep-specific - auto-assign to rep)
  fastify.post(
    '/:tenantSlug/rep/:repId/:vehicleId/book',
    {
      config: {
        rateLimit: {
          max: BOOKING_RATE_LIMIT_MAX,
          timeWindow: '1 hour',
          keyGenerator: (request: FastifyRequest) => {
            return `test-drive:book:${request.ip}`
          },
        },
      },
    },
    controller.createRepBooking
  )
}

/**
 * Register internal routes (auth required)
 */
export async function registerInternalRoutes(fastify: FastifyInstance) {
  // All routes require authentication
  fastify.addHook('preHandler', authenticate)

  // List test drives with filters
  fastify.get('/', controller.listBookings)

  // Get available slots
  fastify.get('/slots', controller.getAvailableSlots)

  // Get assignment preview
  fastify.get('/assignment-preview', controller.getAssignmentPreview)

  // Get available reps
  fastify.get('/available-reps', controller.getAvailableReps)

  // Create test drive booking
  fastify.post('/', controller.createBooking)

  // Generate booking link
  fastify.post('/booking-link', controller.generateBookingLink)

  // ============================================
  // Analytics / Reporting Endpoints
  // ============================================

  // Full dashboard data
  fastify.get('/analytics/dashboard', controller.getDashboard)

  // Individual analytics endpoints
  fastify.get('/analytics/kpis', controller.getKPIs)
  fastify.get('/analytics/time-series', controller.getTimeSeries)
  fastify.get('/analytics/by-branch', controller.getPerformanceByBranch)
  fastify.get('/analytics/by-rep', controller.getPerformanceByRep)
  fastify.get('/analytics/by-source', controller.getSourceBreakdown)
}

/**
 * Default export - registers internal routes under test-drives/scheduler
 */
export default async function testDriveSchedulerRoutes(fastify: FastifyInstance) {
  await registerInternalRoutes(fastify)
}
