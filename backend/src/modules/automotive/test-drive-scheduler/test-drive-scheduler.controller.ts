/**
 * Test Drive Scheduler Controller
 *
 * Handles HTTP requests for test drive scheduling.
 * Includes both public (unauthenticated) and internal (authenticated) endpoints.
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { success, created, paginated, badRequest, notFound } from '../../../utils/response.js'
import { isAppError } from '../../../utils/errors.js'
import { TestDriveSchedulerService } from './test-drive-scheduler.service.js'
import {
  publicBookTestDriveSchema,
  getAvailableSlotsSchema,
  createTestDriveSchedulerSchema,
  listTestDriveSchedulerQuerySchema,
  generateBookingLinkSchema,
  assignmentPreviewSchema,
} from './test-drive-scheduler.schema.js'
import { AssignmentService } from './assignment.service.js'
import { testDriveReportingService } from './test-drive-reporting.service.js'

const service = new TestDriveSchedulerService()
const assignmentService = new AssignmentService()

// ============================================
// Public Endpoints (Unauthenticated)
// ============================================

/**
 * GET /test-drive/public/:tenantSlug/:branchSlug/:vehicleSlug
 * Get public booking page data
 */
export async function getPublicBookingPage(
  request: FastifyRequest<{
    Params: { tenantSlug: string; branchSlug: string; vehicleSlug: string }
  }>,
  reply: FastifyReply
) {
  try {
    const { tenantSlug, branchSlug, vehicleSlug } = request.params
    const data = await service.getPublicBookingPageData(tenantSlug, branchSlug, vehicleSlug)
    return success(reply, data)
  } catch (error) {
    if (isAppError(error)) {
      if (error.statusCode === 404) {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
    throw error
  }
}

/**
 * GET /test-drive/public/:tenantSlug/:branchSlug/:vehicleSlug/slots
 * Get available slots for public booking
 */
export async function getPublicAvailableSlots(
  request: FastifyRequest<{
    Params: { tenantSlug: string; branchSlug: string; vehicleSlug: string }
    Querystring: { date: string; duration?: string; timezone?: string }
  }>,
  reply: FastifyReply
) {
  try {
    const { tenantSlug, branchSlug, vehicleSlug } = request.params

    // Parse query
    const input = getAvailableSlotsSchema.parse({
      date: request.query.date,
      duration: request.query.duration ? parseInt(request.query.duration) : undefined,
      timezone: request.query.timezone,
    })

    // Resolve tenant/branch/vehicle
    const pageData = await service.getPublicBookingPageData(tenantSlug, branchSlug, vehicleSlug)

    // Get slots
    const slots = await service.getAvailableSlots(pageData.tenantId, pageData.branch.id, pageData.vehicle.id, input)

    return success(reply, slots)
  } catch (error) {
    if (isAppError(error)) {
      if (error.statusCode === 404) {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
    throw error
  }
}

/**
 * POST /test-drive/public/:tenantSlug/:branchSlug/:vehicleSlug/book
 * Create a public test drive booking
 */
export async function createPublicBooking(
  request: FastifyRequest<{
    Params: { tenantSlug: string; branchSlug: string; vehicleSlug: string }
    Body: unknown
  }>,
  reply: FastifyReply
) {
  try {
    const { tenantSlug, branchSlug, vehicleSlug } = request.params
    const input = publicBookTestDriveSchema.parse(request.body)

    const testDrive = await service.createPublicBooking(tenantSlug, branchSlug, vehicleSlug, input)

    return created(reply, testDrive)
  } catch (error) {
    if (isAppError(error)) {
      if (error.statusCode === 404) {
        return notFound(reply, error.message)
      }
      if (error.statusCode === 409) {
        return badRequest(reply, error.message)
      }
      return badRequest(reply, error.message, error.details)
    }
    throw error
  }
}

// ============================================
// Rep-Specific Public Endpoints (Unauthenticated)
// ============================================

/**
 * GET /test-drive/public/:tenantSlug/rep/:repId/:vehicleId
 * Get public booking page data for rep-specific link
 */
export async function getRepBookingPage(
  request: FastifyRequest<{
    Params: { tenantSlug: string; repId: string; vehicleId: string }
    Querystring: { token?: string }
  }>,
  reply: FastifyReply
) {
  try {
    const { tenantSlug, repId, vehicleId } = request.params
    const data = await service.getRepBookingPageData(tenantSlug, repId, vehicleId)
    return success(reply, data)
  } catch (error) {
    if (isAppError(error)) {
      if (error.statusCode === 404) {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
    throw error
  }
}

/**
 * GET /test-drive/public/:tenantSlug/rep/:repId/:vehicleId/slots
 * Get available slots for rep-specific link (only rep's availability)
 */
export async function getRepAvailableSlots(
  request: FastifyRequest<{
    Params: { tenantSlug: string; repId: string; vehicleId: string }
    Querystring: { date?: string; duration?: string; timezone?: string; token?: string }
  }>,
  reply: FastifyReply
) {
  try {
    const { tenantSlug, repId, vehicleId } = request.params

    // Get page data to resolve tenant/vehicle
    const pageData = await service.getRepBookingPageData(tenantSlug, repId, vehicleId)

    const input = getAvailableSlotsSchema.parse({
      date: request.query.date,
      duration: request.query.duration ? parseInt(request.query.duration) : undefined,
      timezone: request.query.timezone,
    })

    // Get slots only for this specific rep
    const slots = await service.getAvailableSlotsForRep(
      pageData.tenantId,
      pageData.branch.id,
      pageData.vehicle.id,
      repId,
      input
    )

    return success(reply, slots)
  } catch (error) {
    if (isAppError(error)) {
      if (error.statusCode === 404) {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
    throw error
  }
}

/**
 * POST /test-drive/public/:tenantSlug/rep/:repId/:vehicleId/book
 * Create a booking for rep-specific link (auto-assign to rep)
 */
export async function createRepBooking(
  request: FastifyRequest<{
    Params: { tenantSlug: string; repId: string; vehicleId: string }
    Body: unknown
  }>,
  reply: FastifyReply
) {
  try {
    const { tenantSlug, repId, vehicleId } = request.params
    const input = publicBookTestDriveSchema.parse(request.body)

    const testDrive = await service.createRepBooking(tenantSlug, repId, vehicleId, input)

    return created(reply, testDrive)
  } catch (error) {
    if (isAppError(error)) {
      if (error.statusCode === 404) {
        return notFound(reply, error.message)
      }
      if (error.statusCode === 409) {
        return badRequest(reply, error.message)
      }
      return badRequest(reply, error.message, error.details)
    }
    throw error
  }
}

// ============================================
// Internal Endpoints (Authenticated)
// ============================================

/**
 * GET /test-drives/scheduler/slots
 * Get available slots for a vehicle (authenticated)
 */
export async function getAvailableSlots(
  request: FastifyRequest<{
    Querystring: {
      branchId: string
      vehicleId: string
      date: string
      duration?: string
      timezone?: string
      salesRepId?: string
    }
  }>,
  reply: FastifyReply
) {
  try {
    const tenantId = request.tenant!.id
    const { branchId, vehicleId, salesRepId } = request.query

    const input = getAvailableSlotsSchema.parse({
      date: request.query.date,
      duration: request.query.duration ? parseInt(request.query.duration) : undefined,
      timezone: request.query.timezone,
    })

    let slots
    if (salesRepId) {
      slots = await service.getAvailableSlotsForRep(tenantId, branchId, vehicleId, salesRepId, input)
    } else {
      slots = await service.getAvailableSlots(tenantId, branchId, vehicleId, input)
    }

    return success(reply, slots)
  } catch (error) {
    if (isAppError(error)) {
      if (error.statusCode === 404) {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
    throw error
  }
}

/**
 * POST /test-drives/scheduler
 * Create a test drive booking (authenticated)
 */
export async function createBooking(request: FastifyRequest<{ Body: unknown }>, reply: FastifyReply) {
  try {
    const input = createTestDriveSchedulerSchema.parse(request.body)
    const testDrive = await service.createInternalBooking(request, input)
    return created(reply, testDrive)
  } catch (error) {
    if (isAppError(error)) {
      if (error.statusCode === 404) {
        return notFound(reply, error.message)
      }
      if (error.statusCode === 409) {
        return badRequest(reply, error.message)
      }
      return badRequest(reply, error.message, error.details)
    }
    throw error
  }
}

/**
 * GET /test-drives/scheduler
 * List test drives (authenticated)
 */
export async function listBookings(request: FastifyRequest<{ Querystring: unknown }>, reply: FastifyReply) {
  try {
    const query = listTestDriveSchedulerQuerySchema.parse(request.query)
    const result = await service.list(request, query)
    return paginated(reply, result.items, result.pagination)
  } catch (error) {
    if (isAppError(error)) {
      return badRequest(reply, error.message, error.details)
    }
    throw error
  }
}

/**
 * GET /test-drives/scheduler/assignment-preview
 * Preview which rep would be assigned
 */
export async function getAssignmentPreview(
  request: FastifyRequest<{
    Querystring: { branchId: string; startTime?: string; duration?: string }
  }>,
  reply: FastifyReply
) {
  try {
    const tenantId = request.tenant!.id
    const { branchId } = request.query

    // Get branch settings for strategy
    const { prisma } = await import('../../../config/index.js')
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
      select: { settings: true },
    })

    if (!branch) {
      return notFound(reply, 'Branch not found')
    }

    const settings = (branch.settings as any)?.testDrive || {}
    const strategy = settings.autoAssignStrategy || 'round_robin'

    const preview = await assignmentService.getAssignmentPreview(tenantId, branchId, strategy)

    if (!preview) {
      return success(reply, { rep: null, message: 'No reps available for assignment' })
    }

    return success(reply, preview)
  } catch (error) {
    if (isAppError(error)) {
      return badRequest(reply, error.message)
    }
    throw error
  }
}

/**
 * GET /test-drives/scheduler/available-reps
 * Get available reps for a branch
 */
export async function getAvailableReps(
  request: FastifyRequest<{ Querystring: { branchId: string } }>,
  reply: FastifyReply
) {
  try {
    const tenantId = request.tenant!.id
    const { branchId } = request.query

    const reps = await assignmentService.getAvailableReps(tenantId, branchId)

    return success(reply, reps)
  } catch (error) {
    if (isAppError(error)) {
      return badRequest(reply, error.message)
    }
    throw error
  }
}

/**
 * POST /test-drives/scheduler/booking-link
 * Generate a shareable booking link
 */
export async function generateBookingLink(request: FastifyRequest<{ Body: unknown }>, reply: FastifyReply) {
  try {
    const input = generateBookingLinkSchema.parse(request.body)
    const result = await service.generateBookingLink(request, input)
    return created(reply, result)
  } catch (error) {
    if (isAppError(error)) {
      if (error.statusCode === 404) {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
    throw error
  }
}

// ============================================
// Reporting Endpoints
// ============================================

/**
 * GET /test-drives/scheduler/analytics/dashboard
 * Get comprehensive test drive dashboard
 */
export async function getDashboard(
  request: FastifyRequest<{
    Querystring: { startDate: string; endDate: string }
  }>,
  reply: FastifyReply
) {
  try {
    const { startDate, endDate } = request.query

    const dateRange = {
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    }

    const dashboard = await testDriveReportingService.getDashboard(request, dateRange)
    return success(reply, dashboard)
  } catch (error) {
    if (isAppError(error)) {
      return badRequest(reply, error.message)
    }
    throw error
  }
}

/**
 * GET /test-drives/scheduler/analytics/kpis
 * Get test drive KPIs
 */
export async function getKPIs(
  request: FastifyRequest<{
    Querystring: { startDate: string; endDate: string }
  }>,
  reply: FastifyReply
) {
  try {
    const tenantId = request.tenant!.id
    const { startDate, endDate } = request.query
    const { getBranchFilter } = await import('../../../utils/branchAccess.js')
    const branchFilter = await getBranchFilter(request)

    const dateRange = {
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    }

    const kpis = await testDriveReportingService.getKPIs(tenantId, dateRange, branchFilter)
    return success(reply, kpis)
  } catch (error) {
    if (isAppError(error)) {
      return badRequest(reply, error.message)
    }
    throw error
  }
}

/**
 * GET /test-drives/scheduler/analytics/time-series
 * Get test drive time series data
 */
export async function getTimeSeries(
  request: FastifyRequest<{
    Querystring: { startDate: string; endDate: string }
  }>,
  reply: FastifyReply
) {
  try {
    const tenantId = request.tenant!.id
    const { startDate, endDate } = request.query
    const { getBranchFilter } = await import('../../../utils/branchAccess.js')
    const branchFilter = await getBranchFilter(request)

    const dateRange = {
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    }

    const timeSeries = await testDriveReportingService.getTimeSeries(tenantId, dateRange, branchFilter)
    return success(reply, timeSeries)
  } catch (error) {
    if (isAppError(error)) {
      return badRequest(reply, error.message)
    }
    throw error
  }
}

/**
 * GET /test-drives/scheduler/analytics/by-branch
 * Get performance by branch
 */
export async function getPerformanceByBranch(
  request: FastifyRequest<{
    Querystring: { startDate: string; endDate: string }
  }>,
  reply: FastifyReply
) {
  try {
    const tenantId = request.tenant!.id
    const { startDate, endDate } = request.query
    const { getBranchFilter } = await import('../../../utils/branchAccess.js')
    const branchFilter = await getBranchFilter(request)

    const dateRange = {
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    }

    const data = await testDriveReportingService.getPerformanceByBranch(tenantId, dateRange, branchFilter)
    return success(reply, data)
  } catch (error) {
    if (isAppError(error)) {
      return badRequest(reply, error.message)
    }
    throw error
  }
}

/**
 * GET /test-drives/scheduler/analytics/by-rep
 * Get performance by sales rep
 */
export async function getPerformanceByRep(
  request: FastifyRequest<{
    Querystring: { startDate: string; endDate: string }
  }>,
  reply: FastifyReply
) {
  try {
    const tenantId = request.tenant!.id
    const { startDate, endDate } = request.query
    const { getBranchFilter } = await import('../../../utils/branchAccess.js')
    const branchFilter = await getBranchFilter(request)

    const dateRange = {
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    }

    const data = await testDriveReportingService.getPerformanceByRep(tenantId, dateRange, branchFilter)
    return success(reply, data)
  } catch (error) {
    if (isAppError(error)) {
      return badRequest(reply, error.message)
    }
    throw error
  }
}

/**
 * GET /test-drives/scheduler/analytics/by-source
 * Get breakdown by booking source
 */
export async function getSourceBreakdown(
  request: FastifyRequest<{
    Querystring: { startDate: string; endDate: string }
  }>,
  reply: FastifyReply
) {
  try {
    const tenantId = request.tenant!.id
    const { startDate, endDate } = request.query
    const { getBranchFilter } = await import('../../../utils/branchAccess.js')
    const branchFilter = await getBranchFilter(request)

    const dateRange = {
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    }

    const data = await testDriveReportingService.getSourceBreakdown(tenantId, dateRange, branchFilter)
    return success(reply, data)
  } catch (error) {
    if (isAppError(error)) {
      return badRequest(reply, error.message)
    }
    throw error
  }
}
