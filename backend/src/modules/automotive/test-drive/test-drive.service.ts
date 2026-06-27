import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, BadRequestError, ConflictError } from '../../../utils/errors.js'
import { generateToken } from '../../../utils/tokens.js'
import { getBranchFilter } from '../../../utils/branchAccess.js'
import type {
  CreateTestDriveInput,
  UpdateTestDriveInput,
  ListTestDriveQuery,
  CompleteTestDriveInput,
  CancelTestDriveInput,
  RescheduleTestDriveInput,
  PublicBookTestDriveInput,
  GetAvailableSlotsInput,
} from './test-drive.schema.js'
import { testDriveNotificationService } from '../test-drive-scheduler/test-drive-notification.service.js'
import { contactScoringService } from '../../contacts/contact-scoring.service.js'
import { logger } from '../../../utils/logger.js'
import {
  toTestDriveResponse,
  TEST_DRIVE_INCLUDES,
  TEST_DRIVE_INCLUDES_WITH_BRANCH_DETAILS,
  DEFAULT_BUSINESS_HOURS,
} from '../test-drive-scheduler/test-drive.utils.js'

export class TestDriveService {
  /**
   * List test drives with filters and pagination
   */
  async list(request: FastifyRequest, query: ListTestDriveQuery) {
    const tenantId = request.tenant!.id
    const { page, limit, branchId, vehicleId, contactId, salesRepId, status, startDate, endDate, sortBy, sortOrder } =
      query

    // Apply branch access filtering
    const branchFilter = await getBranchFilter(request)

    const where: any = {
      tenantId,
      ...branchFilter,
    }

    if (branchId) where.branchId = branchId
    if (vehicleId) where.vehicleId = vehicleId
    if (contactId) where.contactId = contactId
    if (salesRepId) where.salesRepId = salesRepId

    if (status) {
      where.status = Array.isArray(status) ? { in: status } : status
    }

    if (startDate || endDate) {
      where.startTime = {}
      if (startDate) where.startTime.gte = startDate
      if (endDate) where.startTime.lte = endDate
    }

    const orderBy: any = { [sortBy]: sortOrder }

    const [testDrives, total] = await Promise.all([
      prisma.testDrive.findMany({
        where,
        include: TEST_DRIVE_INCLUDES,
        take: limit,
        skip: (page - 1) * limit,
        orderBy,
      }),
      prisma.testDrive.count({ where }),
    ])

    return {
      items: testDrives.map(toTestDriveResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  /**
   * Get a single test drive by ID
   */
  async getById(request: FastifyRequest, id: string) {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)

    const testDrive = await prisma.testDrive.findFirst({
      where: { id, tenantId, ...branchFilter },
      include: TEST_DRIVE_INCLUDES,
    })

    if (!testDrive) {
      throw new NotFoundError('TestDrive', id)
    }

    return toTestDriveResponse(testDrive)
  }

  /**
   * Create a new test drive booking
   */
  async create(request: FastifyRequest, data: CreateTestDriveInput) {
    const tenantId = request.tenant!.id
    const userId = request.userId!

    // Verify branch exists and user has access
    const branchFilter = await getBranchFilter(request)
    const branch = await prisma.branch.findFirst({
      where: { id: data.branchId, tenantId, deletedAt: null, ...branchFilter },
    })
    if (!branch) {
      throw new NotFoundError('Branch', data.branchId)
    }

    // Verify vehicle exists, belongs to branch, and is available
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: data.vehicleId, tenantId, branchId: data.branchId, deletedAt: null },
    })
    if (!vehicle) {
      throw new NotFoundError('Vehicle', data.vehicleId)
    }
    if (vehicle.status === 'SOLD') {
      throw new BadRequestError('Vehicle is already sold')
    }

    // Calculate end time
    const startTime = new Date(data.startTime)
    const endTime = new Date(startTime.getTime() + data.duration * 60 * 1000)

    // Check for overlapping bookings on this vehicle
    const overlap = await prisma.testDrive.findFirst({
      where: {
        vehicleId: data.vehicleId,
        status: { in: ['SCHEDULED'] },
        OR: [{ startTime: { lt: endTime }, endTime: { gt: startTime } }],
      },
    })
    if (overlap) {
      throw new ConflictError('Vehicle already has a test drive scheduled for this time')
    }

    // Generate self-service tokens
    const cancelToken = generateToken()
    const rescheduleToken = generateToken()

    const testDrive = await prisma.testDrive.create({
      data: {
        tenantId,
        branchId: data.branchId,
        vehicleId: data.vehicleId,
        startTime,
        endTime,
        duration: data.duration,
        timezone: branch.timezone || 'Africa/Johannesburg',
        contactId: data.contactId,
        guestName: data.guestName,
        guestEmail: data.guestEmail,
        guestPhone: data.guestPhone,
        guestNotes: data.guestNotes,
        salesRepId: data.salesRepId,
        dealId: data.dealId,
        internalNotes: data.internalNotes,
        cancelToken,
        rescheduleToken,
        createdBy: userId,
      },
      include: TEST_DRIVE_INCLUDES,
    })

    // TODO: Send confirmation email to guest

    return toTestDriveResponse(testDrive)
  }

  /**
   * Update a test drive
   */
  async update(request: FastifyRequest, id: string, data: UpdateTestDriveInput) {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)

    const existing = await prisma.testDrive.findFirst({
      where: { id, tenantId, ...branchFilter },
    })
    if (!existing) {
      throw new NotFoundError('TestDrive', id)
    }

    // Can't update completed or cancelled test drives (except outcome)
    if (['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(existing.status) && !data.outcome) {
      throw new BadRequestError('Cannot update a completed, cancelled, or no-show test drive')
    }

    // Calculate new end time if start time or duration changed
    let endTime = existing.endTime
    if (data.startTime || data.duration) {
      const startTime = data.startTime ? new Date(data.startTime) : existing.startTime
      const duration = data.duration || existing.duration
      endTime = new Date(startTime.getTime() + duration * 60 * 1000)
    }

    const testDrive = await prisma.testDrive.update({
      where: { id },
      data: {
        ...data,
        startTime: data.startTime ? new Date(data.startTime) : undefined,
        endTime,
      },
      include: TEST_DRIVE_INCLUDES,
    })

    return toTestDriveResponse(testDrive)
  }

  /**
   * Mark a test drive as completed
   */
  async complete(request: FastifyRequest, id: string, data: CompleteTestDriveInput) {
    const tenantId = request.tenant!.id
    const userId = request.userId!
    const branchFilter = await getBranchFilter(request)

    const existing = await prisma.testDrive.findFirst({
      where: { id, tenantId, ...branchFilter },
      include: { vehicle: true, contact: true },
    })
    if (!existing) {
      throw new NotFoundError('TestDrive', id)
    }

    if (existing.status !== 'SCHEDULED') {
      throw new BadRequestError('Can only complete scheduled test drives')
    }

    // Update test drive status
    const testDrive = await prisma.testDrive.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        outcome: data.outcome,
      },
      include: TEST_DRIVE_INCLUDES_WITH_BRANCH_DETAILS,
    })

    // Optionally create a deal from the test drive
    let deal = null
    if (data.createDeal && existing.contact && existing.vehicle) {
      // Get default pipeline and its first stage
      const pipeline = await prisma.pipeline.findFirst({
        where: { tenantId, isDefault: true, deletedAt: null },
        include: {
          stages: {
            orderBy: { order: 'asc' },
            take: 1,
          },
        },
      })

      if (!pipeline || pipeline.stages.length === 0) {
        throw new BadRequestError('No default pipeline configured. Please create a pipeline first.')
      }

      deal = await prisma.deal.create({
        data: {
          tenantId,
          name: `${existing.vehicle.make} ${existing.vehicle.model} - ${existing.contact.firstName} ${existing.contact.lastName}`,
          value: existing.vehicle.salePrice || existing.vehicle.listPrice || 0,
          currency: existing.vehicle.currency,
          pipelineId: pipeline.id,
          stageId: pipeline.stages[0].id,
          vehicleId: existing.vehicleId,
          branchId: existing.branchId,
          ownerId: existing.salesRepId || userId,
          createdBy: userId,
        },
      })

      // Link deal to test drive
      await prisma.testDrive.update({
        where: { id },
        data: { dealId: deal.id },
      })

      // Link contact to deal
      await prisma.dealContact.create({
        data: {
          dealId: deal.id,
          contactId: existing.contactId!,
          role: 'Buyer',
          isPrimary: true,
        },
      })
    }

    // Send completion notification asynchronously
    testDriveNotificationService.onTestDriveCompleted(testDrive).catch((error) => {
      logger.error(
        {
          testDriveId: testDrive.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Failed to send test drive completion notifications'
      )
    })

    // Queue lead score update (completed test drive is a high-intent signal)
    if (existing.contactId) {
      contactScoringService.queueUpdate(existing.contactId, tenantId)
    }

    return {
      testDrive: toTestDriveResponse(testDrive),
      deal: deal ? { id: deal.id, name: deal.name } : null,
    }
  }

  /**
   * Mark a test drive as no-show
   */
  async markNoShow(request: FastifyRequest, id: string) {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)

    const existing = await prisma.testDrive.findFirst({
      where: { id, tenantId, ...branchFilter },
    })
    if (!existing) {
      throw new NotFoundError('TestDrive', id)
    }

    if (existing.status !== 'SCHEDULED') {
      throw new BadRequestError('Can only mark scheduled test drives as no-show')
    }

    const testDrive = await prisma.testDrive.update({
      where: { id },
      data: {
        status: 'NO_SHOW',
      },
      include: TEST_DRIVE_INCLUDES_WITH_BRANCH_DETAILS,
    })

    // Send no-show notification asynchronously
    testDriveNotificationService.onTestDriveNoShow(testDrive).catch((error) => {
      logger.error(
        {
          testDriveId: testDrive.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Failed to send test drive no-show notifications'
      )
    })

    // Queue lead score update (no-show is a negative signal)
    if (existing.contactId) {
      contactScoringService.queueUpdate(existing.contactId, tenantId)
    }

    return toTestDriveResponse(testDrive)
  }

  /**
   * Cancel a test drive
   */
  async cancel(request: FastifyRequest, id: string, data: CancelTestDriveInput) {
    const tenantId = request.tenant!.id
    const userId = request.userId!
    const branchFilter = await getBranchFilter(request)

    const existing = await prisma.testDrive.findFirst({
      where: { id, tenantId, ...branchFilter },
    })
    if (!existing) {
      throw new NotFoundError('TestDrive', id)
    }

    if (existing.status !== 'SCHEDULED') {
      throw new BadRequestError('Can only cancel scheduled test drives')
    }

    const testDrive = await prisma.testDrive.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancelledBy: userId,
        cancellationReason: data.reason,
      },
      include: TEST_DRIVE_INCLUDES_WITH_BRANCH_DETAILS,
    })

    // Send cancellation notification asynchronously (cancelledByGuest = false since staff initiated)
    testDriveNotificationService.onTestDriveCancelled(testDrive, false).catch((error) => {
      logger.error(
        {
          testDriveId: testDrive.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Failed to send test drive cancellation notifications'
      )
    })

    return toTestDriveResponse(testDrive)
  }

  /**
   * Delete a test drive (soft delete or hard delete based on status)
   */
  async delete(request: FastifyRequest, id: string) {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)

    const existing = await prisma.testDrive.findFirst({
      where: { id, tenantId, ...branchFilter },
    })
    if (!existing) {
      throw new NotFoundError('TestDrive', id)
    }

    // Only allow deletion of scheduled or cancelled test drives
    if (!['SCHEDULED', 'CANCELLED'].includes(existing.status)) {
      throw new BadRequestError('Can only delete scheduled or cancelled test drives')
    }

    await prisma.testDrive.delete({
      where: { id },
    })
  }

  /**
   * Get test drives for a specific vehicle
   */
  async getByVehicle(request: FastifyRequest, vehicleId: string) {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)

    const testDrives = await prisma.testDrive.findMany({
      where: {
        tenantId,
        vehicleId,
        ...branchFilter,
      },
      include: TEST_DRIVE_INCLUDES,
      orderBy: { startTime: 'desc' },
    })

    return testDrives.map(toTestDriveResponse)
  }

  /**
   * Get today's test drives for the user/branch
   */
  async getToday(request: FastifyRequest, branchId?: string) {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    const where: any = {
      tenantId,
      startTime: { gte: today, lt: tomorrow },
      status: 'SCHEDULED',
      ...branchFilter,
    }

    if (branchId) where.branchId = branchId

    const testDrives = await prisma.testDrive.findMany({
      where,
      include: TEST_DRIVE_INCLUDES,
      orderBy: { startTime: 'asc' },
    })

    return testDrives.map(toTestDriveResponse)
  }

  /**
   * Get available time slots for a vehicle on a given date
   */
  async getAvailableSlots(tenantId: string, data: GetAvailableSlotsInput) {
    const { vehicleId, date, duration } = data

    // Get vehicle and branch to determine business hours
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
      include: { branch: true },
    })
    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId)
    }

    // Use branch hours or fall back to defaults (handle both open/close and start/end formats)
    const branchHours =
      (vehicle.branch.businessHours as Record<
        string,
        { start?: string; end?: string; open?: string; close?: string } | null
      >) || DEFAULT_BUSINESS_HOURS

    const dayOfWeek = date.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
    const dayHours = branchHours[dayOfWeek]

    if (!dayHours) {
      return [] // Closed on this day
    }

    // Support both open/close and start/end formats
    const openTime = dayHours.open ?? dayHours.start ?? '08:00'
    const closeTime = dayHours.close ?? dayHours.end ?? '17:00'

    // Get existing bookings for this vehicle on this date
    const startOfDay = new Date(date)
    startOfDay.setHours(0, 0, 0, 0)
    const endOfDay = new Date(startOfDay)
    endOfDay.setDate(endOfDay.getDate() + 1)

    const existingBookings = await prisma.testDrive.findMany({
      where: {
        vehicleId,
        status: 'SCHEDULED',
        startTime: { gte: startOfDay, lt: endOfDay },
      },
      select: { startTime: true, endTime: true },
    })

    // Generate available slots
    const slots: { start: string; end: string }[] = []
    const [startHour, startMin] = openTime.split(':').map(Number)
    const [endHour, endMin] = closeTime.split(':').map(Number)

    const slotStart = new Date(date)
    slotStart.setHours(startHour, startMin, 0, 0)
    const dayEnd = new Date(date)
    dayEnd.setHours(endHour, endMin, 0, 0)

    while (slotStart.getTime() + duration * 60 * 1000 <= dayEnd.getTime()) {
      const slotEnd = new Date(slotStart.getTime() + duration * 60 * 1000)

      // Check if this slot overlaps with any existing booking
      const hasConflict = existingBookings.some((booking) => slotStart < booking.endTime && slotEnd > booking.startTime)

      if (!hasConflict && slotStart > new Date()) {
        slots.push({
          start: slotStart.toISOString(),
          end: slotEnd.toISOString(),
        })
      }

      // Move to next 30-minute interval
      slotStart.setMinutes(slotStart.getMinutes() + 30)
    }

    return slots
  }
}
