/**
 * Test Drive Scheduler Service
 *
 * Main service for the Test Drive Scheduler integration.
 * Orchestrates slot computation, rep assignment, booking creation,
 * and lead qualification profile updates.
 */

import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { NotFoundError, BadRequestError, ConflictError } from '../../../utils/errors.js'
import { generateToken } from '../../../utils/tokens.js'
import { getBranchFilter } from '../../../utils/branchAccess.js'
import { getFileUrl, isStorageConfigured } from '../../../services/storage.service.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { normalizeEmail, normalizePhoneToE164 } from '../../contacts/normalization.utils.js'
import { logger } from '../../../utils/logger.js'
import { SlotService } from './slot.service.js'
import { AssignmentService } from './assignment.service.js'
import type {
  CreateTestDriveSchedulerInput,
  PublicBookTestDriveInput,
  ListTestDriveSchedulerQuery,
  GetAvailableSlotsInput,
  TestDriveSlot,
  BookingLinkResponse,
  GenerateBookingLinkInput,
} from './test-drive-scheduler.schema.js'
import { testDriveNotificationService } from './test-drive-notification.service.js'
import { contactScoringService } from '../../contacts/contact-scoring.service.js'
import {
  toTestDriveResponse,
  getBranchTestDriveSettings,
  TEST_DRIVE_INCLUDES,
  TEST_DRIVE_INCLUDES_WITH_BRANCH_DETAILS,
  extractFirstName,
  extractLastName,
} from './test-drive.utils.js'
import type { TestDriveResponse, BranchTestDriveSettings } from './test-drive.utils.js'

/**
 * Helper to transform vehicle media item to primaryImage object with signed URLs
 */
async function toPrimaryImage(
  mediaItem: { id: string; url: string; thumbnailUrl: string | null } | undefined
): Promise<{ id: string; url: string; thumbnailUrl: string | null } | null> {
  if (!mediaItem || !isStorageConfigured()) {
    return null
  }
  try {
    const signedUrl = await getFileUrl(mediaItem.url)
    const signedThumbnailUrl = mediaItem.thumbnailUrl ? await getFileUrl(mediaItem.thumbnailUrl) : null
    return {
      id: mediaItem.id,
      url: signedUrl,
      thumbnailUrl: signedThumbnailUrl,
    }
  } catch (error) {
    logger.warn({ error, mediaItemId: mediaItem.id }, 'Failed to sign vehicle image URL for public booking')
    return null
  }
}

export class TestDriveSchedulerService {
  private slotService: SlotService
  private assignmentService: AssignmentService

  constructor() {
    this.slotService = new SlotService()
    this.assignmentService = new AssignmentService()
  }

  // ============================================
  // Slot Management
  // ============================================

  /**
   * Get available slots for a vehicle on a given date
   */
  async getAvailableSlots(
    tenantId: string,
    branchId: string,
    vehicleId: string,
    input: GetAvailableSlotsInput
  ): Promise<TestDriveSlot[]> {
    return this.slotService.getAvailableSlots({
      tenantId,
      branchId,
      vehicleId,
      date: input.date,
      duration: input.duration,
      timezone: input.timezone,
    })
  }

  /**
   * Get available slots for a vehicle with a specific sales rep
   */
  async getAvailableSlotsForRep(
    tenantId: string,
    branchId: string,
    vehicleId: string,
    salesRepId: string,
    input: GetAvailableSlotsInput
  ): Promise<TestDriveSlot[]> {
    return this.slotService.getAvailableSlots({
      tenantId,
      branchId,
      vehicleId,
      date: input.date,
      duration: input.duration,
      timezone: input.timezone,
      salesRepId,
    })
  }

  // ============================================
  // Public Booking (Customer-Initiated)
  // ============================================

  /**
   * Create a test drive booking from public page
   * Handles: contact matching/creation, rep assignment, qualification profile
   */
  async createPublicBooking(
    tenantSlug: string,
    branchSlug: string,
    vehicleSlug: string,
    input: PublicBookTestDriveInput
  ): Promise<TestDriveResponse> {
    // 1. Resolve tenant
    const tenant = await prisma.tenant.findUnique({
      where: { slug: tenantSlug, isActive: true, deletedAt: null },
      select: { id: true },
    })

    if (!tenant) {
      throw new NotFoundError('Tenant', tenantSlug)
    }

    // 2. Resolve branch by code (slug)
    const branch = await prisma.branch.findFirst({
      where: { tenantId: tenant.id, code: branchSlug.toUpperCase(), deletedAt: null, isActive: true },
      select: { id: true, settings: true, timezone: true },
    })

    if (!branch) {
      throw new NotFoundError('Branch', branchSlug)
    }

    // 3. Resolve vehicle by slug (stockNumber or ID)
    const vehicle = await prisma.vehicle.findFirst({
      where: {
        tenantId: tenant.id,
        branchId: branch.id,
        deletedAt: null,
        OR: [{ stockNumber: vehicleSlug }, { id: vehicleSlug }],
      },
      select: { id: true, status: true, make: true, model: true, year: true },
    })

    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleSlug)
    }

    if (vehicle.status === 'SOLD') {
      throw new BadRequestError('Vehicle is no longer available')
    }

    // 4. Verify slot is still available
    const isAvailable = await this.slotService.isSlotAvailable({
      tenantId: tenant.id,
      branchId: branch.id,
      vehicleId: vehicle.id,
      startTime: input.startTime,
      duration: input.duration,
    })

    if (!isAvailable) {
      throw new ConflictError('Selected time slot is no longer available')
    }

    // 5. Find or create contact
    const contact = await this.findOrCreateContact(tenant.id, {
      firstName: extractFirstName(input.guestName),
      lastName: extractLastName(input.guestName),
      email: input.guestEmail,
      phone: input.guestPhone,
      branchId: branch.id,
    })

    // 6. Auto-assign sales rep
    const branchSettings = getBranchTestDriveSettings(branch.settings)
    const assignedRep = await this.assignmentService.findBestRep(
      tenant.id,
      branch.id,
      branchSettings.autoAssignStrategy
    )

    // 7. Calculate end time
    const endTime = new Date(input.startTime.getTime() + input.duration * 60 * 1000)

    // 8. Generate self-service tokens
    const cancelToken = generateToken()
    const rescheduleToken = generateToken()

    // 9. Create the test drive
    const testDrive = await prisma.testDrive.create({
      data: {
        tenantId: tenant.id,
        branchId: branch.id,
        vehicleId: vehicle.id,
        status: 'SCHEDULED',
        startTime: input.startTime,
        endTime,
        duration: input.duration,
        timezone: input.timezone,
        contactId: contact.id,
        guestName: input.guestName,
        guestEmail: input.guestEmail,
        guestPhone: input.guestPhone,
        guestNotes: input.guestNotes,
        salesRepId: assignedRep?.userId,
        assignmentSource: 'public_auto',
        licenseNumber: input.licenseNumber,
        licenseCode: input.licenseCode,
        licenseExpiry: input.licenseExpiry,
        licenseDocUrl: input.licenseDocUrl,
        isLearnerLicense: input.isLearnerLicense,
        indemnityAccepted: input.indemnityAccepted,
        indemnityAcceptedAt: new Date(),
        indemnityVersion: input.indemnityVersion,
        surveyResponses: input.surveyResponses,
        marketingSource: input.marketingSource,
        marketingSourceOther: input.marketingSourceOther,
        bookedViaPublicLink: true,
        cancelToken,
        rescheduleToken,
        createdBy: contact.id, // Use contact as creator for public bookings
      },
      include: {
        branch: {
          select: { id: true, name: true, code: true, address: true, city: true, phone: true, settings: true },
        },
        vehicle: {
          select: {
            id: true,
            stockNumber: true,
            make: true,
            model: true,
            year: true,
            variant: true,
            exteriorColor: true,
          },
        },
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        salesRep: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    })

    logger.info(
      {
        testDriveId: testDrive.id,
        tenantId: tenant.id,
        branchId: branch.id,
        vehicleId: vehicle.id,
        contactId: contact.id,
        salesRepId: assignedRep?.userId,
      },
      'Public test drive booking created'
    )

    // Send notifications asynchronously (don't block response)
    // Notifications include: confirmation email to customer, notification to rep, calendar event, reminders
    testDriveNotificationService.onTestDriveBooked(testDrive).catch((error) => {
      logger.error(
        {
          testDriveId: testDrive.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Failed to send test drive booking notifications'
      )
    })

    // Queue lead score update (scheduled test drive is an intent signal)
    contactScoringService.queueUpdate(contact.id, tenant.id)

    return toTestDriveResponse(testDrive)
  }

  // ============================================
  // Internal Booking (Staff-Initiated)
  // ============================================

  /**
   * Create a test drive booking from internal UI
   */
  async createInternalBooking(
    request: FastifyRequest,
    input: CreateTestDriveSchedulerInput
  ): Promise<TestDriveResponse> {
    const tenantId = request.tenant!.id
    const userId = request.userId!

    // Apply branch access filtering
    const branchFilter = await getBranchFilter(request)

    // Verify branch access
    const branch = await prisma.branch.findFirst({
      where: { id: input.branchId, tenantId, deletedAt: null, ...branchFilter },
      select: { id: true, settings: true, timezone: true },
    })

    if (!branch) {
      throw new NotFoundError('Branch', input.branchId)
    }

    // Verify vehicle exists at branch
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: input.vehicleId, tenantId, branchId: input.branchId, deletedAt: null },
      select: { id: true, status: true },
    })

    if (!vehicle) {
      throw new NotFoundError('Vehicle', input.vehicleId)
    }

    if (vehicle.status === 'SOLD') {
      throw new BadRequestError('Vehicle is already sold')
    }

    // Check for time slot conflict
    const endTime = new Date(input.startTime.getTime() + input.duration * 60 * 1000)

    const conflict = await prisma.testDrive.findFirst({
      where: {
        vehicleId: input.vehicleId,
        status: 'SCHEDULED',
        OR: [{ startTime: { lt: endTime }, endTime: { gt: input.startTime } }],
      },
    })

    if (conflict) {
      throw new ConflictError('Vehicle already has a test drive scheduled for this time')
    }

    // Determine sales rep assignment
    let salesRepId = input.salesRepId
    const assignmentSource = input.assignmentSource || 'staff_manual'

    if (!salesRepId && assignmentSource !== 'staff_manual') {
      const branchSettings = getBranchTestDriveSettings(branch.settings)
      const assignedRep = await this.assignmentService.findBestRep(
        tenantId,
        input.branchId,
        branchSettings.autoAssignStrategy
      )
      salesRepId = assignedRep?.userId
    }

    // Find or create contact if email provided
    let contactId = input.contactId
    if (!contactId && input.guestEmail) {
      const contact = await this.findOrCreateContact(tenantId, {
        firstName: extractFirstName(input.guestName),
        lastName: extractLastName(input.guestName),
        email: input.guestEmail,
        phone: input.guestPhone,
        branchId: input.branchId,
        ownerId: userId,
      })
      contactId = contact.id
    }

    // Generate self-service tokens
    const cancelToken = generateToken()
    const rescheduleToken = generateToken()

    // Create the test drive
    const testDrive = await prisma.testDrive.create({
      data: {
        tenantId,
        branchId: input.branchId,
        vehicleId: input.vehicleId,
        status: 'SCHEDULED',
        startTime: input.startTime,
        endTime,
        duration: input.duration,
        timezone: branch.timezone || 'Africa/Johannesburg',
        contactId,
        guestName: input.guestName,
        guestEmail: input.guestEmail,
        guestPhone: input.guestPhone,
        guestNotes: input.guestNotes,
        salesRepId,
        assignmentSource,
        dealId: input.dealId,
        internalNotes: input.internalNotes,
        licenseNumber: input.licenseNumber,
        licenseCode: input.licenseCode,
        licenseExpiry: input.licenseExpiry,
        licenseDocUrl: input.licenseDocUrl,
        isLearnerLicense: input.isLearnerLicense,
        indemnityAccepted: input.indemnityAccepted,
        indemnityAcceptedAt: input.indemnityAccepted ? new Date() : undefined,
        indemnityVersion: input.indemnityVersion,
        surveyResponses: input.surveyResponses,
        marketingSource: input.marketingSource,
        marketingSourceOther: input.marketingSourceOther,
        bookedViaPublicLink: false,
        cancelToken,
        rescheduleToken,
        createdBy: userId,
      },
      include: {
        branch: {
          select: { id: true, name: true, code: true, address: true, city: true, phone: true, settings: true },
        },
        vehicle: {
          select: {
            id: true,
            stockNumber: true,
            make: true,
            model: true,
            year: true,
            variant: true,
            exteriorColor: true,
          },
        },
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        salesRep: { select: { id: true, firstName: true, lastName: true, email: true } },
        deal: { select: { id: true, name: true } },
      },
    })

    logger.info(
      {
        testDriveId: testDrive.id,
        tenantId,
        branchId: input.branchId,
        vehicleId: input.vehicleId,
        contactId,
        salesRepId,
        createdBy: userId,
      },
      'Internal test drive booking created'
    )

    // Send notifications asynchronously (don't block response)
    testDriveNotificationService.onTestDriveBooked(testDrive).catch((error) => {
      logger.error(
        {
          testDriveId: testDrive.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Failed to send test drive booking notifications'
      )
    })

    return toTestDriveResponse(testDrive)
  }

  // ============================================
  // List and Query
  // ============================================

  /**
   * List test drives with filters and pagination
   */
  async list(request: FastifyRequest, query: ListTestDriveSchedulerQuery) {
    const tenantId = request.tenant!.id
    const {
      page,
      limit,
      branchId,
      vehicleId,
      contactId,
      salesRepId,
      status,
      startDate,
      endDate,
      hasLicenseOnFile,
      hasIndemnity,
      sortBy,
      sortOrder,
    } = query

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

    if (hasLicenseOnFile !== undefined) {
      where.licenseNumber = hasLicenseOnFile ? { not: null } : null
    }

    if (hasIndemnity !== undefined) {
      where.indemnityAccepted = hasIndemnity
    }

    const [testDrives, total] = await Promise.all([
      prisma.testDrive.findMany({
        where,
        include: {
          branch: {
            select: { id: true, name: true, code: true, address: true, city: true, phone: true, settings: true },
          },
          vehicle: {
            select: {
              id: true,
              stockNumber: true,
              make: true,
              model: true,
              year: true,
              variant: true,
              exteriorColor: true,
            },
          },
          contact: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
            },
          },
          salesRep: { select: { id: true, firstName: true, lastName: true, email: true } },
          deal: { select: { id: true, name: true } },
        },
        take: limit,
        skip: (page - 1) * limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      prisma.testDrive.count({ where }),
    ])

    return {
      items: testDrives.map(toTestDriveResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  // ============================================
  // Booking Link Generation
  // ============================================

  /**
   * Generate a shareable booking link for a vehicle
   * Used by inbox "Send Test Drive Link" action
   */
  async generateBookingLink(request: FastifyRequest, input: GenerateBookingLinkInput): Promise<BookingLinkResponse> {
    const tenantId = request.tenant!.id
    const userId = request.userId!

    // Get tenant slug
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { slug: true },
    })

    if (!tenant) {
      throw new NotFoundError('Tenant', tenantId)
    }

    // Get vehicle with branch
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: input.vehicleId, tenantId, deletedAt: null },
      include: {
        branch: { select: { id: true, code: true } },
      },
    })

    if (!vehicle) {
      throw new NotFoundError('Vehicle', input.vehicleId)
    }

    // Get user slug (for rep-specific links)
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true, lastName: true },
    })

    // Generate booking link
    // Format: /test-drive/:tenantSlug/:branchSlug/:vehicleSlug
    // or for rep-specific: /test-drive/:tenantSlug/rep/:userId/:vehicleId

    let url: string
    const token = generateToken(16)

    if (input.assignToSendingUser) {
      // Rep-specific link
      url = `/test-drive/${tenant.slug}/rep/${userId}/${vehicle.id}?token=${token}`
    } else {
      // General branch link
      url = `/test-drive/${tenant.slug}/${vehicle.branch.code.toLowerCase()}/${vehicle.stockNumber}`
    }

    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + input.expiresInDays)

    logger.info(
      {
        userId,
        vehicleId: vehicle.id,
        assignToSendingUser: input.assignToSendingUser,
      },
      'Generated test drive booking link'
    )

    return {
      url,
      token,
      expiresAt: expiresAt.toISOString(),
      vehicleId: vehicle.id,
      vehicleInfo: {
        make: vehicle.make,
        model: vehicle.model,
        year: vehicle.year,
        stockNumber: vehicle.stockNumber,
      },
    }
  }

  // ============================================
  // Public Page Data
  // ============================================

  /**
   * Get data for public booking page
   */
  async getPublicBookingPageData(tenantSlug: string, branchSlug: string, vehicleSlug: string) {
    // Resolve tenant
    const tenant = await prisma.tenant.findUnique({
      where: { slug: tenantSlug, isActive: true, deletedAt: null },
      select: { id: true, name: true, branding: true },
    })

    if (!tenant) {
      throw new NotFoundError('Tenant', tenantSlug)
    }

    // Get default brand identity for tenant to get logo
    const brandIdentity = await prisma.brandIdentity.findFirst({
      where: { tenantId: tenant.id, isDefault: true },
      select: { logos: true },
    })
    const logos = brandIdentity?.logos as { primary?: string } | null

    // Resolve branch
    const branch = await prisma.branch.findFirst({
      where: { tenantId: tenant.id, code: branchSlug.toUpperCase(), deletedAt: null, isActive: true },
      select: {
        id: true,
        name: true,
        code: true,
        address: true,
        city: true,
        province: true,
        phone: true,
        email: true,
        businessHours: true,
        settings: true,
      },
    })

    if (!branch) {
      throw new NotFoundError('Branch', branchSlug)
    }

    // Resolve vehicle
    const vehicle = await prisma.vehicle.findFirst({
      where: {
        tenantId: tenant.id,
        branchId: branch.id,
        deletedAt: null,
        OR: [{ stockNumber: vehicleSlug }, { id: vehicleSlug }],
      },
      include: {
        mediaItems: {
          where: { deletedAt: null },
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          take: 1,
          select: { id: true, url: true, thumbnailUrl: true },
        },
      },
    })

    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleSlug)
    }

    if (vehicle.status === 'SOLD') {
      throw new BadRequestError('Vehicle is no longer available')
    }

    const branchSettings = getBranchTestDriveSettings(branch.settings)
    const primaryImage = await toPrimaryImage(vehicle.mediaItems[0])

    return {
      tenantId: tenant.id,
      tenant: {
        name: tenant.name,
        branding: {
          ...((tenant.branding as object) || {}),
          logo: logos?.primary || null,
        },
      },
      branch: {
        id: branch.id,
        name: branch.name,
        code: branch.code,
        address: branch.address,
        city: branch.city,
        province: branch.province,
        phone: branch.phone,
        email: branch.email,
        businessHours: branch.businessHours,
      },
      vehicle: {
        id: vehicle.id,
        stockNumber: vehicle.stockNumber,
        make: vehicle.make,
        model: vehicle.model,
        year: vehicle.year,
        variant: vehicle.variant,
        exteriorColor: vehicle.exteriorColor,
        interiorColor: vehicle.interiorColor,
        mileage: vehicle.mileage,
        listPrice: vehicle.listPrice ? Number(vehicle.listPrice) : null,
        salePrice: vehicle.salePrice ? Number(vehicle.salePrice) : null,
        currency: vehicle.currency,
        primaryImage,
      },
      settings: {
        defaultDuration: branchSettings.defaultDuration,
        minNotice: branchSettings.minNotice,
        maxAdvance: branchSettings.maxAdvance,
        licenseCapture: branchSettings.licenseCapture,
        indemnity: branchSettings.indemnity,
        preDriveSurvey: branchSettings.preDriveSurvey,
      },
    }
  }

  // ============================================
  // Rep-Specific Public Booking
  // ============================================

  /**
   * Get data for rep-specific public booking page
   * Used when a sales rep sends a personalized booking link
   */
  async getRepBookingPageData(tenantSlug: string, repId: string, vehicleId: string) {
    // Resolve tenant
    const tenant = await prisma.tenant.findUnique({
      where: { slug: tenantSlug, isActive: true, deletedAt: null },
      select: { id: true, name: true, branding: true },
    })

    if (!tenant) {
      throw new NotFoundError('Tenant', tenantSlug)
    }

    // Get default brand identity for tenant to get logo
    const brandIdentity = await prisma.brandIdentity.findFirst({
      where: { tenantId: tenant.id, isDefault: true },
      select: { logos: true },
    })
    const logos = brandIdentity?.logos as { primary?: string } | null

    // Resolve vehicle with branch
    const vehicle = await prisma.vehicle.findFirst({
      where: {
        id: vehicleId,
        tenantId: tenant.id,
        deletedAt: null,
      },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
            address: true,
            city: true,
            province: true,
            phone: true,
            email: true,
            businessHours: true,
            settings: true,
          },
        },
        mediaItems: {
          where: { deletedAt: null },
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          take: 1,
          select: { id: true, url: true, thumbnailUrl: true },
        },
      },
    })

    if (!vehicle || !vehicle.branch) {
      throw new NotFoundError('Vehicle', vehicleId)
    }

    if (vehicle.status === 'SOLD') {
      throw new BadRequestError('Vehicle is no longer available')
    }

    // Verify rep exists and is active in this tenant
    const tenantUser = await prisma.tenantUser.findFirst({
      where: {
        tenantId: tenant.id,
        userId: repId,
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            avatar: true,
            isActive: true,
          },
        },
      },
    })

    const rep = tenantUser?.user

    if (!rep || !rep.isActive) {
      throw new NotFoundError('Sales representative', repId)
    }

    const branchSettings = getBranchTestDriveSettings(vehicle.branch.settings)
    const primaryImage = await toPrimaryImage(vehicle.mediaItems[0])

    return {
      tenantId: tenant.id,
      tenant: {
        name: tenant.name,
        branding: {
          ...((tenant.branding as object) || {}),
          logo: logos?.primary || null,
        },
      },
      branch: {
        id: vehicle.branch.id,
        name: vehicle.branch.name,
        code: vehicle.branch.code,
        address: vehicle.branch.address,
        city: vehicle.branch.city,
        province: vehicle.branch.province,
        phone: vehicle.branch.phone,
        email: vehicle.branch.email,
        businessHours: vehicle.branch.businessHours,
      },
      vehicle: {
        id: vehicle.id,
        stockNumber: vehicle.stockNumber,
        make: vehicle.make,
        model: vehicle.model,
        year: vehicle.year,
        variant: vehicle.variant,
        exteriorColor: vehicle.exteriorColor,
        interiorColor: vehicle.interiorColor,
        mileage: vehicle.mileage,
        listPrice: vehicle.listPrice ? Number(vehicle.listPrice) : null,
        salePrice: vehicle.salePrice ? Number(vehicle.salePrice) : null,
        currency: vehicle.currency,
        primaryImage,
      },
      salesRep: {
        id: rep.id,
        firstName: rep.firstName,
        lastName: rep.lastName,
        avatar: rep.avatar,
      },
      settings: {
        defaultDuration: branchSettings.defaultDuration,
        minNotice: branchSettings.minNotice,
        maxAdvance: branchSettings.maxAdvance,
        licenseCapture: branchSettings.licenseCapture,
        indemnity: branchSettings.indemnity,
        preDriveSurvey: branchSettings.preDriveSurvey,
      },
    }
  }

  /**
   * Create booking from rep-specific link (auto-assign to rep)
   */
  async createRepBooking(tenantSlug: string, repId: string, vehicleId: string, input: PublicBookTestDriveInput) {
    // Get page data which validates tenant, vehicle, and rep
    const pageData = await this.getRepBookingPageData(tenantSlug, repId, vehicleId)

    // Validate slot timing
    const startTime = new Date(input.startTime)
    const duration = input.duration || pageData.settings.defaultDuration
    const endTime = new Date(startTime.getTime() + duration * 60 * 1000)

    // Verify the slot is still available for this rep
    const existingBooking = await prisma.testDrive.findFirst({
      where: {
        vehicleId: pageData.vehicle.id,
        salesRepId: repId,
        status: 'SCHEDULED',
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

    if (existingBooking) {
      throw new BadRequestError('This time slot is no longer available')
    }

    // Find or create contact
    const contact = await this.findOrCreateContact(pageData.tenantId, {
      firstName: extractFirstName(input.guestName),
      lastName: extractLastName(input.guestName),
      email: input.guestEmail,
      phone: input.guestPhone,
      branchId: pageData.branch.id,
      ownerId: repId, // Assign contact to the rep
    })

    // Generate tokens for self-service
    const cancelToken = generateToken()
    const rescheduleToken = generateToken()

    // Create the test drive - auto-assigned to the rep who sent the link
    const testDrive = await prisma.testDrive.create({
      data: {
        tenantId: pageData.tenantId,
        vehicleId: pageData.vehicle.id,
        branchId: pageData.branch.id,
        contactId: contact.id,
        salesRepId: repId, // Auto-assign to the rep who sent the link
        assignmentSource: 'rep_link', // Track that this came from a rep-specific link
        startTime,
        endTime,
        duration,
        timezone: input.timezone || 'Africa/Johannesburg',
        status: 'SCHEDULED',
        guestName: input.guestName,
        guestEmail: input.guestEmail,
        guestPhone: input.guestPhone || null,
        guestNotes: input.guestNotes || null,
        licenseNumber: input.licenseNumber,
        licenseCode: input.licenseCode,
        licenseExpiry: input.licenseExpiry,
        licenseDocUrl: input.licenseDocUrl || null,
        isLearnerLicense: input.isLearnerLicense || false,
        indemnityAccepted: input.indemnityAccepted,
        indemnityAcceptedAt: input.indemnityAccepted ? new Date() : null,
        indemnityVersion: input.indemnityVersion || '1.0',
        surveyResponses: input.surveyResponses,
        marketingSource: input.marketingSource,
        marketingSourceOther: input.marketingSourceOther,
        bookedViaPublicLink: true,
        cancelToken,
        rescheduleToken,
        createdBy: contact.id,
      },
      include: {
        branch: {
          select: { id: true, name: true, code: true, address: true, city: true, phone: true, settings: true },
        },
        vehicle: {
          select: {
            id: true,
            stockNumber: true,
            make: true,
            model: true,
            year: true,
            variant: true,
            exteriorColor: true,
          },
        },
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        salesRep: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    })

    logger.info(
      {
        testDriveId: testDrive.id,
        vehicleId: pageData.vehicle.id,
        contactId: contact.id,
        repId,
        assignmentSource: 'rep_link',
      },
      'Rep-specific test drive booking created'
    )

    // Send notifications asynchronously
    testDriveNotificationService.onTestDriveBooked(testDrive).catch((error) => {
      logger.error(
        {
          testDriveId: testDrive.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Failed to send test drive booking notifications'
      )
    })

    return toTestDriveResponse(testDrive)
  }

  // ============================================
  // Private Helpers
  // ============================================

  private async findOrCreateContact(
    tenantId: string,
    data: {
      firstName: string
      lastName: string
      email: string
      phone?: string
      branchId: string
      ownerId?: string
    }
  ) {
    const normalizedEmail = normalizeEmail(data.email)
    const normalizedPhone = data.phone ? normalizePhoneToE164(data.phone) : null

    // Try to find existing contact by email
    let contact = await prisma.contact.findFirst({
      where: {
        tenantId,
        deletedAt: null,
        OR: [
          { email: data.email },
          { emailNormalized: normalizedEmail },
          ...(normalizedPhone ? [{ phoneNormalized: normalizedPhone }, { mobileNormalized: normalizedPhone }] : []),
        ],
      },
      select: { id: true },
    })

    if (contact) {
      return contact
    }

    // Get a default owner (first user in tenant) if not provided
    let ownerId = data.ownerId
    if (!ownerId) {
      const tenantUser = await prisma.tenantUser.findFirst({
        where: { tenantId },
        select: { userId: true },
      })
      ownerId = tenantUser?.userId
    }

    if (!ownerId) {
      throw new BadRequestError('No owner available for contact creation')
    }

    // Create new contact
    contact = await prisma.contact.create({
      data: {
        tenantId,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        emailNormalized: normalizedEmail,
        phone: data.phone,
        phoneNormalized: normalizedPhone,
        ownerId,
        createdBy: ownerId,
        source: 'test-drive',
        primaryBranchId: data.branchId,
        tags: ['test-drive-booked'],
      },
      select: { id: true },
    })

    logger.info(
      {
        contactId: contact.id,
        tenantId,
        source: 'test-drive',
      },
      'Created new contact from test drive booking'
    )

    return contact
  }
}
