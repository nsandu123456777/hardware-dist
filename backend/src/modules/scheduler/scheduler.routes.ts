import type { FastifyInstance, FastifyRequest } from 'fastify'
import rateLimit from '@fastify/rate-limit'
import { authenticate } from '../../middleware/authenticate.js'
import * as schedulerController from './scheduler.controller.js'

// Rate limit constants for public booking endpoints
const PUBLIC_RATE_LIMIT_MAX = 30 // 30 requests per minute for fetching
const BOOKING_RATE_LIMIT_MAX = 5 // 5 bookings per hour per IP

export default async function schedulerRoutes(fastify: FastifyInstance) {
  // Register rate limiting for public routes
  await fastify.register(rateLimit, {
    max: PUBLIC_RATE_LIMIT_MAX,
    timeWindow: '1 minute',
    keyGenerator: (request: FastifyRequest) => {
      return `scheduler:public:${request.ip}`
    },
    // Only apply to public routes by default
    allowList: (request: FastifyRequest) => {
      // Don't rate limit authenticated routes (they have their own auth checks)
      return !request.url.includes('/public/')
    },
  })
  // ============================================
  // Meeting Types (Authenticated)
  // ============================================

  // Create meeting type
  fastify.post('/meeting-types', { preHandler: authenticate }, schedulerController.createMeetingType)

  // Get meeting type
  fastify.get('/meeting-types/:id', { preHandler: authenticate }, schedulerController.getMeetingType)

  // List meeting types
  fastify.get('/meeting-types', { preHandler: authenticate }, schedulerController.listMeetingTypes)

  // Update meeting type
  fastify.patch('/meeting-types/:id', { preHandler: authenticate }, schedulerController.updateMeetingType)

  // Delete meeting type
  fastify.delete('/meeting-types/:id', { preHandler: authenticate }, schedulerController.deleteMeetingType)

  // ============================================
  // User Availability (Authenticated)
  // ============================================

  // Get availability
  fastify.get('/availability', { preHandler: authenticate }, schedulerController.getAvailability)

  // Set availability
  fastify.put('/availability', { preHandler: authenticate }, schedulerController.setAvailability)

  // Update user scheduler defaults (buffer, notice, advance booking, brand color)
  fastify.patch('/availability/defaults', { preHandler: authenticate }, schedulerController.updateUserSchedulerDefaults)

  // ============================================
  // Bookings (Authenticated)
  // ============================================
  // Note: Static paths must be registered BEFORE parameterized routes
  // to prevent /bookings/calendar from being matched by /bookings/:id

  // Get bookings for calendar view (optimized with contact info)
  // MUST be before /bookings/:id to avoid route conflict
  fastify.get('/bookings/calendar', { preHandler: authenticate }, schedulerController.getCalendarBookings)

  // Create booking
  fastify.post('/bookings', { preHandler: authenticate }, schedulerController.createBooking)

  // List bookings
  fastify.get('/bookings', { preHandler: authenticate }, schedulerController.listBookings)

  // Get booking (parameterized route - must be after static routes)
  fastify.get('/bookings/:id', { preHandler: authenticate }, schedulerController.getBooking)

  // Update booking
  fastify.patch('/bookings/:id', { preHandler: authenticate }, schedulerController.updateBooking)

  // Cancel booking
  fastify.post('/bookings/:id/cancel', { preHandler: authenticate }, schedulerController.cancelBooking)

  // ============================================
  // Paid Appointments - Payment (Authenticated)
  // ============================================

  // Get payment status for a booking
  fastify.get('/bookings/:id/payment', { preHandler: authenticate }, schedulerController.getBookingPaymentStatus)

  // Record payment for a booking
  fastify.post('/bookings/:id/payment', { preHandler: authenticate }, schedulerController.recordBookingPayment)

  // ============================================
  // Available Slots (Authenticated)
  // ============================================

  // Get available slots
  fastify.get('/available-slots', { preHandler: authenticate }, schedulerController.getAvailableSlots)

  // ============================================
  // Public Routes (No Auth Required)
  // ============================================
  // Note: More specific routes must be registered before less specific ones
  // to prevent route parameter conflicts in Fastify.

  // ============================================
  // Guest Self-Service Cancel/Reschedule Routes
  // ============================================
  // These use secure tokens sent via email, not tenant/meeting slugs

  // Get booking details by cancel token
  fastify.get('/public/cancel/:token', schedulerController.getBookingByCancelToken)

  // Cancel booking by token
  fastify.post(
    '/public/cancel/:token',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 hour',
          keyGenerator: (request: FastifyRequest) => {
            return `scheduler:cancel:${request.ip}`
          },
        },
      },
    },
    schedulerController.cancelBookingByToken
  )

  // Get booking details by reschedule token
  fastify.get('/public/reschedule/:token', schedulerController.getBookingByRescheduleToken)

  // Get available slots for rescheduling
  fastify.get('/public/reschedule/:token/slots', schedulerController.getRescheduleAvailableSlots)

  // Reschedule booking by token
  fastify.post(
    '/public/reschedule/:token',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 hour',
          keyGenerator: (request: FastifyRequest) => {
            return `scheduler:reschedule:${request.ip}`
          },
        },
      },
    },
    schedulerController.rescheduleBookingByToken
  )

  // ============================================
  // Public Booking Routes
  // ============================================

  // Get public available slots (most specific - 3 path segments after /public/)
  fastify.get('/public/:tenantSlug/:meetingSlug/slots', schedulerController.getPublicAvailableSlots)

  // Calculate price preview for paid appointments (public)
  fastify.post('/public/:tenantSlug/:meetingSlug/price', schedulerController.getPublicBookingPricePreview)

  // Create public booking (stricter rate limit)
  fastify.post(
    '/public/:tenantSlug/:meetingSlug/book',
    {
      config: {
        rateLimit: {
          max: BOOKING_RATE_LIMIT_MAX,
          timeWindow: '1 hour',
          keyGenerator: (request: FastifyRequest) => {
            return `scheduler:booking:${request.ip}`
          },
        },
      },
    },
    schedulerController.createPublicBooking
  )

  // Get specific meeting type info (2 path segments after /public/)
  fastify.get('/public/:tenantSlug/:meetingSlug', schedulerController.getPublicMeetingType)

  // Get tenant booking landing page with all meeting types (1 path segment after /public/)
  // This shows a list of available meeting types for the tenant
  fastify.get('/public/:tenantSlug', schedulerController.getPublicTenantBookingPage)
}
