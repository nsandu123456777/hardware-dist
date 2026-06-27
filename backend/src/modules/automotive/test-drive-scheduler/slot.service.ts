/**
 * Test Drive Slot Service
 *
 * Computes available test drive slots based on:
 * - Branch operating hours
 * - Vehicle availability (no double-booking)
 * - Sales rep availability (optional rep filtering)
 */

import { prisma } from '../../../config/index.js'
import { NotFoundError, BadRequestError } from '../../../utils/errors.js'
import type { TestDriveSlot } from './test-drive-scheduler.schema.js'
import { getBranchTestDriveSettings, DEFAULT_BUSINESS_HOURS, getDayOfWeek } from './test-drive.utils.js'
import type { BusinessHours, BranchTestDriveSettings } from './test-drive.utils.js'

// Slot interval in minutes
const SLOT_INTERVAL = 30

interface BranchBusinessHours {
  [key: string]: BusinessHours | null | undefined
}

interface GetAvailableSlotsParams {
  tenantId: string
  branchId: string
  vehicleId: string
  date: Date
  duration: number
  timezone?: string
  salesRepId?: string // Optional: filter by specific rep's availability
}

export class SlotService {
  /**
   * Get available test drive slots for a vehicle on a given date
   * Computes: branch hours ∩ vehicle free ∩ (optionally) rep free
   */
  async getAvailableSlots(params: GetAvailableSlotsParams): Promise<TestDriveSlot[]> {
    const { tenantId, branchId, vehicleId, date, duration, timezone = 'Africa/Johannesburg', salesRepId } = params

    // 1. Fetch branch with settings and verify it exists
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null, isActive: true },
      select: {
        id: true,
        businessHours: true,
        timezone: true,
        settings: true,
      },
    })

    if (!branch) {
      throw new NotFoundError('Branch', branchId)
    }

    // 2. Fetch vehicle and verify it exists at this branch
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, branchId, deletedAt: null },
      select: { id: true, status: true },
    })

    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId)
    }

    if (vehicle.status === 'SOLD') {
      throw new BadRequestError('Vehicle is no longer available for test drives')
    }

    // 3. Get branch test drive settings
    const branchSettings = getBranchTestDriveSettings(branch.settings)

    // 4. Validate booking constraints
    const now = new Date()
    const minNoticeDate = new Date(now.getTime() + branchSettings.minNotice * 60 * 60 * 1000)
    const maxAdvanceDate = new Date(now.getTime() + branchSettings.maxAdvance * 24 * 60 * 60 * 1000)

    // Check if date is within allowed range
    const requestedDate = new Date(date)
    requestedDate.setHours(0, 0, 0, 0)

    if (requestedDate > maxAdvanceDate) {
      return [] // Date too far in advance
    }

    // 5. Get business hours for the requested day
    // Note: empty object {} is truthy, so we need to check if it has any keys
    const rawBusinessHours = branch.businessHours as unknown as BranchBusinessHours
    const businessHours =
      rawBusinessHours && Object.keys(rawBusinessHours).length > 0 ? rawBusinessHours : DEFAULT_BUSINESS_HOURS
    const dayOfWeek = getDayOfWeek(date)
    const dayHours = businessHours[dayOfWeek]

    if (!dayHours || dayHours.closed) {
      return [] // Branch closed on this day
    }

    // 6. Get existing bookings for this vehicle on this date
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

    // 7. Optionally get sales rep's existing bookings
    let repBookings: { startTime: Date; endTime: Date }[] = []
    if (salesRepId) {
      repBookings = await prisma.testDrive.findMany({
        where: {
          salesRepId,
          status: 'SCHEDULED',
          startTime: { gte: startOfDay, lt: endOfDay },
        },
        select: { startTime: true, endTime: true },
      })
    }

    // 8. Count available reps at branch (for availability indicator)
    const availableRepsCount = await this.getAvailableRepsCount(tenantId, branchId)

    // 9. Generate available slots
    const slots = this.generateSlots({
      date,
      dayHours,
      duration,
      bufferMinutes: branchSettings.bufferBetween,
      vehicleBookings: existingBookings,
      repBookings,
      minNoticeDate,
      availableRepsCount,
    })

    return slots
  }

  /**
   * Get available slots across multiple dates
   * Useful for calendar views
   */
  async getAvailableSlotsRange(params: {
    tenantId: string
    branchId: string
    vehicleId: string
    startDate: Date
    endDate: Date
    duration: number
    timezone?: string
    salesRepId?: string
  }): Promise<Record<string, TestDriveSlot[]>> {
    const result: Record<string, TestDriveSlot[]> = {}

    const currentDate = new Date(params.startDate)
    const end = new Date(params.endDate)

    while (currentDate <= end) {
      const dateKey = currentDate.toISOString().split('T')[0]
      const slots = await this.getAvailableSlots({
        tenantId: params.tenantId,
        branchId: params.branchId,
        vehicleId: params.vehicleId,
        date: new Date(currentDate),
        duration: params.duration,
        timezone: params.timezone,
        salesRepId: params.salesRepId,
      })
      result[dateKey] = slots
      currentDate.setDate(currentDate.getDate() + 1)
    }

    return result
  }

  /**
   * Check if a specific slot is available
   */
  async isSlotAvailable(params: {
    tenantId: string
    branchId: string
    vehicleId: string
    startTime: Date
    duration: number
    salesRepId?: string
  }): Promise<boolean> {
    const { tenantId, branchId, vehicleId, startTime, duration, salesRepId } = params

    const endTime = new Date(startTime.getTime() + duration * 60 * 1000)

    // Check for vehicle conflicts
    const vehicleConflict = await prisma.testDrive.findFirst({
      where: {
        vehicleId,
        status: 'SCHEDULED',
        OR: [{ startTime: { lt: endTime }, endTime: { gt: startTime } }],
      },
    })

    if (vehicleConflict) {
      return false
    }

    // Check for sales rep conflicts if specified
    if (salesRepId) {
      const repConflict = await prisma.testDrive.findFirst({
        where: {
          salesRepId,
          status: 'SCHEDULED',
          OR: [{ startTime: { lt: endTime }, endTime: { gt: startTime } }],
        },
      })

      if (repConflict) {
        return false
      }
    }

    // Check branch hours
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
      select: { businessHours: true, timezone: true },
    })

    if (!branch) {
      return false
    }

    const businessHours = (branch.businessHours as unknown as BranchBusinessHours) || DEFAULT_BUSINESS_HOURS
    const dayOfWeek = getDayOfWeek(startTime)
    const dayHours = businessHours[dayOfWeek]

    if (!dayHours || dayHours.closed) {
      return false
    }

    // Check if slot is within business hours
    const slotStartMinutes = startTime.getHours() * 60 + startTime.getMinutes()
    const slotEndMinutes = endTime.getHours() * 60 + endTime.getMinutes()

    const [openHour, openMin] = dayHours.open.split(':').map(Number)
    const [closeHour, closeMin] = dayHours.close.split(':').map(Number)

    const dayOpenMinutes = openHour * 60 + openMin
    const dayCloseMinutes = closeHour * 60 + closeMin

    return slotStartMinutes >= dayOpenMinutes && slotEndMinutes <= dayCloseMinutes
  }

  // ============================================
  // Private Helper Methods
  // ============================================

  private async getAvailableRepsCount(tenantId: string, branchId: string): Promise<number> {
    // Count active users at this branch who can do test drives
    const count = await prisma.branchStaff.count({
      where: {
        branchId,
        endDate: null, // Currently active assignment
        user: {
          isActive: true,
          tenantUsers: {
            some: {
              tenantId,
            },
          },
        },
      },
    })
    return Math.max(count, 1) // At least 1 rep assumed available
  }

  private generateSlots(params: {
    date: Date
    dayHours: BusinessHours
    duration: number
    bufferMinutes: number
    vehicleBookings: { startTime: Date; endTime: Date }[]
    repBookings: { startTime: Date; endTime: Date }[]
    minNoticeDate: Date
    availableRepsCount: number
  }): TestDriveSlot[] {
    const { date, dayHours, duration, bufferMinutes, vehicleBookings, repBookings, minNoticeDate, availableRepsCount } =
      params

    const slots: TestDriveSlot[] = []

    // Parse business hours
    const [openHour, openMin] = dayHours.open.split(':').map(Number)
    const [closeHour, closeMin] = dayHours.close.split(':').map(Number)

    // Create start and end times for the day
    const dayStart = new Date(date)
    dayStart.setHours(openHour, openMin, 0, 0)

    const dayEnd = new Date(date)
    dayEnd.setHours(closeHour, closeMin, 0, 0)

    // Calculate total duration including buffer
    const totalDuration = duration + bufferMinutes

    // Generate slots at SLOT_INTERVAL intervals
    const currentSlot = new Date(dayStart)

    while (currentSlot.getTime() + duration * 60 * 1000 <= dayEnd.getTime()) {
      const slotStart = new Date(currentSlot)
      const slotEnd = new Date(slotStart.getTime() + duration * 60 * 1000)
      const slotEndWithBuffer = new Date(slotStart.getTime() + totalDuration * 60 * 1000)

      // Check constraints
      const isPastMinNotice = slotStart <= minNoticeDate
      const hasVehicleConflict = this.hasOverlap(slotStart, slotEndWithBuffer, vehicleBookings)
      const hasRepConflict = repBookings.length > 0 && this.hasOverlap(slotStart, slotEndWithBuffer, repBookings)

      if (!isPastMinNotice && !hasVehicleConflict && !hasRepConflict) {
        slots.push({
          start: slotStart.toISOString(),
          end: slotEnd.toISOString(),
          availableReps: availableRepsCount,
        })
      }

      // Move to next slot
      currentSlot.setMinutes(currentSlot.getMinutes() + SLOT_INTERVAL)
    }

    return slots
  }

  private hasOverlap(start: Date, end: Date, bookings: { startTime: Date; endTime: Date }[]): boolean {
    return bookings.some((booking) => start < booking.endTime && end > booking.startTime)
  }
}
