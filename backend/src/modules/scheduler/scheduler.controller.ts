import type { FastifyReply, FastifyRequest } from 'fastify'
import { success, created } from '../../utils/response.js'
import {
  createMeetingTypeSchema,
  updateMeetingTypeSchema,
  listMeetingTypesQuerySchema,
  setAvailabilitySchema,
  updateUserSchedulerDefaultsSchema,
  createBookingSchema,
  updateBookingSchema,
  cancelBookingSchema,
  listBookingsQuerySchema,
  calendarBookingsQuerySchema,
  getAvailableSlotsSchema,
  publicBookingSchema,
  recordPaymentSchema,
  calculateBookingPriceSchema,
} from './scheduler.schema.js'
import * as schedulerService from './scheduler.service.js'

// ============================================
// Meeting Type Controllers
// ============================================

export async function createMeetingType(request: FastifyRequest, reply: FastifyReply) {
  const input = createMeetingTypeSchema.parse(request.body)
  const meetingType = await schedulerService.createMeetingType(request.tenant!.id, request.user!.userId, input)
  return created(reply, { meetingType })
}

export async function getMeetingType(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string }
  const meetingType = await schedulerService.getMeetingType(request.tenant!.id, id)
  return success(reply, { meetingType })
}

export async function listMeetingTypes(request: FastifyRequest, reply: FastifyReply) {
  const query = listMeetingTypesQuerySchema.parse(request.query)
  const result = await schedulerService.listMeetingTypes(request.tenant!.id, request.user!.userId, query)
  return success(reply, result)
}

export async function updateMeetingType(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string }
  const input = updateMeetingTypeSchema.parse(request.body)
  const meetingType = await schedulerService.updateMeetingType(request.tenant!.id, request.user!.userId, id, input)
  return success(reply, { meetingType })
}

export async function deleteMeetingType(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string }
  await schedulerService.deleteMeetingType(request.tenant!.id, request.user!.userId, id)
  return reply.status(204).send()
}

// ============================================
// User Availability Controllers
// ============================================

export async function getAvailability(request: FastifyRequest, reply: FastifyReply) {
  const availability = await schedulerService.getAvailability(request.tenant!.id, request.user!.userId)
  return success(reply, { availability })
}

export async function setAvailability(request: FastifyRequest, reply: FastifyReply) {
  const input = setAvailabilitySchema.parse(request.body)
  const result = await schedulerService.setAvailability(request.tenant!.id, request.user!.userId, input)

  // If not updated due to conflicts, return 409 Conflict with details
  if (!result.updated) {
    return reply.status(409).send({
      success: false,
      error: result.message,
      conflicts: result.conflicts,
    })
  }

  // Successfully updated
  return success(reply, {
    availability: result.availability,
    conflicts: result.conflicts, // May be empty array or contain overridden conflicts
  })
}

export async function updateUserSchedulerDefaults(request: FastifyRequest, reply: FastifyReply) {
  const input = updateUserSchedulerDefaultsSchema.parse(request.body)
  const availability = await schedulerService.updateUserSchedulerDefaults(
    request.tenant!.id,
    request.user!.userId,
    input
  )
  return success(reply, { availability })
}

// ============================================
// Booking Controllers
// ============================================

export async function createBooking(request: FastifyRequest, reply: FastifyReply) {
  const input = createBookingSchema.parse(request.body)
  const booking = await schedulerService.createBooking(request.tenant!.id, request.user!.userId, input)
  return created(reply, { booking })
}

export async function getBooking(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string }
  const booking = await schedulerService.getBooking(request.tenant!.id, id)
  return success(reply, { booking })
}

export async function listBookings(request: FastifyRequest, reply: FastifyReply) {
  const query = listBookingsQuerySchema.parse(request.query)
  const result = await schedulerService.listBookings(request.tenant!.id, request.user!.userId, query)
  return success(reply, result)
}

export async function updateBooking(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string }
  const input = updateBookingSchema.parse(request.body)
  const booking = await schedulerService.updateBooking(request.tenant!.id, id, input)
  return success(reply, { booking })
}

export async function cancelBooking(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string }
  const input = cancelBookingSchema.parse(request.body || {})
  const booking = await schedulerService.cancelBooking(request.tenant!.id, id, input)
  return success(reply, { booking })
}

export async function getCalendarBookings(request: FastifyRequest, reply: FastifyReply) {
  const { startDate, endDate, status } = calendarBookingsQuerySchema.parse(request.query)
  const result = await schedulerService.getCalendarBookings(
    request.tenant!.id,
    request.user!.userId,
    startDate,
    endDate,
    status
  )
  return success(reply, result)
}

// ============================================
// Available Slots Controller
// ============================================

export async function getAvailableSlots(request: FastifyRequest, reply: FastifyReply) {
  const { meetingTypeId, date, timezone, duration } = getAvailableSlotsSchema.parse(request.query)
  const result = await schedulerService.getAvailableSlots(
    request.tenant!.id,
    request.user!.userId,
    meetingTypeId,
    date,
    timezone,
    duration
  )
  return success(reply, result)
}

// ============================================
// Public Booking Controllers
// ============================================

/**
 * Get tenant booking landing page with all active meeting types.
 * Route: GET /scheduler/public/:tenantSlug
 */
export async function getPublicTenantBookingPage(request: FastifyRequest, reply: FastifyReply) {
  const { tenantSlug } = request.params as { tenantSlug: string }
  const result = await schedulerService.getPublicTenantBookingPage(tenantSlug)
  return success(reply, result)
}

/**
 * Get specific meeting type details for booking.
 * Route: GET /scheduler/public/:tenantSlug/:meetingSlug
 */
export async function getPublicMeetingType(request: FastifyRequest, reply: FastifyReply) {
  const { tenantSlug, meetingSlug } = request.params as { tenantSlug: string; meetingSlug: string }
  const result = await schedulerService.getPublicMeetingType(tenantSlug, meetingSlug)
  return success(reply, result)
}

export async function getPublicAvailableSlots(request: FastifyRequest, reply: FastifyReply) {
  const { tenantSlug, meetingSlug } = request.params as { tenantSlug: string; meetingSlug: string }
  const { date, timezone, duration } = request.query as { date: string; timezone?: string; duration?: string }
  const result = await schedulerService.getPublicAvailableSlots(
    tenantSlug,
    meetingSlug,
    date,
    timezone,
    duration ? parseInt(duration, 10) : undefined
  )
  return success(reply, result)
}

export async function createPublicBooking(request: FastifyRequest, reply: FastifyReply) {
  const { tenantSlug, meetingSlug } = request.params as { tenantSlug: string; meetingSlug: string }
  const input = publicBookingSchema.parse(request.body)
  const booking = await schedulerService.createPublicBooking(tenantSlug, meetingSlug, input)
  return created(reply, { booking })
}

// ============================================
// Guest Self-Service Cancel/Reschedule Controllers
// ============================================

/**
 * Get booking details by cancel token.
 * Route: GET /scheduler/public/cancel/:token
 */
export async function getBookingByCancelToken(request: FastifyRequest, reply: FastifyReply) {
  const { token } = request.params as { token: string }
  const result = await schedulerService.getBookingByCancelToken(token)
  return success(reply, result)
}

/**
 * Cancel booking by token.
 * Route: POST /scheduler/public/cancel/:token
 */
export async function cancelBookingByToken(request: FastifyRequest, reply: FastifyReply) {
  const { token } = request.params as { token: string }
  const { reason } = (request.body as { reason?: string }) || {}
  const booking = await schedulerService.cancelBookingByToken(token, reason)
  return success(reply, { booking, message: 'Booking cancelled successfully' })
}

/**
 * Get booking details by reschedule token.
 * Route: GET /scheduler/public/reschedule/:token
 */
export async function getBookingByRescheduleToken(request: FastifyRequest, reply: FastifyReply) {
  const { token } = request.params as { token: string }
  const result = await schedulerService.getBookingByRescheduleToken(token)
  // Remove internal data from response
  const { _internal, ...publicResult } = result
  return success(reply, publicResult)
}

/**
 * Get available slots for rescheduling.
 * Route: GET /scheduler/public/reschedule/:token/slots
 */
export async function getRescheduleAvailableSlots(request: FastifyRequest, reply: FastifyReply) {
  const { token } = request.params as { token: string }
  const { date, timezone } = request.query as { date: string; timezone?: string }
  const result = await schedulerService.getRescheduleAvailableSlots(token, date, timezone)
  return success(reply, result)
}

/**
 * Reschedule booking by token.
 * Route: POST /scheduler/public/reschedule/:token
 */
export async function rescheduleBookingByToken(request: FastifyRequest, reply: FastifyReply) {
  const { token } = request.params as { token: string }
  const { startTime, timezone } = request.body as { startTime: string; timezone?: string }
  const booking = await schedulerService.rescheduleBookingByToken(token, startTime, timezone)
  return success(reply, { booking, message: 'Booking rescheduled successfully' })
}

// ============================================
// Paid Appointments - Payment Controllers
// ============================================

/**
 * Get payment status for a booking.
 * Route: GET /scheduler/bookings/:id/payment
 */
export async function getBookingPaymentStatus(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string }
  const result = await schedulerService.getBookingPaymentStatus(request.tenant!.id, id)
  return success(reply, result)
}

/**
 * Record payment for a booking.
 * Route: POST /scheduler/bookings/:id/payment
 */
export async function recordBookingPayment(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string }
  const input = recordPaymentSchema.parse(request.body)
  const booking = await schedulerService.recordBookingPayment(request.tenant!.id, id, input)
  return success(reply, { booking, message: 'Payment recorded successfully' })
}

/**
 * Calculate price preview for public booking (paid appointments).
 * Route: POST /scheduler/public/:tenantSlug/:meetingSlug/price
 */
export async function getPublicBookingPricePreview(request: FastifyRequest, reply: FastifyReply) {
  const { tenantSlug, meetingSlug } = request.params as { tenantSlug: string; meetingSlug: string }
  const input = calculateBookingPriceSchema.parse(request.body || {})
  const result = await schedulerService.getPublicBookingPricePreview(tenantSlug, meetingSlug, input)
  return success(reply, result)
}
