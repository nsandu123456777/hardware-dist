import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, BadRequestError, ConflictError, ForbiddenError } from '../../../utils/errors.js'
import { generateStockNumber } from '../utils/stock-number.js'
import { getBranchFilter, canAccessBranch } from '../../../utils/branchAccess.js'
import { getFileUrl, isStorageConfigured } from '../../../services/storage.service.js'
import { notificationDispatcher } from '../../notifications/notification-dispatcher.service.js'
import { contactScoringService } from '../../contacts/contact-scoring.service.js'
import type {
  CreateTradeInInput,
  UpdateTradeInInput,
  UpdateTradeInStatusInput,
  ListTradeInQuery,
  UpdateFinanceInfoInput,
  UpdateSettlementInfoInput,
  RequestClearanceInput,
  ReceiveClearanceInput,
  OverviewQuery,
} from './trade-in.schema.js'
import { type Prisma, TradeInStatus } from '../../../generated/prisma/client.js'
import {
  checkTradeInAutoProgression,
  getTradeInSettings,
  type AutoProgressionResult,
  type TradeInSettings,
} from './trade-in-auto-progression.js'

// Include relations for responses
const tradeInInclude = {
  branch: { select: { id: true, name: true, code: true } },
  tradeInContacts: {
    include: {
      contact: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
    },
    orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }],
  },
  convertedVehicle: { select: { id: true, stockNumber: true } },
  activities: {
    orderBy: { createdAt: 'desc' as const },
    take: 10, // Limit to recent activities
  },
  tradeInMedia: {
    where: { deletedAt: null },
    select: { id: true, url: true, thumbnailUrl: true, isPrimary: true },
    orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }],
    take: 1, // Only need the primary/first image for list view
  },
}

// Response transformation (follow API_PATTERNS.md)
async function toTradeInResponse(tradeIn: any) {
  // Convert storage key to signed URL for primary image
  let primaryImage = null
  const mediaItem = tradeIn.tradeInMedia?.[0]
  if (mediaItem && isStorageConfigured()) {
    try {
      const signedUrl = await getFileUrl(mediaItem.url)
      const signedThumbnailUrl = mediaItem.thumbnailUrl ? await getFileUrl(mediaItem.thumbnailUrl) : null
      primaryImage = {
        id: mediaItem.id,
        url: signedUrl,
        thumbnailUrl: signedThumbnailUrl,
      }
    } catch (error) {
      // If URL generation fails, return null rather than crashing
      console.error('Failed to generate signed URL for trade-in media:', error)
    }
  }

  return {
    id: tradeIn.id,
    tenantId: tradeIn.tenantId,
    branchId: tradeIn.branchId,
    branch: tradeIn.branch,
    vin: tradeIn.vin,
    make: tradeIn.make,
    model: tradeIn.model,
    variant: tradeIn.variant,
    year: tradeIn.year,
    bodyType: tradeIn.bodyType,
    engineSize: tradeIn.engineSize,
    fuelType: tradeIn.fuelType,
    transmission: tradeIn.transmission,
    drivetrain: tradeIn.drivetrain,
    mileage: tradeIn.mileage,
    mileageUnit: tradeIn.mileageUnit,
    exteriorColor: tradeIn.exteriorColor,
    interiorColor: tradeIn.interiorColor,
    registrationNo: tradeIn.registrationNo,
    exteriorCondition: tradeIn.exteriorCondition,
    interiorCondition: tradeIn.interiorCondition,
    mechanicalCondition: tradeIn.mechanicalCondition,
    overallCondition: tradeIn.overallCondition,
    hasServiceHistory: tradeIn.hasServiceHistory,
    hasDamage: tradeIn.hasDamage,
    damageDescription: tradeIn.damageDescription,
    marketValue: tradeIn.marketValue ? Number(tradeIn.marketValue) : null,
    offeredValue: tradeIn.offeredValue ? Number(tradeIn.offeredValue) : null,
    acceptedValue: tradeIn.acceptedValue ? Number(tradeIn.acceptedValue) : null,
    currency: tradeIn.currency,
    status: tradeIn.status,
    customerNotes: tradeIn.customerNotes,
    appraisalNotes: tradeIn.appraisalNotes,
    internalNotes: tradeIn.internalNotes,
    appraisedAt: tradeIn.appraisedAt?.toISOString() ?? null,
    appraisedBy: tradeIn.appraisedBy,
    createdBy: tradeIn.createdBy,
    // Finance/Settlement fields (Phase 1)
    hasOutstandingFinance: tradeIn.hasOutstandingFinance,
    outstandingFinanceAmount: tradeIn.outstandingFinanceAmount ? Number(tradeIn.outstandingFinanceAmount) : null,
    lienHolderName: tradeIn.lienHolderName,
    lienHolderPhone: tradeIn.lienHolderPhone,
    lienHolderAccountNo: tradeIn.lienHolderAccountNo,
    lienHolderEmail: tradeIn.lienHolderEmail,
    settlementAmount: tradeIn.settlementAmount ? Number(tradeIn.settlementAmount) : null,
    settlementDate: tradeIn.settlementDate?.toISOString() ?? null,
    settlementMethod: tradeIn.settlementMethod,
    settlementReference: tradeIn.settlementReference,
    settlementNotes: tradeIn.settlementNotes,
    clearanceStatus: tradeIn.clearanceStatus,
    clearanceRequestedAt: tradeIn.clearanceRequestedAt?.toISOString() ?? null,
    clearanceReceivedAt: tradeIn.clearanceReceivedAt?.toISOString() ?? null,
    clearanceDocumentUrl: tradeIn.clearanceDocumentUrl,
    contacts:
      tradeIn.tradeInContacts?.map((tc: any) => ({
        id: tc.id,
        contactId: tc.contactId,
        contact: tc.contact,
        role: tc.role,
        isPrimary: tc.isPrimary,
      })) || [],
    convertedVehicle: tradeIn.convertedVehicle,
    // Activities (Phase 2)
    activities:
      tradeIn.activities?.map((a: any) => ({
        id: a.id,
        type: a.type,
        description: a.description,
        metadata: a.metadata,
        userId: a.userId,
        userName: a.userName,
        createdAt: a.createdAt.toISOString(),
      })) || [],
    // Primary image for list view
    primaryImage,
    createdAt: tradeIn.createdAt.toISOString(),
    updatedAt: tradeIn.updatedAt.toISOString(),
  }
}

// Ensure one primary contact (from deal.service.ts)
function ensureOnePrimary<T extends { isPrimary?: boolean }>(items: T[]): T[] {
  if (items.length === 0) return items

  const hasPrimary = items.some((i) => i.isPrimary)
  if (!hasPrimary) {
    // Make first item primary
    items[0] = { ...items[0], isPrimary: true }
  }

  // Ensure only one primary
  let foundPrimary = false
  return items.map((item) => {
    if (item.isPrimary && !foundPrimary) {
      foundPrimary = true
      return item
    }
    return { ...item, isPrimary: false }
  })
}

export class TradeInService {
  async create(request: FastifyRequest, input: CreateTradeInInput) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId

    // Verify user has access to the target branch
    if (!canAccessBranch(request, input.branchId)) {
      throw new ForbiddenError('You do not have access to create trade-ins in this branch')
    }

    // Verify branch exists
    const branch = await prisma.branch.findFirst({
      where: { id: input.branchId, tenantId, deletedAt: null },
    })
    if (!branch) {
      throw new NotFoundError('Branch', input.branchId)
    }

    // Build contacts array
    let contactsToCreate: { contactId: string; role?: string; isPrimary: boolean }[] = []
    if (input.contacts && input.contacts.length > 0) {
      // Verify all contacts exist
      const contactIds = input.contacts.map((c) => c.contactId)
      const validContacts = await prisma.contact.findMany({
        where: { id: { in: contactIds }, tenantId, deletedAt: null },
      })
      if (validContacts.length !== contactIds.length) {
        throw new BadRequestError('One or more invalid contact IDs')
      }
      contactsToCreate = ensureOnePrimary(input.contacts) as { contactId: string; role?: string; isPrimary: boolean }[]
    } else if (input.contactId) {
      // Single contact (backward compatible)
      const contact = await prisma.contact.findFirst({
        where: { id: input.contactId, tenantId, deletedAt: null },
      })
      if (!contact) {
        throw new NotFoundError('Contact', input.contactId)
      }
      contactsToCreate = [{ contactId: input.contactId, isPrimary: true }]
    }

    const tradeIn = await prisma.tradeIn.create({
      data: {
        tenantId,
        branchId: input.branchId,
        vin: input.vin,
        make: input.make,
        model: input.model,
        variant: input.variant,
        year: input.year,
        bodyType: input.bodyType,
        engineSize: input.engineSize,
        fuelType: input.fuelType,
        transmission: input.transmission,
        drivetrain: input.drivetrain,
        mileage: input.mileage,
        mileageUnit: input.mileageUnit,
        exteriorColor: input.exteriorColor,
        interiorColor: input.interiorColor,
        registrationNo: input.registrationNo,
        exteriorCondition: input.exteriorCondition,
        interiorCondition: input.interiorCondition,
        mechanicalCondition: input.mechanicalCondition,
        overallCondition: input.overallCondition,
        hasServiceHistory: input.hasServiceHistory,
        hasDamage: input.hasDamage,
        damageDescription: input.damageDescription,
        marketValue: input.marketValue,
        offeredValue: input.offeredValue,
        currency: input.currency,
        customerNotes: input.customerNotes,
        status: 'PENDING',
        createdBy: userId,
        tradeInContacts: {
          create: contactsToCreate.map((c) => ({
            contactId: c.contactId,
            role: c.role,
            isPrimary: c.isPrimary,
          })),
        },
      },
      include: tradeInInclude,
    })

    // Queue lead score update for all contacts (trade-in is high intent signal)
    for (const tc of contactsToCreate) {
      contactScoringService.queueUpdate(tc.contactId, tenantId)
    }

    return await toTradeInResponse(tradeIn)
  }

  async list(request: FastifyRequest, query: ListTradeInQuery) {
    const tenantId = (request as any).tenant!.id

    // Build base filter with branch access control
    const branchFilter = getBranchFilter(request)
    const where: Prisma.TradeInWhereInput = { tenantId, deletedAt: null, ...branchFilter }

    // Allow further filtering by branchId only if user has access
    if (query.branchId) {
      if (!canAccessBranch(request, query.branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = query.branchId
    }
    if (query.status) {
      where.status = Array.isArray(query.status) ? { in: query.status } : query.status
    }
    if (query.make) where.make = { contains: query.make, mode: 'insensitive' }
    if (query.model) where.model = { contains: query.model, mode: 'insensitive' }
    if (query.contactId) {
      where.tradeInContacts = { some: { contactId: query.contactId } }
    }
    if (query.search) {
      where.OR = [
        { make: { contains: query.search, mode: 'insensitive' } },
        { model: { contains: query.search, mode: 'insensitive' } },
        { vin: { contains: query.search, mode: 'insensitive' } },
        { registrationNo: { contains: query.search, mode: 'insensitive' } },
      ]
    }

    const [items, total] = await Promise.all([
      prisma.tradeIn.findMany({
        where,
        include: tradeInInclude,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.tradeIn.count({ where }),
    ])

    return {
      items: await Promise.all(items.map(toTradeInResponse)),
      pagination: buildPaginationMeta(total, { page: query.page, limit: query.limit, sortOrder: query.sortOrder }),
    }
  }

  async getById(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
      include: tradeInInclude,
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id)
    }

    return await toTradeInResponse(tradeIn)
  }

  async update(request: FastifyRequest, id: string, input: UpdateTradeInInput) {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id)
    }

    // Verify branch access if changing branch
    if (input.branchId && input.branchId !== tradeIn.branchId) {
      if (!canAccessBranch(request, input.branchId)) {
        throw new ForbiddenError('You do not have access to move trade-ins to this branch')
      }
    }

    const userId = (request as any).userId

    let updated = await prisma.tradeIn.update({
      where: { id },
      data: {
        branchId: input.branchId,
        vin: input.vin,
        make: input.make,
        model: input.model,
        variant: input.variant,
        year: input.year,
        bodyType: input.bodyType,
        engineSize: input.engineSize,
        fuelType: input.fuelType,
        transmission: input.transmission,
        drivetrain: input.drivetrain,
        mileage: input.mileage,
        mileageUnit: input.mileageUnit,
        exteriorColor: input.exteriorColor,
        interiorColor: input.interiorColor,
        registrationNo: input.registrationNo,
        exteriorCondition: input.exteriorCondition,
        interiorCondition: input.interiorCondition,
        mechanicalCondition: input.mechanicalCondition,
        overallCondition: input.overallCondition,
        hasServiceHistory: input.hasServiceHistory,
        hasDamage: input.hasDamage,
        damageDescription: input.damageDescription,
        marketValue: input.marketValue,
        offeredValue: input.offeredValue,
        acceptedValue: input.acceptedValue,
        currency: input.currency,
        customerNotes: input.customerNotes,
        appraisalNotes: input.appraisalNotes,
        internalNotes: input.internalNotes,
      },
      include: tradeInInclude,
    })

    // Check for auto-progression (only for PENDING status)
    const progression = await checkTradeInAutoProgression(updated, tenantId)
    let autoProgressed = false
    let previousStatus: string | null = null

    if (progression.shouldProgress && progression.newStatus) {
      previousStatus = updated.status

      // Update status with auto-progression
      const statusUpdateData: any = { status: progression.newStatus }

      // If progressing to APPROVED or PENDING_APPROVAL, set appraisal timestamp
      if (['APPROVED', 'PENDING_APPROVAL'].includes(progression.newStatus)) {
        statusUpdateData.appraisedAt = new Date()
        statusUpdateData.appraisedBy = userId
      }

      // Add note about auto-progression
      statusUpdateData.internalNotes = updated.internalNotes
        ? `${updated.internalNotes}\n[${new Date().toISOString()}] Auto-progressed: ${progression.reason}`
        : `[${new Date().toISOString()}] Auto-progressed: ${progression.reason}`

      updated = await prisma.tradeIn.update({
        where: { id },
        data: statusUpdateData,
        include: tradeInInclude,
      })

      autoProgressed = true
    }

    const response = await toTradeInResponse(updated)

    // Add auto-progression info to response
    return {
      ...response,
      autoProgressed,
      previousStatus,
      progressionReason: progression.reason,
    }
  }

  async updateStatus(request: FastifyRequest, id: string, input: UpdateTradeInStatusInput) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId
    const branchFilter = getBranchFilter(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id)
    }

    // Validate status transition
    const validTransitions: Record<string, string[]> = {
      PENDING: ['APPRAISED', 'CANCELLED'],
      APPRAISED: ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED'],
      PENDING_APPROVAL: ['APPROVED', 'REJECTED'],
      APPROVED: ['COMPLETED', 'CANCELLED'],
      REJECTED: ['PENDING'], // Can resubmit
      COMPLETED: [], // Terminal
      CANCELLED: [], // Terminal
    }

    if (!validTransitions[tradeIn.status]?.includes(input.status)) {
      throw new BadRequestError(`Cannot transition from ${tradeIn.status} to ${input.status}`)
    }

    // Update with status-specific fields
    const updateData: any = { status: input.status }

    if (input.status === 'APPRAISED') {
      updateData.appraisedAt = new Date()
      updateData.appraisedBy = userId
    }

    if (input.notes) {
      updateData.internalNotes = tradeIn.internalNotes
        ? `${tradeIn.internalNotes}\n[${new Date().toISOString()}] ${input.notes}`
        : `[${new Date().toISOString()}] ${input.notes}`
    }

    const updated = await prisma.tradeIn.update({
      where: { id },
      data: updateData,
      include: tradeInInclude,
    })

    return await toTradeInResponse(updated)
  }

  async delete(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id)
    }

    await prisma.tradeIn.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  /**
   * Convert an approved trade-in to a Vehicle in inventory
   */
  async convertToVehicle(
    request: FastifyRequest,
    tradeInId: string
  ): Promise<{
    tradeIn: any
    vehicle: any
  }> {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId
    const branchFilter = getBranchFilter(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null, ...branchFilter },
      include: {
        branch: true,
        tradeInMedia: { where: { deletedAt: null } },
        tradeInContacts: {
          include: {
            contact: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
          },
          orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }],
        },
      },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId)
    }

    if (tradeIn.status !== 'APPROVED') {
      throw new BadRequestError(`Trade-in must be APPROVED before conversion. Current status: ${tradeIn.status}`)
    }

    if (tradeIn.convertedVehicleId) {
      throw new ConflictError(`Trade-in already converted to vehicle ${tradeIn.convertedVehicleId}`)
    }

    // Generate stock number
    const stockNumber = await generateStockNumber(tenantId)

    // Use transaction for atomicity
    const result = await prisma.$transaction(async (tx) => {
      // Create Vehicle from trade-in data
      const vehicle = await tx.vehicle.create({
        data: {
          tenantId,
          branchId: tradeIn.branchId,
          vin: tradeIn.vin,
          stockNumber,
          registrationNo: tradeIn.registrationNo,
          make: tradeIn.make,
          model: tradeIn.model,
          variant: tradeIn.variant,
          year: tradeIn.year,
          bodyType: tradeIn.bodyType,
          engineSize: tradeIn.engineSize,
          fuelType: tradeIn.fuelType,
          transmission: tradeIn.transmission,
          drivetrain: tradeIn.drivetrain,
          mileage: tradeIn.mileage,
          mileageUnit: tradeIn.mileageUnit,
          exteriorColor: tradeIn.exteriorColor,
          interiorColor: tradeIn.interiorColor,

          // Pricing: accepted value becomes cost price
          costPrice: tradeIn.acceptedValue || tradeIn.offeredValue,
          currency: tradeIn.currency,

          // Status and condition
          status: 'IN_STOCK',
          condition: 'Used', // Trade-ins are always used

          // Description from notes
          description: tradeIn.customerNotes
            ? `Trade-in from customer. ${tradeIn.customerNotes}`
            : 'Trade-in from customer.',
          notes: tradeIn.appraisalNotes,

          // Source tracking
          source: 'Trade-In',
          sourceId: tradeInId,
          purchaseDate: new Date(),

          // Audit
          createdBy: userId,
        },
      })

      // Copy media items
      if (tradeIn.tradeInMedia && tradeIn.tradeInMedia.length > 0) {
        await tx.vehicleMediaItem.createMany({
          data: tradeIn.tradeInMedia.map((item: any, index: number) => ({
            vehicleId: vehicle.id,
            tenantId,
            type: item.type === 'PHOTO' ? 'PHOTO' : item.type === 'VIDEO' ? 'VIDEO' : 'DOCUMENT',
            filename: item.filename,
            url: item.url, // Same storage key
            thumbnailUrl: item.thumbnailUrl,
            mimeType: item.mimeType,
            size: item.size,
            sortOrder: index,
            isPrimary: item.isPrimary,
            caption: item.caption,
            altText: item.altText,
            width: item.width,
            height: item.height,
            uploadedBy: userId,
          })),
        })
      }

      // Update trade-in with conversion info
      const updatedTradeIn = await tx.tradeIn.update({
        where: { id: tradeInId },
        data: {
          convertedVehicleId: vehicle.id,
          convertedAt: new Date(),
          convertedBy: userId,
          status: 'COMPLETED',
          internalNotes: tradeIn.internalNotes
            ? `${tradeIn.internalNotes}\n[${new Date().toISOString()}] Converted to vehicle ${stockNumber}`
            : `[${new Date().toISOString()}] Converted to vehicle ${stockNumber}`,
        },
        include: tradeInInclude,
      })

      return { tradeIn: updatedTradeIn, vehicle }
    })

    // Send notification
    const primaryContact = tradeIn.tradeInContacts?.find((c: any) => c.isPrimary)
    if (primaryContact) {
      await notificationDispatcher
        .dispatch({
          type: 'trade_in_converted',
          tenantId,
          userId: primaryContact.contactId,
          title: 'Trade-In Added to Inventory',
          message: `Your ${tradeIn.make} ${tradeIn.model} has been added to our inventory as stock #${stockNumber}`,
          link: `/automotive/vehicles/${result.vehicle.id}`,
          metadata: {
            tradeInId,
            vehicleId: result.vehicle.id,
            stockNumber,
          },
        })
        .catch((err) => console.error('Failed to notify customer:', err))
    }

    return {
      tradeIn: await toTradeInResponse(result.tradeIn),
      vehicle: result.vehicle, // Will be transformed by caller
    }
  }

  /**
   * List trade-ins that can be linked to a deal
   * Filters out those already linked to other deals
   */
  async listAvailableForDeal(
    tenantId: string,
    filters: { search?: string; contactId?: string; excludeDealId?: string }
  ) {
    const { search, contactId, excludeDealId } = filters

    const tradeIns = await prisma.tradeIn.findMany({
      where: {
        tenantId,
        deletedAt: null,
        // Allow all active statuses - unappraised trade-ins contribute R0 to deal value
        // This allows linking trade-ins early while appraisal is in progress
        status: { notIn: ['CANCELLED'] },
        // Exclude trade-ins already linked to other deals
        NOT: {
          dealTradeIns: {
            some: excludeDealId ? { NOT: { dealId: excludeDealId } } : {},
          },
        },
        // Optional filters
        ...(search && {
          OR: [
            { vin: { contains: search, mode: 'insensitive' } },
            { registrationNo: { contains: search, mode: 'insensitive' } },
            { make: { contains: search, mode: 'insensitive' } },
            { model: { contains: search, mode: 'insensitive' } },
          ],
        }),
        ...(contactId && {
          tradeInContacts: {
            some: { contactId },
          },
        }),
      },
      include: tradeInInclude,
      orderBy: { createdAt: 'desc' },
      take: 50,
    })

    return await Promise.all(tradeIns.map(toTradeInResponse))
  }

  // ============================================
  // Finance/Settlement Methods (Phase 1)
  // ============================================

  /**
   * Update finance information (outstanding finance, lien holder details)
   */
  async updateFinanceInfo(request: FastifyRequest, id: string, input: UpdateFinanceInfoInput) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId
    const userName = (request as any).user?.firstName + ' ' + (request as any).user?.lastName || 'Unknown'
    const branchFilter = getBranchFilter(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id)
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.tradeIn.update({
        where: { id },
        data: {
          hasOutstandingFinance: input.hasOutstandingFinance,
          outstandingFinanceAmount: input.outstandingFinanceAmount,
          lienHolderName: input.lienHolderName,
          lienHolderPhone: input.lienHolderPhone,
          lienHolderAccountNo: input.lienHolderAccountNo,
          lienHolderEmail: input.lienHolderEmail,
          // Auto-set clearance status if finance is flagged
          clearanceStatus:
            input.hasOutstandingFinance && tradeIn.clearanceStatus === 'NOT_REQUIRED'
              ? 'PENDING_REQUEST'
              : tradeIn.clearanceStatus,
        },
        include: tradeInInclude,
      })

      // Log activity
      await tx.tradeInActivity.create({
        data: {
          tradeInId: id,
          tenantId,
          type: 'FINANCE_UPDATED',
          description: input.hasOutstandingFinance
            ? `Outstanding finance marked: ${input.lienHolderName || 'Unknown lender'}`
            : 'Outstanding finance cleared',
          metadata: {
            hasOutstandingFinance: input.hasOutstandingFinance,
            outstandingFinanceAmount: input.outstandingFinanceAmount,
            lienHolderName: input.lienHolderName,
          },
          userId,
          userName,
        },
      })

      return result
    })

    return await toTradeInResponse(updated)
  }

  /**
   * Update settlement information
   */
  async updateSettlementInfo(request: FastifyRequest, id: string, input: UpdateSettlementInfoInput) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId
    const userName = (request as any).user?.firstName + ' ' + (request as any).user?.lastName || 'Unknown'
    const branchFilter = getBranchFilter(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id)
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.tradeIn.update({
        where: { id },
        data: {
          settlementAmount: input.settlementAmount,
          settlementDate: input.settlementDate,
          settlementMethod: input.settlementMethod,
          settlementReference: input.settlementReference,
          settlementNotes: input.settlementNotes,
        },
        include: tradeInInclude,
      })

      // Log activity
      await tx.tradeInActivity.create({
        data: {
          tradeInId: id,
          tenantId,
          type: 'SETTLEMENT_UPDATED',
          description: input.settlementAmount
            ? `Settlement recorded: R${input.settlementAmount.toFixed(2)} via ${input.settlementMethod || 'unspecified'}`
            : 'Settlement information updated',
          metadata: {
            settlementAmount: input.settlementAmount,
            settlementMethod: input.settlementMethod,
            settlementDate: input.settlementDate,
            settlementReference: input.settlementReference,
          },
          userId,
          userName,
        },
      })

      return result
    })

    return await toTradeInResponse(updated)
  }

  /**
   * Request clearance letter from lien holder
   */
  async requestClearance(request: FastifyRequest, id: string, input: RequestClearanceInput) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId
    const userName = (request as any).user?.firstName + ' ' + (request as any).user?.lastName || 'Unknown'
    const branchFilter = getBranchFilter(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id)
    }

    if (!tradeIn.hasOutstandingFinance) {
      throw new BadRequestError('Trade-in does not have outstanding finance')
    }

    if (tradeIn.clearanceStatus === 'RECEIVED' || tradeIn.clearanceStatus === 'CLEARED') {
      throw new BadRequestError('Clearance already received or completed')
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.tradeIn.update({
        where: { id },
        data: {
          clearanceStatus: 'REQUESTED',
          clearanceRequestedAt: new Date(),
        },
        include: tradeInInclude,
      })

      // Log activity
      await tx.tradeInActivity.create({
        data: {
          tradeInId: id,
          tenantId,
          type: 'CLEARANCE_REQUESTED',
          description: `Clearance requested from ${tradeIn.lienHolderName || 'lien holder'}`,
          metadata: {
            lienHolderName: tradeIn.lienHolderName,
            lienHolderEmail: tradeIn.lienHolderEmail,
            notes: input.notes,
          },
          userId,
          userName,
        },
      })

      return result
    })

    return await toTradeInResponse(updated)
  }

  /**
   * Mark clearance as received
   */
  async receiveClearance(request: FastifyRequest, id: string, input: ReceiveClearanceInput) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId
    const userName = (request as any).user?.firstName + ' ' + (request as any).user?.lastName || 'Unknown'
    const branchFilter = getBranchFilter(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id)
    }

    if (tradeIn.clearanceStatus === 'NOT_REQUIRED') {
      throw new BadRequestError('Trade-in does not require clearance')
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.tradeIn.update({
        where: { id },
        data: {
          clearanceStatus: 'RECEIVED',
          clearanceReceivedAt: new Date(),
          clearanceDocumentUrl: input.clearanceDocumentUrl,
        },
        include: tradeInInclude,
      })

      // Log activity
      await tx.tradeInActivity.create({
        data: {
          tradeInId: id,
          tenantId,
          type: 'CLEARANCE_RECEIVED',
          description: 'Clearance letter received from lien holder',
          metadata: {
            documentUrl: input.clearanceDocumentUrl,
            notes: input.notes,
          },
          userId,
          userName,
        },
      })

      return result
    })

    return await toTradeInResponse(updated)
  }

  /**
   * Mark clearance as complete (finance fully settled)
   */
  async completeClearance(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId
    const userName = (request as any).user?.firstName + ' ' + (request as any).user?.lastName || 'Unknown'
    const branchFilter = getBranchFilter(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id)
    }

    if (tradeIn.clearanceStatus !== 'RECEIVED') {
      throw new BadRequestError('Clearance must be received before it can be marked complete')
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.tradeIn.update({
        where: { id },
        data: {
          clearanceStatus: 'CLEARED',
          hasOutstandingFinance: false, // Finance is now clear
        },
        include: tradeInInclude,
      })

      // Log activity
      await tx.tradeInActivity.create({
        data: {
          tradeInId: id,
          tenantId,
          type: 'STATUS_CHANGED',
          description: 'Finance clearance completed - vehicle is now clear of all liens',
          metadata: {
            previousClearanceStatus: 'RECEIVED',
            newClearanceStatus: 'CLEARED',
          },
          userId,
          userName,
        },
      })

      return result
    })

    return await toTradeInResponse(updated)
  }

  // ============================================
  // Activity Methods (Phase 2)
  // ============================================

  /**
   * Add a comment/note to trade-in activity log
   */
  async addComment(request: FastifyRequest, id: string, comment: string) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId
    const userName = (request as any).user?.firstName + ' ' + (request as any).user?.lastName || 'Unknown'
    const branchFilter = getBranchFilter(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id)
    }

    await prisma.tradeInActivity.create({
      data: {
        tradeInId: id,
        tenantId,
        type: 'COMMENT',
        description: comment,
        userId,
        userName,
      },
    })

    // Return updated trade-in with activities
    const updated = await prisma.tradeIn.findFirst({
      where: { id },
      include: tradeInInclude,
    })

    return await toTradeInResponse(updated)
  }

  /**
   * Get full activity history for a trade-in
   */
  async getActivities(request: FastifyRequest, id: string, limit = 50, offset = 0) {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
      select: { id: true },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id)
    }

    const [activities, total] = await Promise.all([
      prisma.tradeInActivity.findMany({
        where: { tradeInId: id, tenantId },
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limit,
      }),
      prisma.tradeInActivity.count({
        where: { tradeInId: id, tenantId },
      }),
    ])

    return {
      items: activities.map((a) => ({
        id: a.id,
        type: a.type,
        description: a.description,
        metadata: a.metadata,
        userId: a.userId,
        userName: a.userName,
        createdAt: a.createdAt.toISOString(),
      })),
      total,
    }
  }

  /**
   * Get action-based overview for trade-ins
   * Returns items grouped by action needed, not just status
   */
  async getOverview(request: FastifyRequest, query: OverviewQuery) {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    // Build base where clause
    const baseWhere: Prisma.TradeInWhereInput = {
      tenantId,
      deletedAt: null,
      ...branchFilter,
    }

    // Allow further filtering by branchId
    if (query.branchId) {
      if (!canAccessBranch(request, query.branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      baseWhere.branchId = query.branchId
    }

    // Get tenant settings for progression checks
    const settings = await getTradeInSettings(tenantId)

    // Calculate date ranges
    const now = new Date()
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const staleThreshold = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

    // Fetch all active trade-ins (not in terminal statuses)
    const activeStatuses: TradeInStatus[] = [
      TradeInStatus.PENDING,
      TradeInStatus.APPRAISED,
      TradeInStatus.PENDING_APPROVAL,
      TradeInStatus.APPROVED,
    ]
    const activeTradeIns = await prisma.tradeIn.findMany({
      where: {
        ...baseWhere,
        status: { in: activeStatuses },
      },
      include: tradeInInclude,
      orderBy: { createdAt: 'desc' },
    })

    // Get photo counts for each trade-in
    const tradeInIds = activeTradeIns.map((t) => t.id)
    const photoCounts = await prisma.tradeInMediaItem.groupBy({
      by: ['tradeInId'],
      where: {
        tradeInId: { in: tradeInIds },
        deletedAt: null,
        type: 'PHOTO',
      },
      _count: true,
    })
    const photoCountMap = new Map(photoCounts.map((p) => [p.tradeInId, p._count]))

    // Get damage photo counts for each trade-in
    const damagePhotoCounts = await prisma.tradeInMediaItem.groupBy({
      by: ['tradeInId'],
      where: {
        tradeInId: { in: tradeInIds },
        deletedAt: null,
        type: 'PHOTO',
        category: 'damage',
      },
      _count: true,
    })
    const damagePhotoMap = new Map(damagePhotoCounts.map((d) => [d.tradeInId, d._count]))

    // Categorize trade-ins by action needed
    const readyToProgress: any[] = []
    const blocked: any[] = []
    const pendingApproval: any[] = []
    const needsAttention: any[] = []

    for (const tradeIn of activeTradeIns) {
      const photoCount = photoCountMap.get(tradeIn.id) || 0
      const damagePhotoCount = damagePhotoMap.get(tradeIn.id) || 0
      const contactCount = tradeIn.tradeInContacts?.length || 0
      const daysSinceCreated = Math.floor((now.getTime() - tradeIn.createdAt.getTime()) / (24 * 60 * 60 * 1000))
      const daysSinceUpdated = Math.floor((now.getTime() - tradeIn.updatedAt.getTime()) / (24 * 60 * 60 * 1000))

      // Build response object
      const tradeInResponse = await toTradeInResponse(tradeIn)
      const enrichedTradeIn = {
        ...tradeInResponse,
        photoCount,
        daysSinceCreated,
        daysSinceUpdated,
      }

      // Handle PENDING_APPROVAL status
      if (tradeIn.status === 'PENDING_APPROVAL') {
        pendingApproval.push(enrichedTradeIn)
        continue
      }

      // Handle APPROVED status - check if ready for completion
      if (tradeIn.status === 'APPROVED') {
        // Check if finance is resolved (if applicable)
        if (tradeIn.hasOutstandingFinance && tradeIn.clearanceStatus !== 'CLEARED') {
          blocked.push({
            ...enrichedTradeIn,
            blockers: ['Finance clearance pending'],
          })
        } else {
          readyToProgress.push({
            ...enrichedTradeIn,
            suggestedAction: 'convert_to_inventory',
          })
        }
        continue
      }

      // Handle PENDING status - check for blockers
      const blockers = this.getTradeInBlockers(tradeIn, photoCount, damagePhotoCount, contactCount, settings)

      if (blockers.length === 0) {
        // Ready to auto-progress to PENDING_APPROVAL or APPROVED
        const belowThreshold =
          settings.approvalThreshold !== null &&
          tradeIn.offeredValue !== null &&
          Number(tradeIn.offeredValue) < settings.approvalThreshold

        readyToProgress.push({
          ...enrichedTradeIn,
          suggestedAction: belowThreshold ? 'auto_approve' : 'submit_for_approval',
          canAutoApprove: belowThreshold,
        })
      } else {
        // Check if stale (>7 days without progress)
        const isStale = daysSinceUpdated > 7

        if (isStale) {
          needsAttention.push({
            ...enrichedTradeIn,
            issues: [`Stale - ${daysSinceUpdated} days without updates`, ...blockers],
          })
        } else {
          blocked.push({
            ...enrichedTradeIn,
            blockers,
          })
        }
      }
    }

    // Get stats for this week
    const [newThisWeek, completedThisWeek, rejectedThisWeek] = await Promise.all([
      prisma.tradeIn.count({
        where: { ...baseWhere, createdAt: { gte: weekAgo } },
      }),
      prisma.tradeIn.count({
        where: { ...baseWhere, status: 'COMPLETED', updatedAt: { gte: weekAgo } },
      }),
      prisma.tradeIn.count({
        where: { ...baseWhere, status: 'REJECTED', updatedAt: { gte: weekAgo } },
      }),
    ])

    // Calculate total pending approval value
    const pendingApprovalValue = pendingApproval.reduce((sum, t) => sum + (t.offeredValue || 0), 0)

    return {
      stats: {
        needsAttention: needsAttention.length,
        pendingApproval: pendingApproval.length,
        pendingApprovalValue,
        readyToProgress: readyToProgress.length,
        blocked: blocked.length,
        thisWeek: {
          new: newThisWeek,
          completed: completedThisWeek,
          rejected: rejectedThisWeek,
        },
      },
      readyToProgress: readyToProgress.slice(0, 10), // Limit to 10 for overview
      pendingApproval: pendingApproval.slice(0, 10),
      blocked: blocked.slice(0, 10),
      needsAttention: needsAttention.slice(0, 10),
    }
  }

  /**
   * Get list of blockers preventing a trade-in from progressing
   */
  private getTradeInBlockers(
    tradeIn: any,
    photoCount: number,
    damagePhotoCount: number,
    contactCount: number,
    settings: TradeInSettings
  ): string[] {
    const blockers: string[] = []

    // Intake requirements
    if (!tradeIn.make || !tradeIn.model || !tradeIn.year) {
      blockers.push('Missing vehicle details')
    }
    if (!tradeIn.mileage || tradeIn.mileage <= 0) {
      blockers.push('Missing mileage')
    }
    if (!tradeIn.branchId) {
      blockers.push('Missing branch')
    }
    if (contactCount === 0) {
      blockers.push('Missing contact')
    }

    // Appraisal requirements
    if (settings.requireVinBeforeAppraisal && !tradeIn.vin) {
      blockers.push('Missing VIN')
    }
    if (tradeIn.offeredValue === null || tradeIn.offeredValue === undefined) {
      blockers.push('Missing offered value')
    }

    // Condition ratings
    for (const rating of settings.requiredConditionRatings) {
      const field = `${rating}Condition`
      if (tradeIn[field] === null || tradeIn[field] === undefined) {
        blockers.push(`Missing ${rating} condition rating`)
      }
    }

    // Photo requirements
    if (photoCount < settings.minPhotosRequired) {
      blockers.push(`Need ${settings.minPhotosRequired - photoCount} more photos`)
    }

    // Damage requirements
    if (tradeIn.hasDamage) {
      if (!tradeIn.damageDescription) {
        blockers.push('Missing damage description')
      }
      if (settings.requireDamagePhotos && damagePhotoCount === 0) {
        blockers.push('Missing damage photos')
      }
    }

    return blockers
  }
}
