import { randomBytes } from 'crypto'
import type { BookingMode, PaymentStatus} from '../../generated/prisma/client.js';
import { Prisma, DepositType } from '../../generated/prisma/client.js'

import { prisma } from '../../config/index.js'
import { NotFoundError, BadRequestError } from '../../utils/errors.js'
import { notificationsService } from '../notifications/notifications.service.js'
import { notificationDispatcher } from '../notifications/notification-dispatcher.service.js'
import { logger } from '../../utils/logger.js'
import { contactFinancialService } from '../contacts/contact-financial.service.js'
import { systemEmailService } from '../email/system-email.service.js'
import { env } from '../../config/env.js'
import { googleCalendarService } from '../../services/google-calendar.service.js'
import { zoomService } from '../../services/zoom.service.js'
import { rateCalculatorService } from '../products/rate-calculator.service.js'
import {
  getDayStartInTimezone,
  getDayEndInTimezone,
  getTimeInTimezone,
  getDayOfWeekInTimezone,
  isWithinTimeWindow,
  toLocalTime,
} from '../../utils/timezone.js'
import type {
  CreateMeetingTypeInput,
  UpdateMeetingTypeInput,
  ListMeetingTypesQuery,
  SetAvailabilityInput,
  TimeWindow,
  WeeklySchedule,
  CreateBookingInput,
  UpdateBookingInput,
  CancelBookingInput,
  ListBookingsQuery,
  PublicBookingInput,
  RecordPaymentInput,
  CalculateBookingPriceInput,
  BookingConflict,
} from './scheduler.schema.js'

// ============================================
// Meeting Type Services
// ============================================

export async function createMeetingType(tenantId: string, userId: string, input: CreateMeetingTypeInput) {
  // Fetch user's availability to get their scheduler defaults
  const userAvailability = await prisma.userAvailability.findFirst({
    where: { tenantId, userId },
    select: {
      defaultBufferBefore: true,
      defaultBufferAfter: true,
      defaultMinNotice: true,
      defaultMaxAdvance: true,
    },
  })

  // Extract fields that need special handling for Prisma
  const {
    availabilityOverride,
    productId,
    durationOptions,
    // Extract scheduling fields to apply user defaults
    bufferBefore,
    bufferAfter,
    minNotice,
    maxAdvance,
    ...restInput
  } = input

  // Apply user's defaults if available, otherwise use schema defaults
  const schedulingDefaults = {
    bufferBefore: bufferBefore ?? userAvailability?.defaultBufferBefore ?? 0,
    bufferAfter: bufferAfter ?? userAvailability?.defaultBufferAfter ?? 0,
    minNotice: minNotice ?? userAvailability?.defaultMinNotice ?? 60,
    maxAdvance: maxAdvance ?? userAvailability?.defaultMaxAdvance ?? 60,
  }

  const meetingType = await prisma.meetingType.create({
    data: {
      tenantId,
      userId,
      ...restInput,
      ...schedulingDefaults,
      // Handle null/undefined for FK properly
      productId: productId ?? undefined,
      // Prisma JSON fields need explicit handling
      availabilityOverride: availabilityOverride ?? undefined,
      durationOptions: durationOptions ?? undefined,
    },
  })

  // Auto-create default availability if user has none
  // This prevents "all slots unavailable" for new users
  if (!userAvailability) {
    logger.info({ tenantId, userId, meetingTypeId: meetingType.id }, 'Creating default availability for user')

    // Default: Monday-Friday, 9:00-17:00 (JSON schedule format)
    const defaultSchedule: WeeklySchedule = {
      '0': [], // Sunday (unavailable)
      '1': [{ start: '09:00', end: '17:00' }], // Monday
      '2': [{ start: '09:00', end: '17:00' }], // Tuesday
      '3': [{ start: '09:00', end: '17:00' }], // Wednesday
      '4': [{ start: '09:00', end: '17:00' }], // Thursday
      '5': [{ start: '09:00', end: '17:00' }], // Friday
      '6': [], // Saturday (unavailable)
    }

    await prisma.userAvailability.create({
      data: {
        tenantId,
        userId,
        timezone: 'Africa/Johannesburg',
        schedule: defaultSchedule,
      },
    })
  }

  return meetingType
}

export async function getMeetingType(tenantId: string, id: string) {
  const meetingType = await prisma.meetingType.findFirst({
    where: { id, tenantId },
    include: {
      _count: {
        select: { bookings: true },
      },
    },
  })

  if (!meetingType) {
    throw new NotFoundError('Meeting type not found')
  }

  return meetingType
}

export async function listMeetingTypes(tenantId: string, userId: string, query: ListMeetingTypesQuery) {
  const { page, limit, isActive, bookingMode } = query
  const skip = (page - 1) * limit

  const where = {
    tenantId,
    userId,
    ...(typeof isActive === 'boolean' && { isActive }),
    ...(bookingMode && { bookingMode }),
  }

  const [meetingTypes, total] = await Promise.all([
    prisma.meetingType.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { bookings: true },
        },
        product: {
          select: {
            id: true,
            name: true,
            basePrice: true,
            currency: true,
          },
        },
      },
    }),
    prisma.meetingType.count({ where }),
  ])

  return {
    meetingTypes,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

export async function updateMeetingType(tenantId: string, userId: string, id: string, input: UpdateMeetingTypeInput) {
  const existing = await prisma.meetingType.findFirst({
    where: { id, tenantId, userId },
  })

  if (!existing) {
    throw new NotFoundError('Meeting type not found')
  }

  // Extract fields that need special handling for Prisma
  const { availabilityOverride, productId, durationOptions, ...restInput } = input

  // Build update data with proper handling for nullable fields
  const updateData: Prisma.MeetingTypeUpdateInput = {
    ...restInput,
  }

  // Handle productId (FK can be set to null to disconnect)
  if (productId !== undefined) {
    if (productId === null) {
      updateData.product = { disconnect: true }
    } else {
      updateData.product = { connect: { id: productId } }
    }
  }

  // Handle JSON fields
  if (availabilityOverride !== undefined) {
    updateData.availabilityOverride = availabilityOverride === null ? Prisma.DbNull : availabilityOverride
  }
  if (durationOptions !== undefined) {
    updateData.durationOptions = durationOptions === null ? Prisma.DbNull : durationOptions
  }

  const meetingType = await prisma.meetingType.update({
    where: { id },
    data: updateData,
  })

  return meetingType
}

export async function deleteMeetingType(tenantId: string, userId: string, id: string) {
  const existing = await prisma.meetingType.findFirst({
    where: { id, tenantId, userId },
  })

  if (!existing) {
    throw new NotFoundError('Meeting type not found')
  }

  await prisma.meetingType.delete({ where: { id } })
}

// ============================================
// User Availability Services
// ============================================

// Default empty schedule structure
const DEFAULT_EMPTY_SCHEDULE: WeeklySchedule = {
  '0': [],
  '1': [],
  '2': [],
  '3': [],
  '4': [],
  '5': [],
  '6': [],
}

export async function getAvailability(tenantId: string, userId: string) {
  const availability = await prisma.userAvailability.findUnique({
    where: {
      tenantId_userId: { tenantId, userId },
    },
  })

  // Return availability with default empty schedule if not found
  if (!availability) {
    return {
      id: null,
      tenantId,
      userId,
      timezone: 'Africa/Johannesburg',
      schedule: DEFAULT_EMPTY_SCHEDULE,
      createdAt: null,
      updatedAt: null,
      // User-level scheduler defaults
      defaultBufferBefore: 0,
      defaultBufferAfter: 0,
      defaultMinNotice: 60,
      defaultMaxAdvance: 60,
      brandColor: '#3da44a',
      backgroundTheme: 'light',
    }
  }

  return availability
}

/**
 * Set user availability with booking conflict detection.
 *
 * Before updating availability, checks if any existing bookings would fall
 * outside the new availability windows. If conflicts exist:
 * - If force=false (default): Returns conflict info without updating
 * - If force=true: Proceeds with update, returns conflicts for info
 *
 * This prevents users from accidentally making times unavailable when
 * they have confirmed bookings during those times.
 */
export async function setAvailability(tenantId: string, userId: string, input: SetAvailabilityInput) {
  const { schedule, timezone, force = false, conflictAction = 'none' } = input

  // Find all future pending/confirmed bookings for this user
  const now = new Date()
  const futureBookings = await prisma.booking.findMany({
    where: {
      tenantId,
      hostUserId: userId,
      status: { in: ['pending', 'confirmed'] },
      startTime: { gte: now },
    },
    include: {
      meetingType: {
        select: { name: true },
      },
    },
    orderBy: { startTime: 'asc' },
  })

  // Check each booking against new availability
  const conflicts: BookingConflict[] = []

  for (const booking of futureBookings) {
    // Convert UTC booking time to user's local timezone to get correct day of week
    const bookingLocalTime = toLocalTime(booking.startTime, timezone)
    const year = bookingLocalTime.getFullYear()
    const month = String(bookingLocalTime.getMonth() + 1).padStart(2, '0')
    const day = String(bookingLocalTime.getDate()).padStart(2, '0')
    const dateString = `${year}-${month}-${day}`
    const dayOfWeek = bookingLocalTime.getDay().toString() as keyof WeeklySchedule

    // Get availability windows for this day
    const dayWindows = schedule[dayOfWeek] ?? []

    // If no windows for this day, booking is in conflict
    if (dayWindows.length === 0) {
      conflicts.push({
        id: booking.id,
        startTime: booking.startTime.toISOString(),
        endTime: booking.endTime.toISOString(),
        guestName: booking.guestName,
        guestEmail: booking.guestEmail,
        meetingTypeName: booking.meetingType.name,
      })
      continue
    }

    // Check if booking falls within any availability window
    const bookingStartLocal = new Date(booking.startTime)
    const bookingEndLocal = new Date(booking.endTime)

    // Extract hours and minutes from booking times in user's timezone
    // We need to check if the booking time falls within any window
    let isWithinAnyWindow = false

    for (const window of dayWindows) {
      const windowStart = getTimeInTimezone(dateString, window.start, timezone)
      const windowEnd = getTimeInTimezone(dateString, window.end, timezone)

      // Booking is within window if it starts >= window start and ends <= window end
      if (bookingStartLocal >= windowStart && bookingEndLocal <= windowEnd) {
        isWithinAnyWindow = true
        break
      }
    }

    if (!isWithinAnyWindow) {
      conflicts.push({
        id: booking.id,
        startTime: booking.startTime.toISOString(),
        endTime: booking.endTime.toISOString(),
        guestName: booking.guestName,
        guestEmail: booking.guestEmail,
        meetingTypeName: booking.meetingType.name,
      })
    }
  }

  // If conflicts exist and force is false, return without updating
  if (conflicts.length > 0 && !force) {
    return {
      updated: false,
      conflicts,
      message: `${conflicts.length} existing booking(s) would fall outside the new availability. Set force=true to update anyway.`,
    }
  }

  // Upsert availability record (create or update)
  const availability = await prisma.userAvailability.upsert({
    where: {
      tenantId_userId: { tenantId, userId },
    },
    create: {
      tenantId,
      userId,
      timezone,
      schedule,
    },
    update: {
      timezone,
      schedule,
    },
  })

  // Handle conflicting bookings based on user's chosen action
  if (conflicts.length > 0 && conflictAction !== 'none') {
    await handleConflictingBookings(tenantId, userId, conflicts, conflictAction)
    logger.info(
      { tenantId, userId, conflictCount: conflicts.length, action: conflictAction },
      'Processed conflicting bookings after availability update'
    )
  } else if (conflicts.length > 0) {
    // Legacy behavior - just log the override
    logger.warn(
      { tenantId, userId, conflictCount: conflicts.length },
      'User updated availability with existing booking conflicts (force=true, no action taken)'
    )
  }

  return {
    updated: true,
    availability,
    conflicts,
  }
}

/**
 * Handle conflicting bookings when availability changes.
 *
 * This is called after setAvailability when:
 * 1. There are conflicting bookings
 * 2. User has chosen an action (cancel or request_reschedule)
 *
 * For 'cancel': Uses the existing cancelBooking flow
 * For 'request_reschedule': Sends email to guest with reschedule link
 */
async function handleConflictingBookings(
  tenantId: string,
  hostUserId: string,
  conflicts: BookingConflict[],
  action: 'cancel' | 'request_reschedule'
): Promise<void> {
  // Get host user and tenant info for emails
  const [hostUser, tenant] = await Promise.all([
    prisma.user.findUnique({
      where: { id: hostUserId },
      select: { firstName: true, lastName: true },
    }),
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true },
    }),
  ])

  const hostName = hostUser ? `${hostUser.firstName} ${hostUser.lastName}`.trim() : 'Team Member'
  const organizationName = tenant?.name || 'Our Organization'

  // Process each conflicting booking
  for (const conflict of conflicts) {
    try {
      // Fetch full booking data including rescheduleToken
      const booking = await prisma.booking.findUnique({
        where: { id: conflict.id },
        select: {
          id: true,
          tenantId: true,
          hostUserId: true,
          startTime: true,
          endTime: true,
          guestName: true,
          guestEmail: true,
          timezone: true,
          contactId: true,
          googleEventId: true,
          zoomMeetingId: true,
          rescheduleToken: true,
          status: true,
          meetingType: {
            select: { name: true },
          },
        },
      })

      if (!booking || booking.status === 'cancelled') {
        logger.warn({ bookingId: conflict.id }, 'Booking not found or already cancelled, skipping')
        continue
      }

      // Format date and time for email
      const meetingDate = new Date(booking.startTime).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
      const meetingTime = new Date(booking.startTime).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })

      if (action === 'cancel') {
        // Use existing cancelBooking flow which handles all cleanup
        await cancelBooking(tenantId, booking.id, {
          cancelledBy: 'host',
          cancellationReason: 'Host availability changed',
        })

        logger.info(
          { bookingId: booking.id, guestEmail: booking.guestEmail },
          'Cancelled booking due to availability change'
        )
      } else if (action === 'request_reschedule') {
        // Send reschedule request email to guest
        // The rescheduleToken already exists on all bookings
        if (!booking.rescheduleToken) {
          logger.error({ bookingId: booking.id }, 'Booking missing reschedule token')
          continue
        }

        const frontendUrl = env.FRONTEND_URL
        const rescheduleUrl = `${frontendUrl}/booking/reschedule/${booking.rescheduleToken}`

        await systemEmailService.sendRescheduleRequired({
          to: booking.guestEmail,
          tenantId: booking.tenantId,
          guestName: booking.guestName,
          hostName,
          meetingName: booking.meetingType.name,
          meetingDate,
          meetingTime,
          organizationName,
          timezone: booking.timezone || 'Africa/Johannesburg',
          rescheduleUrl,
        })

        // Also notify host in-app that reschedule was requested
        // Using 'system' type as there's no specific 'meeting_reschedule_requested' type
        notificationsService
          .create({
            tenantId: booking.tenantId,
            userId: booking.hostUserId,
            type: 'system',
            title: 'Reschedule Request Sent',
            message: `A reschedule request has been sent to ${booking.guestName} for their ${booking.meetingType.name} meeting.`,
            link: '/scheduler',
            metadata: { bookingId: booking.id, action: 'reschedule_requested' },
          })
          .catch((err) => {
            logger.error({ bookingId: booking.id, error: err }, 'Failed to create reschedule request notification')
          })

        logger.info(
          { bookingId: booking.id, guestEmail: booking.guestEmail },
          'Sent reschedule request email due to availability change'
        )
      }
    } catch (error) {
      logger.error({ bookingId: conflict.id, error, action }, 'Failed to process conflicting booking')
      // Continue processing other bookings even if one fails
    }
  }
}

/**
 * Update user-level scheduler defaults.
 *
 * These defaults are applied when creating new meeting types:
 * - defaultBufferBefore/After: Minutes of buffer around meetings
 * - defaultMinNotice: Minimum minutes before a slot can be booked
 * - defaultMaxAdvance: Maximum days in advance slots can be booked
 * - brandColor: Hex color for public booking page branding
 */
export async function updateUserSchedulerDefaults(
  tenantId: string,
  userId: string,
  input: {
    defaultBufferBefore?: number
    defaultBufferAfter?: number
    defaultMinNotice?: number
    defaultMaxAdvance?: number
    brandColor?: string
    backgroundTheme?: string
  }
) {
  // Upsert to create or update the record
  const availability = await prisma.userAvailability.upsert({
    where: {
      tenantId_userId: { tenantId, userId },
    },
    create: {
      tenantId,
      userId,
      timezone: 'Africa/Johannesburg',
      schedule: DEFAULT_EMPTY_SCHEDULE,
      defaultBufferBefore: input.defaultBufferBefore ?? 0,
      defaultBufferAfter: input.defaultBufferAfter ?? 0,
      defaultMinNotice: input.defaultMinNotice ?? 60,
      defaultMaxAdvance: input.defaultMaxAdvance ?? 60,
      brandColor: input.brandColor ?? '#3da44a',
      backgroundTheme: input.backgroundTheme ?? 'light',
    },
    update: {
      ...(input.defaultBufferBefore !== undefined && { defaultBufferBefore: input.defaultBufferBefore }),
      ...(input.defaultBufferAfter !== undefined && { defaultBufferAfter: input.defaultBufferAfter }),
      ...(input.defaultMinNotice !== undefined && { defaultMinNotice: input.defaultMinNotice }),
      ...(input.defaultMaxAdvance !== undefined && { defaultMaxAdvance: input.defaultMaxAdvance }),
      ...(input.brandColor !== undefined && { brandColor: input.brandColor }),
      ...(input.backgroundTheme !== undefined && { backgroundTheme: input.backgroundTheme }),
    },
  })

  return availability
}

// ============================================
// Booking Services
// ============================================

export async function createBooking(tenantId: string, hostUserId: string, input: CreateBookingInput) {
  const {
    meetingTypeId,
    startTime,
    timezone,
    numberOfAttendees = 1,
    attendeeDetails,
    actualDuration,
    productVariableValues,
    // Entity linking (optional)
    contactId: inputContactId,
    companyId: inputCompanyId,
    dealId: inputDealId,
    ...guestInfo
  } = input

  // ============================================
  // Validate Entity Links (if provided)
  // ============================================
  if (inputContactId) {
    const contact = await prisma.contact.findFirst({
      where: { id: inputContactId, tenantId, deletedAt: null },
    })
    if (!contact) {
      throw new BadRequestError('Contact not found or does not belong to this tenant')
    }
  }

  if (inputCompanyId) {
    const company = await prisma.company.findFirst({
      where: { id: inputCompanyId, tenantId, deletedAt: null },
    })
    if (!company) {
      throw new BadRequestError('Company not found or does not belong to this tenant')
    }
  }

  if (inputDealId) {
    const deal = await prisma.deal.findFirst({
      where: { id: inputDealId, tenantId, deletedAt: null },
    })
    if (!deal) {
      throw new BadRequestError('Deal not found or does not belong to this tenant')
    }
  }

  // Get meeting type with product for pricing
  const meetingType = await prisma.meetingType.findFirst({
    where: { id: meetingTypeId, tenantId, userId: hostUserId, isActive: true },
    include: {
      product: {
        include: productIncludes,
      },
    },
  })

  if (!meetingType) {
    throw new NotFoundError('Meeting type not found or inactive')
  }

  // Validate attendee count for paid appointments
  if (meetingType.bookingMode === 'appointment') {
    if (numberOfAttendees < meetingType.minAttendees) {
      throw new BadRequestError(`Minimum ${meetingType.minAttendees} attendee(s) required`)
    }
    if (numberOfAttendees > meetingType.maxAttendees) {
      throw new BadRequestError(`Maximum ${meetingType.maxAttendees} attendee(s) allowed`)
    }
  }

  // Calculate duration (use custom if allowed, otherwise default)
  const bookingDuration = meetingType.allowCustomDuration && actualDuration ? actualDuration : meetingType.duration

  // Calculate end time
  const startDate = new Date(startTime)
  const endDate = new Date(startDate.getTime() + bookingDuration * 60000)

  // Validate maxAdvance - prevent booking beyond the maximum advance booking window
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const bookingDate = new Date(startDate)
  bookingDate.setHours(0, 0, 0, 0)
  const daysDiff = Math.floor((bookingDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (daysDiff > meetingType.maxAdvance) {
    throw new BadRequestError(`Cannot book more than ${meetingType.maxAdvance} days in advance`)
  }

  // Validate minNotice - ensure minimum notice period is respected
  const minNoticeTime = new Date()
  minNoticeTime.setMinutes(minNoticeTime.getMinutes() + meetingType.minNotice)
  if (startDate < minNoticeTime) {
    throw new BadRequestError(`Bookings require at least ${meetingType.minNotice} minutes notice`)
  }

  // Check if the slot is available
  const isAvailable = await checkSlotAvailability(tenantId, hostUserId, meetingTypeId, startDate, endDate)

  if (!isAvailable) {
    throw new BadRequestError('Selected time slot is not available')
  }

  // ============================================
  // CRM Integration: Find or create contact
  // Use provided contactId if given, otherwise auto-match/create
  // ============================================
  let contactId: string | null = inputContactId || null
  let companyId: string | null = inputCompanyId || null
  const dealId: string | null = inputDealId || null

  // Only auto-match/create contact if not explicitly provided
  if (!contactId && guestInfo.guestEmail) {
    // Try to find existing contact by email
    const existingContact = await prisma.contact.findFirst({
      where: {
        tenantId,
        email: guestInfo.guestEmail,
        deletedAt: null,
      },
      select: { id: true, companyId: true },
    })

    if (existingContact) {
      contactId = existingContact.id
      // Auto-link to company if contact has one and no company was provided
      if (!companyId && existingContact.companyId) {
        companyId = existingContact.companyId
      }
      logger.info({ tenantId, contactId, companyId, email: guestInfo.guestEmail }, 'Found existing contact for booking')
    } else {
      // Create new contact from guest info
      // Parse guest name into first/last name
      const nameParts = guestInfo.guestName.trim().split(' ')
      const firstName = nameParts[0] || 'Unknown'
      const lastName = nameParts.slice(1).join(' ') || ''

      const newContact = await prisma.contact.create({
        data: {
          tenantId,
          firstName,
          lastName,
          email: guestInfo.guestEmail,
          phone: guestInfo.guestPhone || null,
          ownerId: hostUserId,
          createdBy: hostUserId,
          source: 'scheduler',
          lifecycleStage: 'lead',
          tags: ['scheduler-booking'],
        },
      })

      contactId = newContact.id
      logger.info({ tenantId, contactId, email: guestInfo.guestEmail }, 'Created new contact from booking')
    }
  }

  // ============================================
  // Generate secure tokens for guest self-service
  // ============================================
  const cancelToken = randomBytes(32).toString('hex')
  const rescheduleToken = randomBytes(32).toString('hex')

  // ============================================
  // Calculate pricing for paid appointments
  // ============================================
  const pricingData = {
    bookingMode: meetingType.bookingMode as BookingMode,
    calculatedPrice: null as Prisma.Decimal | null,
    depositAmount: null as Prisma.Decimal | null,
    currency: 'ZAR',
    paymentStatus: 'not_required' as PaymentStatus,
    numberOfAttendees: numberOfAttendees,
    attendeeDetails: attendeeDetails as Prisma.InputJsonValue | undefined,
    actualDuration: (meetingType.allowCustomDuration ? actualDuration : null) as number | null,
    productVariableValues: productVariableValues as Prisma.InputJsonValue | undefined,
  }

  if (meetingType.bookingMode === 'appointment' && meetingType.product) {
    // Calculate price using rate calculator
    const priceResult = await calculateBookingPrice(tenantId, meetingTypeId, {
      numberOfAttendees,
      duration: bookingDuration,
      productVariableValues: productVariableValues ?? undefined,
    })

    pricingData.calculatedPrice = new Prisma.Decimal(priceResult.calculatedPrice)
    pricingData.depositAmount = priceResult.depositAmount ? new Prisma.Decimal(priceResult.depositAmount) : null
    pricingData.currency = priceResult.currency

    // Set initial payment status
    if (!meetingType.paymentRequired) {
      pricingData.paymentStatus = 'not_required'
    } else if (meetingType.allowPayLater) {
      pricingData.paymentStatus = 'pending'
    } else {
      // Payment required and no pay-later option
      pricingData.paymentStatus = 'pending'
    }
  }

  // ============================================
  // Create booking with entity links and tokens
  // ============================================
  let booking = await prisma.booking.create({
    data: {
      tenantId,
      meetingTypeId,
      hostUserId,
      // Entity links
      contactId,
      companyId,
      dealId,
      startTime: startDate,
      endTime: endDate,
      timezone,
      ...guestInfo,
      status: 'confirmed',
      cancelToken,
      rescheduleToken,
      // Paid appointments data
      bookingMode: pricingData.bookingMode,
      calculatedPrice: pricingData.calculatedPrice,
      depositAmount: pricingData.depositAmount,
      currency: pricingData.currency,
      paymentStatus: pricingData.paymentStatus,
      numberOfAttendees: pricingData.numberOfAttendees,
      attendeeDetails: pricingData.attendeeDetails,
      actualDuration: pricingData.actualDuration,
      productVariableValues: pricingData.productVariableValues,
    },
    include: {
      meetingType: true,
      contact: { select: { id: true, firstName: true, lastName: true, email: true } },

      deal: { select: { id: true, name: true, value: true } },
    },
  })

  // ============================================
  // Calendar & Video Integrations
  // ============================================
  let meetingLink = booking.meetingLink
  let googleEventId: string | null = null
  let zoomMeetingId: string | null = null

  // Create Zoom meeting if meeting type is 'zoom' or 'video' and user has Zoom connected
  if (meetingType.locationType === 'video' || meetingType.locationType === 'zoom') {
    const zoomMeeting = await zoomService.createMeetingForBooking(hostUserId, {
      topic: `${meetingType.name} with ${guestInfo.guestName}`,
      startTime: startDate,
      duration: meetingType.duration,
      timezone: timezone || 'Africa/Johannesburg',
      agenda: guestInfo.guestNotes || undefined,
    })

    if (zoomMeeting) {
      meetingLink = zoomMeeting.joinUrl
      zoomMeetingId = zoomMeeting.meetingId
    }
  }

  // Create Google Calendar event (if connected and enabled)
  const generateGoogleMeet = meetingType.locationType === 'google_meet' && !meetingLink
  const calendarEvent = await googleCalendarService.createEventForBooking(hostUserId, {
    summary: `${meetingType.name} with ${guestInfo.guestName}`,
    description: `Booked via Zorah CRM Scheduler\n\nGuest: ${guestInfo.guestName}\nEmail: ${guestInfo.guestEmail}${guestInfo.guestNotes ? `\n\nNotes: ${guestInfo.guestNotes}` : ''}`,
    start: startDate,
    end: endDate,
    attendees: [{ email: guestInfo.guestEmail, displayName: guestInfo.guestName }],
    location: meetingLink || meetingType.locationDetails || undefined,
    generateMeetLink: generateGoogleMeet,
  })

  if (calendarEvent) {
    googleEventId = calendarEvent.eventId
    // Use Google Meet link if generated and no other meeting link exists
    if (calendarEvent.meetLink && !meetingLink) {
      meetingLink = calendarEvent.meetLink
    }
  }

  // Update booking with external IDs and meeting link
  if (googleEventId || zoomMeetingId || meetingLink !== booking.meetingLink) {
    booking = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        googleEventId,
        zoomMeetingId,
        meetingLink,
      },
      include: {
        meetingType: true,
        contact: { select: { id: true, firstName: true, lastName: true, email: true } },

        deal: { select: { id: true, name: true, value: true } },
      },
    })
  }

  // ============================================
  // CRM Integration: Create Activity for meeting
  // Include linked company and deal if available
  // ============================================
  if (contactId || companyId || dealId) {
    const locationText =
      meetingType.locationType === 'video'
        ? 'Video Call'
        : meetingType.locationType === 'phone'
          ? 'Phone Call'
          : meetingType.locationDetails || 'In Person'

    await prisma.activity.create({
      data: {
        tenantId,
        type: 'meeting',
        subject: `${meetingType.name} with ${guestInfo.guestName}`,
        description: `Meeting booked via scheduler. Guest: ${guestInfo.guestName} (${guestInfo.guestEmail})${guestInfo.guestNotes ? `\n\nNotes: ${guestInfo.guestNotes}` : ''}`,
        meetingStartTime: startDate,
        meetingEndTime: endDate,
        meetingLocation: locationText,
        meetingLink: meetingType.locationDetails || null,
        meetingStatus: 'scheduled',
        contactId,
        companyId,
        dealId,
        ownerId: hostUserId,
        createdBy: hostUserId,
      },
    })

    logger.info(
      { tenantId, bookingId: booking.id, contactId, companyId, dealId },
      'Created meeting activity for booking'
    )
  }

  // ============================================
  // Send confirmation email to guest
  // ============================================
  // Get host user info and tenant info for email
  const [hostUser, tenant] = await Promise.all([
    prisma.user.findUnique({
      where: { id: hostUserId },
      select: { firstName: true, lastName: true },
    }),
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true },
    }),
  ])

  const hostName = hostUser ? `${hostUser.firstName} ${hostUser.lastName}`.trim() : 'Team Member'
  const organizationName = tenant?.name || 'Our Organization'

  // Format date and time for email
  const meetingDate = startDate.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const meetingTime = startDate.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })

  const locationText =
    meetingType.locationType === 'video'
      ? 'Video Call'
      : meetingType.locationType === 'phone'
        ? 'Phone Call'
        : meetingType.locationDetails || 'In Person'

  // Build cancel/reschedule URLs for guest self-service
  const frontendUrl = env.FRONTEND_URL
  const cancelUrl = `${frontendUrl}/booking/cancel/${cancelToken}`
  const rescheduleUrl = `${frontendUrl}/booking/reschedule/${rescheduleToken}`

  systemEmailService
    .sendBookingConfirmation({
      to: guestInfo.guestEmail,
      tenantId,
      guestName: guestInfo.guestName,
      hostName,
      meetingName: meetingType.name,
      meetingDate,
      meetingTime,
      meetingDuration: meetingType.duration,
      meetingLocation: locationText,
      meetingLink:
        meetingLink || (meetingType.locationType === 'video' ? meetingType.locationDetails || undefined : undefined),
      organizationName,
      timezone: timezone || 'Africa/Johannesburg',
      cancelUrl,
      rescheduleUrl,
    })
    .catch((err) => {
      logger.error({ bookingId: booking.id, error: err }, 'Failed to send booking confirmation email to guest')
    })

  // ============================================
  // Notify host user (in-app notification)
  // ============================================
  notificationDispatcher
    .dispatch({
      type: 'meeting_booked',
      tenantId,
      userId: hostUserId,
      title: 'New Meeting Booked',
      message: `${guestInfo.guestName} booked a ${meetingType.name}`,
      link: '/scheduler',
      metadata: {
        bookingId: booking.id,
        guestName: guestInfo.guestName,
        guestEmail: guestInfo.guestEmail,
        meetingTypeName: meetingType.name,
        startTime: startDate.toISOString(),
      },
    })
    .catch((err) => {
      logger.error({ bookingId: booking.id, error: err }, 'Failed to dispatch meeting booked notification')
    })

  return booking
}

export async function getBooking(tenantId: string, id: string) {
  const booking = await prisma.booking.findFirst({
    where: { id, tenantId },
    include: {
      meetingType: true,
    },
  })

  if (!booking) {
    throw new NotFoundError('Booking not found')
  }

  return booking
}

export async function listBookings(tenantId: string, userId: string, query: ListBookingsQuery) {
  const { page, limit, status, meetingTypeId, startDate, endDate, guestEmail } = query
  const skip = (page - 1) * limit

  const where: Record<string, unknown> = {
    tenantId,
    hostUserId: userId,
    ...(status && { status }),
    ...(meetingTypeId && { meetingTypeId }),
    ...(guestEmail && { guestEmail }),
  }

  if (startDate || endDate) {
    where.startTime = {}
    if (startDate) (where.startTime as Record<string, unknown>).gte = new Date(startDate)
    if (endDate) (where.startTime as Record<string, unknown>).lte = new Date(endDate)
  }

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy: { startTime: 'asc' },
      include: {
        meetingType: true,
      },
    }),
    prisma.booking.count({ where }),
  ])

  return {
    bookings,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

/**
 * Get bookings for calendar view with contact details.
 * Optimized for calendar display - no pagination, includes contact info.
 */
export async function getCalendarBookings(
  tenantId: string,
  userId: string,
  startDate: string,
  endDate: string,
  status?: string
) {
  const where: Record<string, unknown> = {
    tenantId,
    hostUserId: userId,
    startTime: {
      gte: new Date(startDate),
      lte: new Date(endDate),
    },
    ...(status && { status }),
  }

  const bookings = await prisma.booking.findMany({
    where,
    orderBy: { startTime: 'asc' },
    include: {
      meetingType: true,
      contact: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
        },
      },
    },
  })

  return { bookings }
}

export async function updateBooking(tenantId: string, id: string, input: UpdateBookingInput) {
  const existing = await prisma.booking.findFirst({
    where: { id, tenantId },
  })

  if (!existing) {
    throw new NotFoundError('Booking not found')
  }

  // If updating start time, recalculate end time
  const updateData: Record<string, unknown> = { ...input }
  if (input.startTime) {
    const meetingType = await prisma.meetingType.findUnique({
      where: { id: existing.meetingTypeId },
    })
    if (meetingType) {
      const startDate = new Date(input.startTime)
      updateData.endTime = new Date(startDate.getTime() + meetingType.duration * 60000)
    }
  }

  const booking = await prisma.booking.update({
    where: { id },
    data: updateData,
    include: {
      meetingType: true,
    },
  })

  return booking
}

/**
 * Perform cleanup tasks after a booking is cancelled.
 * This includes:
 * - Deleting external calendar events (Google Calendar)
 * - Deleting video meeting rooms (Zoom)
 * - Sending email notifications
 * - Creating in-app notifications
 * - Updating CRM activity records
 */
async function performBookingCancellationCleanup(
  booking: {
    id: string
    tenantId: string
    hostUserId: string
    startTime: Date
    guestName: string
    guestEmail: string
    timezone: string
    contactId: string | null
    googleEventId: string | null
    zoomMeetingId: string | null
    meetingType: { name: string }
  },
  options: {
    cancelledBy: 'host' | 'guest'
    cancellationReason?: string
  }
): Promise<void> {
  // 1. Delete Google Calendar event if exists
  if (booking.googleEventId) {
    googleCalendarService.deleteEventForBooking(booking.hostUserId, booking.googleEventId)
  }

  // 2. Delete Zoom meeting if exists
  if (booking.zoomMeetingId) {
    zoomService.deleteMeetingForBooking(booking.hostUserId, booking.zoomMeetingId)
  }

  // 3. Get tenant and host info for notifications
  const [tenant, hostUser] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: booking.tenantId },
      select: { name: true },
    }),
    prisma.user.findUnique({
      where: { id: booking.hostUserId },
      select: { firstName: true, lastName: true, email: true },
    }),
  ])

  const hostName = hostUser ? `${hostUser.firstName} ${hostUser.lastName}`.trim() : 'Team Member'
  const organizationName = tenant?.name || 'Organization'

  // 4. Format date/time for emails
  const meetingDate = new Date(booking.startTime).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const meetingTime = new Date(booking.startTime).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })

  // 5. Send cancellation email to guest
  systemEmailService
    .sendBookingCancelledGuest({
      to: booking.guestEmail,
      tenantId: booking.tenantId,
      guestName: booking.guestName,
      hostName,
      meetingName: booking.meetingType.name,
      meetingDate,
      meetingTime,
      organizationName,
      timezone: booking.timezone || 'Africa/Johannesburg',
    })
    .catch((err) => {
      logger.error({ bookingId: booking.id, error: err }, 'Failed to send cancellation email to guest')
    })

  // 6. If cancelled by guest, notify host via email and in-app notification
  if (options.cancelledBy === 'guest' && hostUser?.email) {
    systemEmailService
      .sendBookingCancelledHost({
        to: hostUser.email,
        tenantId: booking.tenantId,
        hostName,
        guestName: booking.guestName,
        guestEmail: booking.guestEmail,
        meetingName: booking.meetingType.name,
        meetingDate,
        meetingTime,
        cancellationReason: options.cancellationReason,
      })
      .catch((err) => {
        logger.error({ bookingId: booking.id, error: err }, 'Failed to send cancellation notification to host')
      })

    // Create in-app notification for host
    notificationDispatcher
      .dispatch({
        type: 'meeting_cancelled',
        tenantId: booking.tenantId,
        userId: booking.hostUserId,
        title: 'Meeting Cancelled',
        message: `${booking.guestName} has cancelled their ${booking.meetingType.name} meeting scheduled for ${meetingDate} at ${meetingTime}.`,
        link: '/scheduler',
        metadata: { bookingId: booking.id },
      })
      .catch((err) => {
        logger.error({ bookingId: booking.id, error: err }, 'Failed to create cancellation notification')
      })
  }

  // 7. Update related CRM activity if exists
  if (booking.contactId) {
    await prisma.activity.updateMany({
      where: {
        tenantId: booking.tenantId,
        contactId: booking.contactId,
        type: 'meeting',
        meetingStartTime: booking.startTime,
        meetingStatus: 'scheduled',
      },
      data: {
        meetingStatus: 'cancelled',
      },
    })
  }

  // 8. Log the cancellation
  logger.info(
    {
      bookingId: booking.id,
      cancelledBy: options.cancelledBy,
      guestEmail: booking.guestEmail,
      reason: options.cancellationReason,
    },
    `Booking cancelled by ${options.cancelledBy}`
  )
}

export async function cancelBooking(tenantId: string, id: string, input: CancelBookingInput) {
  const existing = await prisma.booking.findFirst({
    where: { id, tenantId },
  })

  if (!existing) {
    throw new NotFoundError('Booking not found')
  }

  if (existing.status === 'cancelled') {
    throw new BadRequestError('Booking is already cancelled')
  }

  const booking = await prisma.booking.update({
    where: { id },
    data: {
      status: 'cancelled',
      cancelledAt: new Date(),
      cancelledBy: input.cancelledBy,
      cancellationReason: input.cancellationReason,
      // Clear tokens so they can't be used after cancellation
      cancelToken: null,
      rescheduleToken: null,
    },
    include: {
      meetingType: {
        select: { name: true },
      },
    },
  })

  // Perform cleanup (emails, calendar, notifications, etc.)
  await performBookingCancellationCleanup(
    {
      id: booking.id,
      tenantId: booking.tenantId,
      hostUserId: booking.hostUserId,
      startTime: booking.startTime,
      guestName: booking.guestName,
      guestEmail: booking.guestEmail,
      timezone: booking.timezone,
      contactId: booking.contactId,
      googleEventId: booking.googleEventId,
      zoomMeetingId: booking.zoomMeetingId,
      meetingType: booking.meetingType,
    },
    {
      cancelledBy: input.cancelledBy || 'host',
      cancellationReason: input.cancellationReason,
    }
  )

  return booking
}

// ============================================
// Available Slots Service
// ============================================

export async function getAvailableSlots(
  tenantId: string,
  userId: string,
  meetingTypeId: string,
  date: string,
  timezone: string = 'Africa/Johannesburg',
  customDuration?: number // Optional custom duration override
) {
  // Get meeting type
  const meetingType = await prisma.meetingType.findFirst({
    where: { id: meetingTypeId, tenantId, userId, isActive: true },
  })

  if (!meetingType) {
    throw new NotFoundError('Meeting type not found')
  }

  // Validate requested date is within maxAdvance days
  const requestedDate = new Date(date)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  requestedDate.setHours(0, 0, 0, 0)

  const daysDiff = Math.floor((requestedDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

  if (daysDiff > meetingType.maxAdvance) {
    // Return empty slots for dates beyond maxAdvance (consistent with other validation)
    return { slots: [], meetingType }
  }

  // Determine which duration to use for slot generation
  // If customDuration is provided and meeting type allows custom duration, validate and use it
  let slotDuration = meetingType.duration
  if (customDuration && meetingType.allowCustomDuration) {
    // Validate the custom duration is one of the allowed options
    const durationOptions = meetingType.durationOptions as { duration: number; label: string }[] | null
    if (durationOptions && durationOptions.length > 0) {
      const isValidDuration = durationOptions.some((opt) => opt.duration === customDuration)
      if (isValidDuration) {
        slotDuration = customDuration
      }
    }
  }

  // Parse the date and get day of week IN THE USER'S TIMEZONE
  // This is critical: "2025-01-15" means Wednesday in one timezone but could be
  // Tuesday or Thursday in another due to UTC offset
  const dayOfWeek = getDayOfWeekInTimezone(date, timezone) as '0' | '1' | '2' | '3' | '4' | '5' | '6'

  // Get user's base availability
  const userAvailability = await getAvailability(tenantId, userId)
  const schedule = userAvailability.schedule as WeeklySchedule

  // Use meeting type override if set, otherwise use base availability
  const meetingTypeOverride = meetingType.availabilityOverride as WeeklySchedule | null
  const dayWindows: TimeWindow[] = meetingTypeOverride?.[dayOfWeek] ?? schedule[dayOfWeek] ?? []

  // No availability windows for this day
  if (dayWindows.length === 0) {
    return { slots: [], meetingType }
  }

  // Get existing bookings for this day IN THE USER'S TIMEZONE
  // This ensures we query bookings that fall within the user's local day
  // Example: For "2025-01-15" in Africa/Johannesburg (UTC+2):
  // - dayStart = 2025-01-14T22:00:00Z (midnight SAST in UTC)
  // - dayEnd = 2025-01-15T21:59:59Z (end of day SAST in UTC)
  const dayStart = getDayStartInTimezone(date, timezone)
  const dayEnd = getDayEndInTimezone(date, timezone)

  const existingBookings = await prisma.booking.findMany({
    where: {
      tenantId,
      hostUserId: userId,
      status: { in: ['pending', 'confirmed'] },
      startTime: { gte: dayStart, lte: dayEnd },
    },
    select: { startTime: true, endTime: true },
  })

  // Get Google Calendar busy times (if connected)
  const googleBusyTimes = await googleCalendarService.getUserBusyTimes(userId, dayStart, dayEnd)

  // Include buffers in blocked ranges
  const blockedRanges = [
    ...existingBookings.map((b) => ({
      start: new Date(new Date(b.startTime).getTime() - meetingType.bufferBefore * 60000),
      end: new Date(new Date(b.endTime).getTime() + meetingType.bufferAfter * 60000),
    })),
    ...googleBusyTimes,
  ]

  // Generate slots from ALL availability windows
  const slots: { startTime: string; endTime: string }[] = []
  const slotInterval = meetingType.slotInterval || 15

  // Check minimum notice
  const minNoticeTime = new Date()
  minNoticeTime.setMinutes(minNoticeTime.getMinutes() + meetingType.minNotice)

  // Process each availability window IN THE USER'S TIMEZONE
  // Availability like "09:00-17:00" means 9am-5pm in the user's local timezone
  for (const window of dayWindows) {
    // Convert local time windows to UTC Date objects
    // Example: "09:00" in Africa/Johannesburg = 07:00 UTC
    const windowStart = getTimeInTimezone(date, window.start, timezone)
    const windowEnd = getTimeInTimezone(date, window.end, timezone)

    let currentSlot = new Date(windowStart)

    while (currentSlot < windowEnd) {
      const slotEnd = new Date(currentSlot.getTime() + slotDuration * 60000)

      // Check if slot fits within this window
      if (slotEnd > windowEnd) break

      // Check minimum notice
      if (currentSlot >= minNoticeTime) {
        // Calculate buffer zone for this slot
        const bufferStart = new Date(currentSlot.getTime() - meetingType.bufferBefore * 60000)
        const bufferEnd = new Date(slotEnd.getTime() + meetingType.bufferAfter * 60000)

        // Check for conflicts with blocked ranges (including buffers)
        const hasConflict = blockedRanges.some((blocked) => bufferStart < blocked.end && bufferEnd > blocked.start)

        if (!hasConflict) {
          slots.push({
            startTime: currentSlot.toISOString(),
            endTime: slotEnd.toISOString(),
          })
        }
      }

      // Move to next slot based on interval
      currentSlot = new Date(currentSlot.getTime() + slotInterval * 60000)
    }
  }

  return { slots, meetingType }
}

async function checkSlotAvailability(
  tenantId: string,
  userId: string,
  meetingTypeId: string,
  startTime: Date,
  endTime: Date
): Promise<boolean> {
  // Check for overlapping bookings
  const overlapping = await prisma.booking.findFirst({
    where: {
      tenantId,
      hostUserId: userId,
      status: { in: ['pending', 'confirmed'] },
      OR: [
        {
          startTime: { lte: startTime },
          endTime: { gt: startTime },
        },
        {
          startTime: { lt: endTime },
          endTime: { gte: endTime },
        },
        {
          startTime: { gte: startTime },
          endTime: { lte: endTime },
        },
      ],
    },
  })

  return !overlapping
}

// ============================================
// Public Booking Page Services
// ============================================

/**
 * Get tenant info and all active meeting types for the public booking landing page.
 * Route: GET /scheduler/public/:tenantSlug
 */
export async function getPublicTenantBookingPage(tenantSlug: string) {
  // Find tenant by slug
  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      branding: true,
    },
  })

  if (!tenant) {
    throw new NotFoundError('Organization not found')
  }

  // Get all active meeting types for this tenant with host info
  const meetingTypes = await prisma.meetingType.findMany({
    where: {
      tenantId: tenant.id,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      duration: true,
      color: true,
      locationType: true,
      userId: true,
    },
    orderBy: { createdAt: 'asc' },
  })

  // Get unique host user IDs and fetch their names
  const userIds = [...new Set(meetingTypes.map((mt) => mt.userId))]
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, firstName: true, lastName: true },
  })

  // Also fetch user availabilities for brandColor
  const userAvailabilities = await prisma.userAvailability.findMany({
    where: {
      tenantId: tenant.id,
      userId: { in: userIds },
    },
    select: { userId: true, brandColor: true, backgroundTheme: true },
  })

  const userMap = new Map(users.map((u) => [u.id, `${u.firstName} ${u.lastName}`.trim()]))
  const brandColorMap = new Map(userAvailabilities.map((ua) => [ua.userId, ua.brandColor]))
  const backgroundThemeMap = new Map(userAvailabilities.map((ua) => [ua.userId, ua.backgroundTheme]))

  // Map meeting types with host names and brandColor (without exposing userId)
  const publicMeetingTypes = meetingTypes.map((mt) => ({
    id: mt.id,
    name: mt.name,
    slug: mt.slug,
    description: mt.description,
    duration: mt.duration,
    color: mt.color,
    locationType: mt.locationType,
    hostName: userMap.get(mt.userId) || 'Team Member',
    hostBrandColor: brandColorMap.get(mt.userId) ?? '#3da44a',
    hostBackgroundTheme: backgroundThemeMap.get(mt.userId) ?? 'light',
  }))

  return {
    tenant: {
      name: tenant.name,
      slug: tenant.slug,
      branding: tenant.branding,
    },
    meetingTypes: publicMeetingTypes,
  }
}

/**
 * Internal helper to get meeting type with all needed data for booking operations.
 * Returns full data including userId for internal use.
 */
async function getPublicMeetingTypeInternal(tenantSlug: string, meetingSlug: string) {
  // Find tenant by slug
  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      branding: true,
    },
  })

  if (!tenant) {
    throw new NotFoundError('Organization not found')
  }

  // Find meeting type by slug
  const meetingType = await prisma.meetingType.findFirst({
    where: {
      tenantId: tenant.id,
      slug: meetingSlug,
      isActive: true,
    },
  })

  if (!meetingType) {
    throw new NotFoundError('Meeting type not found')
  }

  // Get host user info (only public-safe fields)
  const hostUser = await prisma.user.findUnique({
    where: { id: meetingType.userId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  })

  // Get host's user availability for brandColor and backgroundTheme
  const userAvailability = await prisma.userAvailability.findFirst({
    where: {
      tenantId: tenant.id,
      userId: meetingType.userId,
    },
    select: {
      brandColor: true,
      backgroundTheme: true,
    },
  })

  return { tenant, meetingType, hostUser, userAvailability }
}

/**
 * Get public meeting type info for the booking page.
 * Only exposes public-safe data to guests.
 */
export async function getPublicMeetingType(tenantSlug: string, meetingSlug: string) {
  const { tenant, meetingType, hostUser, userAvailability } = await getPublicMeetingTypeInternal(
    tenantSlug,
    meetingSlug
  )

  return {
    tenant: {
      name: tenant.name,
      slug: tenant.slug,
      branding: tenant.branding,
    },
    meetingType: {
      id: meetingType.id,
      name: meetingType.name,
      slug: meetingType.slug,
      description: meetingType.description,
      duration: meetingType.duration,
      color: meetingType.color,
      locationType: meetingType.locationType,
      locationDetails: meetingType.locationDetails,
      // Custom duration fields
      allowCustomDuration: meetingType.allowCustomDuration,
      durationOptions: meetingType.durationOptions as { duration: number; label: string }[] | null,
      // Attendee fields
      minAttendees: meetingType.minAttendees,
      maxAttendees: meetingType.maxAttendees,
      // Paid appointment mode
      bookingMode: meetingType.bookingMode,
      // Whether a product is linked for pricing (determines if price preview should be shown)
      hasProduct: !!meetingType.productId,
      // Booking constraints (exposed for frontend date picker)
      maxAdvance: meetingType.maxAdvance,
    },
    host: hostUser
      ? {
          name: `${hostUser.firstName} ${hostUser.lastName}`.trim(),
          // User's brand color for styling the booking page
          brandColor: userAvailability?.brandColor ?? '#3da44a',
          // User's background theme for the booking page
          backgroundTheme: userAvailability?.backgroundTheme ?? 'light',
        }
      : null,
  }
}

export async function createPublicBooking(tenantSlug: string, meetingSlug: string, input: PublicBookingInput) {
  // Get the meeting type with internal data
  const { tenant, meetingType } = await getPublicMeetingTypeInternal(tenantSlug, meetingSlug)

  // Create the booking - add meetingTypeId from the resolved meeting type
  return createBooking(tenant.id, meetingType.userId, {
    ...input,
    meetingTypeId: meetingType.id,
  })
}

export async function getPublicAvailableSlots(
  tenantSlug: string,
  meetingSlug: string,
  date: string,
  timezone: string = 'Africa/Johannesburg',
  duration?: number // Optional custom duration for slot generation
) {
  const { tenant, meetingType } = await getPublicMeetingTypeInternal(tenantSlug, meetingSlug)

  return getAvailableSlots(tenant.id, meetingType.userId, meetingType.id, date, timezone, duration)
}

// ============================================
// Guest Self-Service Cancel/Reschedule Services
// ============================================

/**
 * Get booking details by cancel token (for public cancel page)
 */
export async function getBookingByCancelToken(token: string) {
  const booking = await prisma.booking.findFirst({
    where: { cancelToken: token },
    include: {
      meetingType: {
        select: {
          name: true,
          duration: true,
          locationType: true,
          locationDetails: true,
          slug: true,
        },
      },
    },
  })

  if (!booking) {
    throw new NotFoundError('Booking not found or link has expired')
  }

  if (booking.status === 'cancelled') {
    throw new BadRequestError('This booking has already been cancelled')
  }

  // Get tenant, host info, and user availability for brandColor and backgroundTheme
  const [tenant, hostUser, userAvailability] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: booking.tenantId },
      select: { name: true, slug: true, branding: true },
    }),
    prisma.user.findUnique({
      where: { id: booking.hostUserId },
      select: { firstName: true, lastName: true, email: true },
    }),
    prisma.userAvailability.findFirst({
      where: {
        tenantId: booking.tenantId,
        userId: booking.hostUserId,
      },
      select: { brandColor: true, backgroundTheme: true },
    }),
  ])

  return {
    booking: {
      id: booking.id,
      startTime: booking.startTime,
      endTime: booking.endTime,
      timezone: booking.timezone,
      guestName: booking.guestName,
      guestEmail: booking.guestEmail,
      status: booking.status,
      meetingType: booking.meetingType,
    },
    tenant: tenant
      ? {
          name: tenant.name,
          slug: tenant.slug,
          branding: tenant.branding,
        }
      : null,
    host: hostUser
      ? {
          name: `${hostUser.firstName} ${hostUser.lastName}`.trim(),
          brandColor: userAvailability?.brandColor ?? '#3da44a',
          backgroundTheme: userAvailability?.backgroundTheme ?? 'light',
        }
      : null,
  }
}

/**
 * Cancel booking using cancel token (public, unauthenticated)
 */
export async function cancelBookingByToken(token: string, reason?: string) {
  const booking = await prisma.booking.findFirst({
    where: { cancelToken: token },
    include: {
      meetingType: {
        select: {
          name: true,
          duration: true,
        },
      },
    },
  })

  if (!booking) {
    throw new NotFoundError('Booking not found or link has expired')
  }

  if (booking.status === 'cancelled') {
    throw new BadRequestError('This booking has already been cancelled')
  }

  // Check if meeting is in the past
  if (new Date(booking.startTime) < new Date()) {
    throw new BadRequestError('Cannot cancel a meeting that has already occurred')
  }

  // Cancel the booking
  const updatedBooking = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      status: 'cancelled',
      cancelledAt: new Date(),
      cancelledBy: 'guest',
      cancellationReason: reason,
      // Clear tokens so they can't be reused
      cancelToken: null,
      rescheduleToken: null,
    },
  })

  // ============================================
  // Clean up external calendar/video integrations
  // ============================================
  if (booking.googleEventId) {
    googleCalendarService.deleteEventForBooking(booking.hostUserId, booking.googleEventId)
  }
  if (booking.zoomMeetingId) {
    zoomService.deleteMeetingForBooking(booking.hostUserId, booking.zoomMeetingId)
  }

  // Get tenant, host info for notifications
  const [tenant, hostUser] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: booking.tenantId },
      select: { name: true },
    }),
    prisma.user.findUnique({
      where: { id: booking.hostUserId },
      select: { firstName: true, lastName: true, email: true },
    }),
  ])

  const hostName = hostUser ? `${hostUser.firstName} ${hostUser.lastName}`.trim() : 'Team Member'
  const organizationName = tenant?.name || 'Organization'

  // Format date/time for emails
  const meetingDate = new Date(booking.startTime).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const meetingTime = new Date(booking.startTime).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })

  // Send cancellation confirmation to guest
  systemEmailService
    .sendBookingCancelledGuest({
      to: booking.guestEmail,
      tenantId: booking.tenantId,
      guestName: booking.guestName,
      hostName,
      meetingName: booking.meetingType.name,
      meetingDate,
      meetingTime,
      organizationName,
      timezone: booking.timezone || 'Africa/Johannesburg',
    })
    .catch((err) => {
      logger.error({ bookingId: booking.id, error: err }, 'Failed to send cancellation email to guest')
    })

  // Send cancellation notification to host
  if (hostUser?.email) {
    systemEmailService
      .sendBookingCancelledHost({
        to: hostUser.email,
        tenantId: booking.tenantId,
        hostName,
        guestName: booking.guestName,
        guestEmail: booking.guestEmail,
        meetingName: booking.meetingType.name,
        meetingDate,
        meetingTime,
        cancellationReason: reason,
      })
      .catch((err) => {
        logger.error({ bookingId: booking.id, error: err }, 'Failed to send cancellation notification to host')
      })

    // Also send in-app notification to host
    notificationsService
      .create({
        tenantId: booking.tenantId,
        userId: booking.hostUserId,
        type: 'meeting_cancelled',
        title: 'Meeting Cancelled',
        message: `${booking.guestName} has cancelled their ${booking.meetingType.name} meeting scheduled for ${meetingDate} at ${meetingTime}.`,
        link: '/scheduler',
        metadata: { bookingId: booking.id },
      })
      .catch((err) => {
        logger.error({ bookingId: booking.id, error: err }, 'Failed to create cancellation notification')
      })
  }

  // Update related CRM activity if exists
  if (booking.contactId) {
    await prisma.activity.updateMany({
      where: {
        tenantId: booking.tenantId,
        contactId: booking.contactId,
        type: 'meeting',
        meetingStartTime: booking.startTime,
        meetingStatus: 'scheduled',
      },
      data: {
        meetingStatus: 'cancelled',
      },
    })
  }

  logger.info(
    { bookingId: booking.id, guestEmail: booking.guestEmail, reason },
    'Booking cancelled by guest via self-service'
  )

  return updatedBooking
}

/**
 * Get booking details by reschedule token (for public reschedule page)
 */
export async function getBookingByRescheduleToken(token: string) {
  const booking = await prisma.booking.findFirst({
    where: { rescheduleToken: token },
    include: {
      meetingType: {
        select: {
          id: true,
          name: true,
          slug: true,
          duration: true,
          locationType: true,
          locationDetails: true,
          bufferBefore: true,
          bufferAfter: true,
          minNotice: true,
        },
      },
    },
  })

  if (!booking) {
    throw new NotFoundError('Booking not found or link has expired')
  }

  if (booking.status === 'cancelled') {
    throw new BadRequestError('This booking has been cancelled and cannot be rescheduled')
  }

  // Get tenant, host info, and user availability for brandColor and backgroundTheme
  const [tenant, hostUser, userAvailability] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: booking.tenantId },
      select: { name: true, slug: true, branding: true },
    }),
    prisma.user.findUnique({
      where: { id: booking.hostUserId },
      select: { id: true, firstName: true, lastName: true },
    }),
    prisma.userAvailability.findFirst({
      where: {
        tenantId: booking.tenantId,
        userId: booking.hostUserId,
      },
      select: { brandColor: true, backgroundTheme: true },
    }),
  ])

  return {
    booking: {
      id: booking.id,
      startTime: booking.startTime,
      endTime: booking.endTime,
      timezone: booking.timezone,
      guestName: booking.guestName,
      guestEmail: booking.guestEmail,
      status: booking.status,
      meetingType: booking.meetingType,
    },
    tenant: tenant
      ? {
          name: tenant.name,
          slug: tenant.slug,
          branding: tenant.branding,
        }
      : null,
    host: hostUser
      ? {
          id: hostUser.id,
          name: `${hostUser.firstName} ${hostUser.lastName}`.trim(),
          brandColor: userAvailability?.brandColor ?? '#3da44a',
          backgroundTheme: userAvailability?.backgroundTheme ?? 'light',
        }
      : null,
    // Include tenantId and hostUserId for slot availability check
    _internal: {
      tenantId: booking.tenantId,
      hostUserId: booking.hostUserId,
      meetingTypeId: booking.meetingTypeId,
    },
  }
}

/**
 * Get available slots for rescheduling (uses reschedule token)
 */
export async function getRescheduleAvailableSlots(
  token: string,
  date: string,
  timezone: string = 'Africa/Johannesburg'
) {
  const bookingData = await getBookingByRescheduleToken(token)

  // Get available slots, excluding the current booking from conflict check
  const { slots, meetingType } = await getAvailableSlots(
    bookingData._internal.tenantId,
    bookingData._internal.hostUserId,
    bookingData._internal.meetingTypeId,
    date,
    timezone
  )

  return { slots, meetingType }
}

/**
 * Reschedule booking using reschedule token (public, unauthenticated)
 */
export async function rescheduleBookingByToken(token: string, newStartTime: string, timezone?: string) {
  const booking = await prisma.booking.findFirst({
    where: { rescheduleToken: token },
    include: {
      meetingType: {
        select: {
          name: true,
          duration: true,
          locationType: true,
          locationDetails: true,
          slug: true,
        },
      },
    },
  })

  if (!booking) {
    throw new NotFoundError('Booking not found or link has expired')
  }

  if (booking.status === 'cancelled') {
    throw new BadRequestError('This booking has been cancelled and cannot be rescheduled')
  }

  const oldStartTime = new Date(booking.startTime)
  const newStart = new Date(newStartTime)
  const newEnd = new Date(newStart.getTime() + booking.meetingType.duration * 60000)

  // Verify the new slot is available (excluding current booking)
  const overlapping = await prisma.booking.findFirst({
    where: {
      tenantId: booking.tenantId,
      hostUserId: booking.hostUserId,
      id: { not: booking.id }, // Exclude current booking
      status: { in: ['pending', 'confirmed'] },
      OR: [
        {
          startTime: { lte: newStart },
          endTime: { gt: newStart },
        },
        {
          startTime: { lt: newEnd },
          endTime: { gte: newEnd },
        },
        {
          startTime: { gte: newStart },
          endTime: { lte: newEnd },
        },
      ],
    },
  })

  if (overlapping) {
    throw new BadRequestError('The selected time slot is no longer available')
  }

  // Generate new tokens for the rescheduled booking
  const newCancelToken = randomBytes(32).toString('hex')
  const newRescheduleToken = randomBytes(32).toString('hex')

  // Update the booking
  const updatedBooking = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      startTime: newStart,
      endTime: newEnd,
      timezone: timezone || booking.timezone,
      cancelToken: newCancelToken,
      rescheduleToken: newRescheduleToken,
      // Clear reminder flags since time changed
      reminder24hSentAt: null,
      reminder1hSentAt: null,
    },
  })

  // ============================================
  // Update external calendar/video integrations
  // ============================================
  if (booking.googleEventId) {
    googleCalendarService.updateEventForBooking(booking.hostUserId, booking.googleEventId, newStart, newEnd)
  }
  if (booking.zoomMeetingId) {
    zoomService.updateMeetingForBooking(
      booking.hostUserId,
      booking.zoomMeetingId,
      newStart,
      booking.meetingType.duration
    )
  }

  // Get tenant and host info for emails
  const [tenant, hostUser] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: booking.tenantId },
      select: { name: true },
    }),
    prisma.user.findUnique({
      where: { id: booking.hostUserId },
      select: { firstName: true, lastName: true, email: true },
    }),
  ])

  const hostName = hostUser ? `${hostUser.firstName} ${hostUser.lastName}`.trim() : 'Team Member'
  const organizationName = tenant?.name || 'Organization'

  // Format dates for emails
  const oldMeetingDate = oldStartTime.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const oldMeetingTime = oldStartTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
  const newMeetingDate = newStart.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const newMeetingTime = newStart.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })

  const locationText =
    booking.meetingType.locationType === 'video'
      ? 'Video Call'
      : booking.meetingType.locationType === 'phone'
        ? 'Phone Call'
        : booking.meetingType.locationDetails || 'In Person'

  // Build new cancel/reschedule URLs
  const frontendUrl = env.FRONTEND_URL
  const cancelUrl = `${frontendUrl}/booking/cancel/${newCancelToken}`
  const rescheduleUrl = `${frontendUrl}/booking/reschedule/${newRescheduleToken}`

  // Send rescheduled confirmation to guest
  systemEmailService
    .sendBookingRescheduled({
      to: booking.guestEmail,
      tenantId: booking.tenantId,
      guestName: booking.guestName,
      hostName,
      meetingName: booking.meetingType.name,
      oldMeetingDate,
      oldMeetingTime,
      newMeetingDate,
      newMeetingTime,
      meetingDuration: booking.meetingType.duration,
      meetingLocation: locationText,
      meetingLink:
        booking.meetingType.locationType === 'video' ? booking.meetingType.locationDetails || undefined : undefined,
      organizationName,
      timezone: timezone || booking.timezone || 'Africa/Johannesburg',
      cancelUrl,
      rescheduleUrl,
    })
    .catch((err) => {
      logger.error({ bookingId: booking.id, error: err }, 'Failed to send reschedule email to guest')
    })

  // Notify host via in-app notification
  notificationsService
    .create({
      tenantId: booking.tenantId,
      userId: booking.hostUserId,
      type: 'meeting_rescheduled',
      title: 'Meeting Rescheduled',
      message: `${booking.guestName} has rescheduled their ${booking.meetingType.name} meeting from ${oldMeetingDate} to ${newMeetingDate} at ${newMeetingTime}.`,
      link: '/scheduler',
      metadata: { bookingId: booking.id },
    })
    .catch((err) => {
      logger.error({ bookingId: booking.id, error: err }, 'Failed to create reschedule notification')
    })

  // Update related CRM activity if exists
  if (booking.contactId) {
    await prisma.activity.updateMany({
      where: {
        tenantId: booking.tenantId,
        contactId: booking.contactId,
        type: 'meeting',
        meetingStartTime: oldStartTime,
        meetingStatus: 'scheduled',
      },
      data: {
        meetingStartTime: newStart,
        meetingEndTime: newEnd,
      },
    })
  }

  logger.info(
    { bookingId: booking.id, oldStartTime, newStartTime: newStart, guestEmail: booking.guestEmail },
    'Booking rescheduled by guest via self-service'
  )

  return updatedBooking
}

// ============================================
// Paid Appointments - Price Calculation
// ============================================

/**
 * Product includes for price calculation
 */
const productIncludes = {
  variables: {
    orderBy: { displayOrder: 'asc' as const },
  },
}

/**
 * Calculate booking price for a paid appointment.
 * Uses the linked product's pricing engine.
 */
export async function calculateBookingPrice(
  tenantId: string,
  meetingTypeId: string,
  input: CalculateBookingPriceInput
): Promise<{
  calculatedPrice: number
  depositAmount: number | null
  currency: string
  breakdown: Record<string, unknown>
  productName: string | null
}> {
  // Get meeting type with product
  const meetingType = await prisma.meetingType.findFirst({
    where: { id: meetingTypeId, tenantId, isActive: true },
    include: {
      product: {
        include: productIncludes,
      },
    },
  })

  if (!meetingType) {
    throw new NotFoundError('Meeting type not found')
  }

  // Free meeting - no pricing
  if (meetingType.bookingMode === 'meeting' || !meetingType.product) {
    return {
      calculatedPrice: 0,
      depositAmount: null,
      currency: 'ZAR',
      breakdown: {},
      productName: null,
    }
  }

  const product = meetingType.product

  // Build variable values map for calculation
  const variableValuesMap: Record<string, unknown> = {
    ...input.productVariableValues,
  }

  // If per-attendee variable is configured, add it
  if (meetingType.perAttendeeVariable && input.numberOfAttendees > 1) {
    variableValuesMap[meetingType.perAttendeeVariable] = input.numberOfAttendees
  }

  // Convert to VariableValue[] format expected by rate calculator
  const variableValues: { variableName: string; value: string | number | boolean }[] = Object.entries(variableValuesMap)
    .filter(([_, value]) => value !== undefined && value !== null)
    .map(([variableName, value]) => ({
      variableName,
      value: value as string | number | boolean,
    }))

  // Calculate quantity based on duration
  // Default: use meeting type duration; custom duration if allowed and provided
  const durationMinutes = meetingType.allowCustomDuration && input.duration ? input.duration : meetingType.duration

  // Quantity is typically hours (duration / 60) or use directly as minutes based on product config
  const quantity = new Prisma.Decimal(durationMinutes).div(60).toNumber()

  // Use rate calculator service
  const priceResult = rateCalculatorService.calculate(product, quantity, variableValues)

  // Calculate deposit
  let depositAmount: number | null = null
  if (meetingType.depositType === 'fixed' && meetingType.depositAmount) {
    depositAmount = Number(meetingType.depositAmount)
  } else if (meetingType.depositType === 'percentage' && meetingType.depositAmount) {
    depositAmount = priceResult.grandTotal * (Number(meetingType.depositAmount) / 100)
  }

  return {
    calculatedPrice: priceResult.grandTotal,
    depositAmount,
    currency: product.currency,
    breakdown: priceResult.breakdown as unknown as Record<string, unknown>,
    productName: product.name,
  }
}

/**
 * Public endpoint: Calculate price preview for a meeting type.
 */
export async function getPublicBookingPricePreview(
  tenantSlug: string,
  meetingSlug: string,
  input: CalculateBookingPriceInput
) {
  // Find tenant by slug
  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug },
    select: { id: true },
  })

  if (!tenant) {
    throw new NotFoundError('Organization not found')
  }

  // Find meeting type by slug
  const meetingType = await prisma.meetingType.findFirst({
    where: { tenantId: tenant.id, slug: meetingSlug, isActive: true },
    select: { id: true },
  })

  if (!meetingType) {
    throw new NotFoundError('Meeting type not found')
  }

  return calculateBookingPrice(tenant.id, meetingType.id, input)
}

// ============================================
// Paid Appointments - Payment Recording
// ============================================

/**
 * Record a payment for a booking.
 * Updates paidAmount and calculates paymentStatus.
 */
export async function recordBookingPayment(tenantId: string, bookingId: string, input: RecordPaymentInput) {
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, tenantId },
    include: { meetingType: true },
  })

  if (!booking) {
    throw new NotFoundError('Booking not found')
  }

  if (booking.bookingMode === 'meeting') {
    throw new BadRequestError('Cannot record payment for free meetings')
  }

  if (booking.status === 'cancelled') {
    throw new BadRequestError('Cannot record payment for cancelled bookings')
  }

  // Calculate new paid amount
  const currentPaid = Number(booking.paidAmount || 0)
  const totalPrice = Number(booking.calculatedPrice || 0)
  const newPaidAmount = currentPaid + input.amount

  // Prevent overpayment
  if (newPaidAmount > totalPrice && totalPrice > 0) {
    throw new BadRequestError(
      `Payment of ${input.amount} would exceed booking total of ${totalPrice}. Maximum additional payment allowed: ${totalPrice - currentPaid}`
    )
  }

  // Determine payment status
  let newPaymentStatus: PaymentStatus
  if (input.paymentStatus) {
    newPaymentStatus = input.paymentStatus as PaymentStatus
  } else {
    const depositRequired = Number(booking.depositAmount || 0)

    if (newPaidAmount >= totalPrice) {
      newPaymentStatus = 'paid_in_full'
    } else if (depositRequired > 0 && newPaidAmount >= depositRequired) {
      newPaymentStatus = 'deposit_paid'
    } else if (newPaidAmount > 0) {
      newPaymentStatus = 'pending' // Partial payment
    } else {
      newPaymentStatus = 'pending'
    }
  }

  const updatedBooking = await prisma.booking.update({
    where: { id: bookingId },
    data: {
      paidAmount: new Prisma.Decimal(newPaidAmount),
      paymentStatus: newPaymentStatus,
    },
    include: { meetingType: true },
  })

  logger.info({ bookingId, amount: input.amount, newPaidAmount, newPaymentStatus }, 'Payment recorded for booking')

  // Queue contact financial metrics update
  if (booking.contactId) {
    contactFinancialService.queueUpdate(booking.contactId, tenantId)
  }

  return updatedBooking
}

/**
 * Get payment status for a booking.
 */
export async function getBookingPaymentStatus(tenantId: string, bookingId: string) {
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, tenantId },
    select: {
      id: true,
      bookingMode: true,
      calculatedPrice: true,
      depositAmount: true,
      paidAmount: true,
      paymentStatus: true,
      currency: true,
      meetingType: {
        select: {
          name: true,
          paymentRequired: true,
          depositType: true,
          allowPayLater: true,
        },
      },
    },
  })

  if (!booking) {
    throw new NotFoundError('Booking not found')
  }

  const totalPrice = Number(booking.calculatedPrice || 0)
  const depositAmount = Number(booking.depositAmount || 0)
  const paidAmount = Number(booking.paidAmount || 0)
  const balanceRemaining = Math.max(0, totalPrice - paidAmount)

  return {
    bookingId: booking.id,
    bookingMode: booking.bookingMode,
    totalPrice,
    depositAmount,
    paidAmount,
    balanceRemaining,
    paymentStatus: booking.paymentStatus,
    currency: booking.currency,
    meetingType: booking.meetingType,
  }
}
