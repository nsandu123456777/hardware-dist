import type { FastifyRequest } from 'fastify'

import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { NotFoundError, BadRequestError } from '../../utils/errors.js'
import { getBranchFilter } from '../../utils/branchAccess.js'
import { notificationsService } from '../notifications/notifications.service.js'
import { notificationDispatcher } from '../notifications/notification-dispatcher.service.js'
import { contactFinancialService } from '../contacts/contact-financial.service.js'
import { contactScoringService } from '../contacts/contact-scoring.service.js'
import { vehicleStatusService } from '../automotive/vehicles/index.js'
import { dealStageService } from '../deal-stage/deal-stage.service.js'
import { logger } from '../../utils/logger.js'
import type {
  CreateDealInput,
  UpdateDealInput,
  ListDealsQuery,
  DealResponse,
  DealListResponse,
  DealContactResponse,
  DealAssigneeResponse,
  DealTradeInResponse,
  DealContactInput,
  DealAssigneeInput,
  KanbanResponse,
  KanbanStageResponse,
  StageHistoryResponse,
  TimelineItem,
  TimelineResponse,
  TimelineActivity,
  TimelineStageChange,
  TimelineQuoteEvent,
} from './deal.schema.js'

// Type for deal contact from Prisma
type PrismaDealContact = {
  id: string
  contactId: string
  role: string | null
  isPrimary: boolean
  contact: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
}

// Type for deal assignee from Prisma
type PrismaDealAssignee = {
  id: string
  userId: string
  role: string | null
  isPrimary: boolean
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

// Helper to ensure exactly one primary in array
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

// Type for Prisma deal with all relations for response transformation
type PrismaDealWithRelations = {
  id: string
  name: string
  description: string | null
  value: Prisma.Decimal
  currency: string
  pipelineId: string
  stageId: string
  expectedCloseDate: Date | null
  actualCloseDate: Date | null
  probability: number | null
  isWon: boolean | null
  isLost: boolean | null
  lostReason: string | null
  contactId: string | null
  productId: string | null
  ownerId: string
  stageEnteredAt: Date
  customFields: unknown
  tags: string[]
  createdBy: string
  createdAt: Date
  updatedAt: Date
  productQuantity: Prisma.Decimal | null
  productVariableValues: unknown
  productCalculation: unknown
  vehicleId: string | null
  branchId: string | null
  vehicle?: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
    listPrice: Prisma.Decimal | null
  } | null
  branch?: {
    id: string
    name: string
    code: string
  } | null
  stage?: {
    id: string
    name: string
    color: string
    probability: number
  }
  pipeline?: {
    id: string
    name: string
  }
  contact?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  } | null
  company?: {
    id: string
    name: string
  } | null
  product?: {
    id: string
    name: string
    basePrice: Prisma.Decimal
    sku: string | null
  } | null
  owner?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  dealContacts?: PrismaDealContact[]
  dealAssignees?: PrismaDealAssignee[]
  dealTradeIns?: {
    id: string
    tradeInId: string
    isPrimary: boolean
    tradeIn: {
      id: string
      vin: string | null
      registrationNo: string | null
      make: string
      model: string
      year: number
      mileage: number
      offeredValue: Prisma.Decimal | null
      acceptedValue: Prisma.Decimal | null
      status: string
    }
  }[]
}

// Helper to convert Prisma deal to response
function toDealResponse(deal: PrismaDealWithRelations): DealResponse {
  // Transform deal contacts to response format
  const contacts: DealContactResponse[] = (deal.dealContacts || []).map((dc) => ({
    id: dc.id,
    contactId: dc.contactId,
    role: dc.role,
    isPrimary: dc.isPrimary,
    contact: dc.contact,
  }))

  // Transform deal assignees to response format
  const assignees: DealAssigneeResponse[] = (deal.dealAssignees || []).map((da) => ({
    id: da.id,
    userId: da.userId,
    role: da.role,
    isPrimary: da.isPrimary,
    user: da.user,
  }))

  // Transform trade-ins to response format
  const tradeIns: DealTradeInResponse[] = (deal.dealTradeIns || []).map((dt) => ({
    id: dt.id,
    tradeInId: dt.tradeInId,
    isPrimary: dt.isPrimary,
    tradeIn: {
      id: dt.tradeIn.id,
      vin: dt.tradeIn.vin,
      registrationNo: dt.tradeIn.registrationNo,
      make: dt.tradeIn.make,
      model: dt.tradeIn.model,
      year: dt.tradeIn.year,
      mileage: dt.tradeIn.mileage,
      offeredValue: dt.tradeIn.offeredValue ? Number(dt.tradeIn.offeredValue) : null,
      acceptedValue: dt.tradeIn.acceptedValue ? Number(dt.tradeIn.acceptedValue) : null,
      status: dt.tradeIn.status,
    },
  }))

  // Calculate trade-in total (use acceptedValue, fall back to offeredValue)
  const tradeInTotal = tradeIns.reduce((sum, ti) => {
    const value = ti.tradeIn.acceptedValue ?? ti.tradeIn.offeredValue ?? 0
    return sum + value
  }, 0)

  // Calculate net deal value
  const dealValue = Number(deal.value)
  const netDealValue = dealValue - tradeInTotal

  return {
    id: deal.id,
    name: deal.name,
    description: deal.description,
    value: Number(deal.value),
    currency: deal.currency,
    pipelineId: deal.pipelineId,
    stageId: deal.stageId,
    expectedCloseDate: deal.expectedCloseDate,
    actualCloseDate: deal.actualCloseDate,
    probability: deal.probability,
    isWon: deal.isWon,
    isLost: deal.isLost,
    lostReason: deal.lostReason,
    contactId: deal.contactId,
    productId: deal.productId,
    ownerId: deal.ownerId,
    stageEnteredAt: deal.stageEnteredAt,
    customFields: (deal.customFields ?? {}) as Record<string, unknown>,
    tags: deal.tags,
    createdBy: deal.createdBy,
    createdAt: deal.createdAt,
    updatedAt: deal.updatedAt,
    // Product configuration fields
    productQuantity: deal.productQuantity ? Number(deal.productQuantity) : null,
    productVariableValues: (deal.productVariableValues ?? null) as Record<string, unknown> | null,
    productCalculation: (deal.productCalculation ?? null) as Record<string, unknown> | null,
    // Automotive extensions
    vehicleId: deal.vehicleId,
    branchId: deal.branchId,
    vehicle: deal.vehicle
      ? {
          id: deal.vehicle.id,
          stockNumber: deal.vehicle.stockNumber,
          make: deal.vehicle.make,
          model: deal.vehicle.model,
          year: deal.vehicle.year,
          listPrice: Number(deal.vehicle.listPrice),
        }
      : undefined,
    branch: deal.branch
      ? {
          id: deal.branch.id,
          name: deal.branch.name,
          code: deal.branch.code,
        }
      : undefined,
    stage: deal.stage,
    pipeline: deal.pipeline,
    contact: deal.contact ?? undefined,
    company: deal.company ?? undefined,
    product: deal.product
      ? {
          id: deal.product.id,
          name: deal.product.name,
          price: Number(deal.product.basePrice),
          sku: deal.product.sku,
        }
      : undefined,
    owner: deal.owner,
    // Multi-contact and multi-assignee
    contacts,
    assignees,
    // Trade-in integration
    tradeIns,
    tradeInTotal,
    netDealValue,
  }
}

// Common include pattern for deal queries
const dealInclude = {
  stage: { select: { id: true, name: true, color: true, probability: true } },
  pipeline: { select: { id: true, name: true } },
  contact: { select: { id: true, firstName: true, lastName: true, email: true } },

  product: { select: { id: true, name: true, basePrice: true, sku: true } },
  owner: { select: { id: true, firstName: true, lastName: true, email: true } },
  vehicle: {
    select: {
      id: true,
      stockNumber: true,
      make: true,
      model: true,
      year: true,
      listPrice: true,
    },
  },
  branch: {
    select: {
      id: true,
      name: true,
      code: true,
    },
  },
  dealContacts: {
    include: {
      contact: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
    orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }],
  },
  dealAssignees: {
    include: {
      user: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
    orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }],
  },
  dealTradeIns: {
    include: {
      tradeIn: {
        select: {
          id: true,
          vin: true,
          registrationNo: true,
          make: true,
          model: true,
          year: true,
          mileage: true,
          offeredValue: true,
          acceptedValue: true,
          status: true,
        },
      },
    },
    orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }],
  },
}

export class DealService {
  /**
   * Get branch filter for deals - handles nullable branchId
   * Deals without a branch (branchId=null) are visible to all users with deal access
   * Branch-specific deals are only visible to users with access to that branch
   */
  private getDealBranchFilter(request: FastifyRequest): Record<string, unknown> {
    const branchFilter = getBranchFilter(request)

    // If no branch filter (corporate/owner users), return empty - they see all deals
    if (!branchFilter.branchId) {
      return {}
    }

    // For branch users: show deals that either:
    // 1. Have no branch assigned (branchId is null) - legacy/unassigned deals
    // 2. Belong to one of the user's accessible branches
    const branchCondition = branchFilter.branchId

    return {
      OR: [{ branchId: null }, { branchId: branchCondition }],
    }
  }

  /**
   * List deals with filtering and pagination
   */
  async list(request: FastifyRequest, query: ListDealsQuery): Promise<DealListResponse> {
    const tenantId = request.tenant!.id
    const { page, limit, sortBy, sortOrder, ...filters } = query

    // Build base where clause
    const where: Prisma.DealWhereInput = {
      tenantId,
      deletedAt: null,
    }

    // Apply branch access filtering (deals have nullable branchId)
    // If explicit branchId filter is provided, use that instead of the access filter
    if (filters.branchId) {
      where.branchId = filters.branchId
    } else {
      const branchFilter = this.getDealBranchFilter(request)
      if (branchFilter.OR) {
        where.AND = where.AND ? [...(where.AND as Prisma.DealWhereInput[]), branchFilter] : [branchFilter]
      }
    }

    if (filters.pipelineId) where.pipelineId = filters.pipelineId
    if (filters.stageId) where.stageId = filters.stageId
    if (filters.ownerId) where.ownerId = filters.ownerId
    if (filters.contactId) where.contactId = filters.contactId
    if (filters.vehicleId) where.vehicleId = filters.vehicleId
    if (filters.isWon !== undefined) where.isWon = filters.isWon
    if (filters.isLost !== undefined) where.isLost = filters.isLost

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ]
    }

    if (filters.minValue !== undefined || filters.maxValue !== undefined) {
      where.value = {}
      if (filters.minValue !== undefined) (where.value as Record<string, number>).gte = filters.minValue
      if (filters.maxValue !== undefined) (where.value as Record<string, number>).lte = filters.maxValue
    }

    // Get total count
    const total = await prisma.deal.count({ where: where as Prisma.DealWhereInput })

    // Get deals
    const deals = await prisma.deal.findMany({
      where: where as Prisma.DealWhereInput,
      include: dealInclude,
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
    })

    return {
      deals: deals.map(toDealResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  /**
   * Get deal by ID
   */
  async getById(request: FastifyRequest, id: string): Promise<DealResponse> {
    const tenantId = request.tenant!.id

    const deal = await prisma.deal.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: dealInclude,
    })

    if (!deal) {
      throw new NotFoundError('Deal', id)
    }

    const response = toDealResponse(deal)

    // R.12 commercial chain (NSA fork): surface the source invoice (scalar link)
    if (deal.sourceInvoiceId) {
      const sourceInvoice = await prisma.invoice.findFirst({
        where: { id: deal.sourceInvoiceId, tenantId },
        select: { id: true, invoiceNumber: true },
      })
      response.sourceInvoiceId = deal.sourceInvoiceId
      response.sourceInvoice = sourceInvoice
    }

    return response
  }

  /**
   * Create a new deal
   */
  async create(request: FastifyRequest, data: CreateDealInput): Promise<DealResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Verify pipeline and stage exist and belong to tenant
    const pipeline = await prisma.pipeline.findFirst({
      where: { id: data.pipelineId, tenantId, deletedAt: null },
      include: { stages: true },
    })

    if (!pipeline) {
      throw new NotFoundError('Pipeline', data.pipelineId)
    }

    const stage = pipeline.stages.find((s) => s.id === data.stageId)
    if (!stage) {
      throw new BadRequestError(`Stage ${data.stageId} does not belong to pipeline ${data.pipelineId}`)
    }

    // Verify contact belongs to tenant if provided
    if (data.contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: data.contactId, tenantId, deletedAt: null },
      })
      if (!contact) {
        throw new NotFoundError('Contact', data.contactId)
      }
    }

    // Verify product belongs to tenant if provided
    if (data.productId) {
      const product = await prisma.product.findFirst({
        where: { id: data.productId, tenantId, deletedAt: null },
      })
      if (!product) {
        throw new NotFoundError('Product', data.productId)
      }
    }

    // Verify vehicle belongs to tenant if provided
    if (data.vehicleId) {
      await vehicleStatusService.validateForDeal(data.vehicleId, tenantId)
    }

    // Verify branch belongs to tenant if provided
    if (data.branchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: data.branchId, tenantId, deletedAt: null },
      })
      if (!branch) {
        throw new NotFoundError('Branch', data.branchId)
      }
    }

    // Verify owner belongs to tenant if provided
    const ownerId = data.ownerId ?? userId
    const ownerMembership = await prisma.tenantUser.findFirst({
      where: { tenantId, userId: ownerId },
    })
    if (!ownerMembership) {
      throw new BadRequestError('Owner is not a member of this tenant')
    }

    // Validate and prepare contacts array (multi-contact support)
    let contactsToCreate: DealContactInput[] = []
    if (data.contacts && data.contacts.length > 0) {
      // Verify all contacts exist and belong to tenant
      const contactIds = data.contacts.map((c) => c.contactId)
      const validContacts = await prisma.contact.findMany({
        where: { id: { in: contactIds }, tenantId, deletedAt: null },
        select: { id: true },
      })

      if (validContacts.length !== contactIds.length) {
        const validIds = new Set(validContacts.map((c) => c.id))
        const invalidIds = contactIds.filter((id) => !validIds.has(id))
        throw new BadRequestError(`Invalid contact IDs: ${invalidIds.join(', ')}`)
      }

      contactsToCreate = ensureOnePrimary(data.contacts)
    }

    // Validate and prepare assignees array (multi-assignee support)
    let assigneesToCreate: DealAssigneeInput[] = []
    if (data.assignees && data.assignees.length > 0) {
      // Verify all users are members of the tenant
      const userIds = data.assignees.map((a) => a.userId)
      const validMemberships = await prisma.tenantUser.findMany({
        where: { tenantId, userId: { in: userIds } },
        select: { userId: true },
      })

      if (validMemberships.length !== userIds.length) {
        const validIds = new Set(validMemberships.map((m) => m.userId))
        const invalidIds = userIds.filter((id) => !validIds.has(id))
        throw new BadRequestError(`Users are not members of this tenant: ${invalidIds.join(', ')}`)
      }

      assigneesToCreate = ensureOnePrimary(data.assignees)
    }

    // Create deal with initial stage history and relations
    const deal = await prisma.deal.create({
      data: {
        tenantId,
        name: data.name,
        description: data.description,
        value: data.value ?? 0,
        currency: data.currency ?? 'ZAR',
        pipelineId: data.pipelineId,
        stageId: data.stageId,
        expectedCloseDate: data.expectedCloseDate ? new Date(data.expectedCloseDate) : null,
        probability: data.probability,
        contactId: data.contactId,
        productId: data.productId,
        productQuantity: data.productQuantity,
        productVariableValues: data.productVariableValues ? (data.productVariableValues as object) : undefined,
        productCalculation: data.productCalculation ? (data.productCalculation as object) : undefined,
        vehicleId: data.vehicleId,
        branchId: data.branchId,
        ownerId,
        customFields: (data.customFields ?? {}) as object,
        tags: data.tags ?? [],
        createdBy: userId,
        stageHistory: {
          create: {
            fromStageId: null,
            toStageId: data.stageId,
            movedBy: userId,
          },
        },
        // Create deal contacts if provided
        ...(contactsToCreate.length > 0 && {
          dealContacts: {
            create: contactsToCreate.map((c) => ({
              contactId: c.contactId,
              role: c.role,
              isPrimary: c.isPrimary ?? false,
            })),
          },
        }),
        // Create deal assignees if provided
        ...(assigneesToCreate.length > 0 && {
          dealAssignees: {
            create: assigneesToCreate.map((a) => ({
              userId: a.userId,
              role: a.role,
              isPrimary: a.isPrimary ?? false,
            })),
          },
        }),
      },
      include: dealInclude,
    })

    // Reserve vehicle if one was linked
    if (data.vehicleId) {
      await vehicleStatusService.reserveForDeal(data.vehicleId, deal.id, tenantId)
    }

    // Queue contact financial metrics and lead score update for all relevant contacts
    if (deal.contactId) {
      contactFinancialService.queueUpdate(deal.contactId, tenantId)
      contactScoringService.queueUpdate(deal.contactId, tenantId)
    }
    // Also update for multi-contact deals (primary contact)
    const primaryDealContact = deal.dealContacts?.find((dc) => dc.isPrimary)
    if (primaryDealContact && primaryDealContact.contactId !== deal.contactId) {
      contactFinancialService.queueUpdate(primaryDealContact.contactId, tenantId)
      contactScoringService.queueUpdate(primaryDealContact.contactId, tenantId)
    }

    // Dispatch notification to owner
    notificationDispatcher
      .dispatch({
        type: 'deal_won', // Using deal_won as placeholder since deal_created doesn't exist in schema
        tenantId,
        userId: ownerId,
        title: 'New Deal Created',
        message: `Deal "${deal.name}" has been created in stage "${stage.name}".`,
        link: `/deals/${deal.id}`,
        metadata: {
          dealId: deal.id,
          dealName: deal.name,
          value: deal.value.toString(),
          currency: deal.currency,
          stage: stage.name,
        },
      })
      .catch((error) => {
        // Non-blocking - log but don't fail deal creation
        logger.warn({ dealId: deal.id, error }, 'Failed to dispatch deal creation notification')
      })

    return toDealResponse(deal)
  }

  /**
   * Update a deal
   */
  async update(request: FastifyRequest, id: string, data: UpdateDealInput): Promise<DealResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const deal = await prisma.deal.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: { pipeline: { include: { stages: true } } },
    })

    if (!deal) {
      throw new NotFoundError('Deal', id)
    }

    // Track old contactId for financial metrics update
    const oldContactId = deal.contactId

    // Track old vehicleId for status management
    const oldVehicleId = deal.vehicleId

    // Delegate stage transitions to DealStageService — single source of truth
    // for pipeline-rule enforcement (Phase 8.1), DealStageHistory audit row,
    // and isWon/isLost/actualCloseDate. Pipelines without rules pass through
    // permissively (Option A), so automotive/generic CRM workflows are
    // unaffected. Errors surface as BadRequestError/NotFoundError to the caller.
    let stageWasTransitioned = false
    if (data.stageId && data.stageId !== deal.stageId) {
      await dealStageService.transitionStage(tenantId, id, data.stageId, {
        transitionedBy: userId,
      })
      stageWasTransitioned = true
    }

    // Verify contact if provided
    if (data.contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: data.contactId, tenantId, deletedAt: null },
      })
      if (!contact) {
        throw new NotFoundError('Contact', data.contactId)
      }
    }

    // Verify product if provided
    if (data.productId) {
      const product = await prisma.product.findFirst({
        where: { id: data.productId, tenantId, deletedAt: null },
      })
      if (!product) {
        throw new NotFoundError('Product', data.productId)
      }
    }

    // Verify vehicle if provided (and if changing)
    if (data.vehicleId && data.vehicleId !== oldVehicleId) {
      await vehicleStatusService.validateForDeal(data.vehicleId, tenantId, id)
    }

    // Verify branch if provided
    if (data.branchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: data.branchId, tenantId, deletedAt: null },
      })
      if (!branch) {
        throw new NotFoundError('Branch', data.branchId)
      }
    }

    // Verify owner if provided
    if (data.ownerId) {
      const ownerMembership = await prisma.tenantUser.findFirst({
        where: { tenantId, userId: data.ownerId },
      })
      if (!ownerMembership) {
        throw new BadRequestError('Owner is not a member of this tenant')
      }
    }

    // Validate contacts array if provided (replaces existing contacts)
    let contactsToSet: DealContactInput[] | undefined
    if (data.contacts !== undefined) {
      if (data.contacts.length > 0) {
        // Verify all contacts exist and belong to tenant
        const contactIds = data.contacts.map((c) => c.contactId)
        const validContacts = await prisma.contact.findMany({
          where: { id: { in: contactIds }, tenantId, deletedAt: null },
          select: { id: true },
        })

        if (validContacts.length !== contactIds.length) {
          const validIds = new Set(validContacts.map((c) => c.id))
          const invalidIds = contactIds.filter((id) => !validIds.has(id))
          throw new BadRequestError(`Invalid contact IDs: ${invalidIds.join(', ')}`)
        }

        contactsToSet = ensureOnePrimary(data.contacts)
      } else {
        // Empty array means remove all contacts
        contactsToSet = []
      }
    }

    // Validate assignees array if provided (replaces existing assignees)
    let assigneesToSet: DealAssigneeInput[] | undefined
    if (data.assignees !== undefined) {
      if (data.assignees.length > 0) {
        // Verify all users are members of the tenant
        const userIds = data.assignees.map((a) => a.userId)
        const validMemberships = await prisma.tenantUser.findMany({
          where: { tenantId, userId: { in: userIds } },
          select: { userId: true },
        })

        if (validMemberships.length !== userIds.length) {
          const validIds = new Set(validMemberships.map((m) => m.userId))
          const invalidIds = userIds.filter((id) => !validIds.has(id))
          throw new BadRequestError(`Users are not members of this tenant: ${invalidIds.join(', ')}`)
        }

        assigneesToSet = ensureOnePrimary(data.assignees)
      } else {
        // Empty array means remove all assignees
        assigneesToSet = []
      }
    }

    // Prepare update data — exclude contacts/assignees (handled separately) and
    // stageId (already persisted via dealStageService.transitionStage above).
    const { contacts: _contacts, assignees: _assignees, stageId: _stageId, ...restData } = data
    const updateData: Record<string, unknown> = { ...restData }
    if (data.expectedCloseDate) {
      updateData.expectedCloseDate = new Date(data.expectedCloseDate)
    }
    if (data.customFields) {
      updateData.customFields = data.customFields as object
    }

    // Use transaction if we need to update contacts or assignees
    if (contactsToSet !== undefined || assigneesToSet !== undefined) {
      await prisma.$transaction(async (tx) => {
        // Delete existing contacts if we're setting new ones
        if (contactsToSet !== undefined) {
          await tx.dealContact.deleteMany({ where: { dealId: id } })
        }

        // Delete existing assignees if we're setting new ones
        if (assigneesToSet !== undefined) {
          await tx.dealAssignee.deleteMany({ where: { dealId: id } })
        }

        // Create new contacts
        if (contactsToSet && contactsToSet.length > 0) {
          await tx.dealContact.createMany({
            data: contactsToSet.map((c) => ({
              dealId: id,
              contactId: c.contactId,
              role: c.role,
              isPrimary: c.isPrimary ?? false,
            })),
          })
        }

        // Create new assignees
        if (assigneesToSet && assigneesToSet.length > 0) {
          await tx.dealAssignee.createMany({
            data: assigneesToSet.map((a) => ({
              dealId: id,
              userId: a.userId,
              role: a.role,
              isPrimary: a.isPrimary ?? false,
            })),
          })
        }

        // Update the deal
        await tx.deal.update({
          where: { id },
          data: updateData,
        })
      })

      // Fetch the updated deal with all relations
      const updated = await prisma.deal.findFirst({
        where: { id },
        include: dealInclude,
      })

      // Handle vehicle status changes if vehicle was changed
      const newVehicleId = data.vehicleId
      if (newVehicleId !== undefined && newVehicleId !== oldVehicleId) {
        // Release old vehicle if any
        if (oldVehicleId) {
          await vehicleStatusService.releaseReservation(oldVehicleId, id, tenantId)
        }
        // Reserve new vehicle if any
        if (newVehicleId) {
          await vehicleStatusService.reserveForDeal(newVehicleId, id, tenantId)
        }
      }

      // Queue contact financial metrics and lead score updates
      if (oldContactId) {
        contactFinancialService.queueUpdate(oldContactId, tenantId)
        contactScoringService.queueUpdate(oldContactId, tenantId)
      }
      if (updated?.contactId && updated.contactId !== oldContactId) {
        contactFinancialService.queueUpdate(updated.contactId, tenantId)
        contactScoringService.queueUpdate(updated.contactId, tenantId)
      }

      if (stageWasTransitioned) {
        void dealStageService.checkAutoAdvance(tenantId, id, userId)
      }

      return toDealResponse(updated!)
    }

    // Simple update without contacts/assignees changes
    const updated = await prisma.deal.update({
      where: { id },
      data: updateData,
      include: dealInclude,
    })

    // Handle vehicle status changes if vehicle was changed
    const newVehicleId = data.vehicleId
    if (newVehicleId !== undefined && newVehicleId !== oldVehicleId) {
      // Release old vehicle if any
      if (oldVehicleId) {
        await vehicleStatusService.releaseReservation(oldVehicleId, id, tenantId)
      }
      // Reserve new vehicle if any
      if (newVehicleId) {
        await vehicleStatusService.reserveForDeal(newVehicleId, id, tenantId)
      }
    }

    // Queue contact financial metrics and lead score updates
    if (oldContactId) {
      contactFinancialService.queueUpdate(oldContactId, tenantId)
      contactScoringService.queueUpdate(oldContactId, tenantId)
    }
    if (updated.contactId && updated.contactId !== oldContactId) {
      contactFinancialService.queueUpdate(updated.contactId, tenantId)
      contactScoringService.queueUpdate(updated.contactId, tenantId)
    }

    if (stageWasTransitioned) {
      void dealStageService.checkAutoAdvance(tenantId, id, userId)
    }

    return toDealResponse(updated)
  }

  /**
   * Move deal to a new stage (and optionally set position within stage).
   *
   * Stage transitions delegate to DealStageService.transitionStage — that is the
   * single source of truth for pipeline-rule enforcement (Phase 8.1), DealStageHistory
   * audit rows, and isWon/isLost/actualCloseDate flagging. This method only owns
   * the stageOrder reorder logic for kanban positioning.
   */
  async moveStage(request: FastifyRequest, id: string, newStageId: string, order?: number): Promise<DealResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const deal = await prisma.deal.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: { pipeline: { include: { stages: true } } },
    })

    if (!deal) {
      throw new NotFoundError('Deal', id)
    }

    // Locate target stage for vehicle/notification side-effects below.
    // transitionStage performs the authoritative pipeline-membership check,
    // but we need stage.isWon/isLost here without re-querying.
    const stage = deal.pipeline.stages.find((s) => s.id === newStageId)
    if (!stage) {
      throw new BadRequestError(`Stage ${newStageId} does not belong to pipeline ${deal.pipelineId}`)
    }

    const stageChanged = deal.stageId !== newStageId
    const orderChanged = order !== undefined && order !== deal.stageOrder

    // If nothing changed, return current deal
    if (!stageChanged && !orderChanged) {
      const existingDeal = await prisma.deal.findFirst({
        where: { id },
        include: dealInclude,
      })
      return toDealResponse(existingDeal!)
    }

    // 1. Stage transition — atomic write of stageId + stageEnteredAt +
    //    DealStageHistory + isWon/isLost/actualCloseDate. Rule enforcement is
    //    pipeline-aware: Security Operations enforces the linear flow, every
    //    other pipeline is permissive (Option A).
    if (stageChanged) {
      await dealStageService.transitionStage(tenantId, id, newStageId, {
        transitionedBy: userId,
      })
    }

    // 2. Reorder the target stage if a position was given. This is a separate
    //    transaction that touches only stageOrder — never stageId, history, or
    //    won/lost flags (those belong to transitionStage above).
    if (order !== undefined) {
      await prisma.$transaction(
        async (tx) => {
          const dealsInTargetStage = await tx.deal.findMany({
            where: {
              stageId: newStageId,
              tenantId,
              deletedAt: null,
              id: { not: id },
            },
            orderBy: [{ stageOrder: 'asc' }, { createdAt: 'asc' }],
            select: { id: true },
          })

          const orderedIds: string[] = []
          let inserted = false
          for (let i = 0; i < dealsInTargetStage.length; i++) {
            if (i === order && !inserted) {
              orderedIds.push(id)
              inserted = true
            }
            orderedIds.push(dealsInTargetStage[i].id)
          }
          if (!inserted) {
            orderedIds.push(id)
          }

          await Promise.all(
            orderedIds.map((dealIdToUpdate, i) =>
              tx.deal.update({
                where: { id: dealIdToUpdate },
                data: { stageOrder: i },
              })
            )
          )

          // Re-index the source stage when the deal moved away from it.
          if (stageChanged && deal.stageId !== newStageId) {
            const dealsInSourceStage = await tx.deal.findMany({
              where: { stageId: deal.stageId, tenantId, deletedAt: null },
              orderBy: [{ stageOrder: 'asc' }, { createdAt: 'asc' }],
              select: { id: true },
            })
            await Promise.all(
              dealsInSourceStage.map((d, i) =>
                tx.deal.update({
                  where: { id: d.id },
                  data: { stageOrder: i },
                })
              )
            )
          }
        },
        { timeout: 15000 }
      )
    }

    // 3. Fetch the final state with all relations for the response + post-hooks.
    const updated = await prisma.deal.findUnique({
      where: { id },
      include: dealInclude,
    })

    // Should never happen since we validated the deal exists above
    if (!updated) {
      throw new NotFoundError('Deal', id)
    }

    // Side-effects below only apply when the stage actually moved. A pure
    // reorder within a stage must not fire notifications or touch vehicle state.
    if (stageChanged) {
      // Handle vehicle status based on win/loss
      if (deal.vehicleId) {
        if (stage.isWon && !deal.isWon) {
          await vehicleStatusService.markAsSold(deal.vehicleId, id, tenantId)
        } else if (stage.isLost && !deal.isLost) {
          await vehicleStatusService.releaseReservation(deal.vehicleId, id, tenantId)
        }
      }

      // Notify deal owner if stage move resulted in won/lost status
      // Only notify if the deal wasn't already won/lost before this move
      if (stage.isWon && !deal.isWon && updated.ownerId) {
        notificationDispatcher
          .dispatch({
            type: 'deal_won',
            tenantId,
            userId: updated.ownerId,
            title: 'Deal Won! 🎉',
            message: `Congratulations! "${updated.name}" has been won`,
            link: `/deals/${updated.id}`,
            metadata: { dealId: updated.id, value: updated.value?.toNumber() },
          })
          .catch((err) => {
            logger.error({ dealId: id, error: err }, 'Failed to dispatch deal won notification')
          })
      } else if (stage.isLost && !deal.isLost && updated.ownerId) {
        notificationDispatcher
          .dispatch({
            type: 'deal_lost',
            tenantId,
            userId: updated.ownerId,
            title: 'Deal Lost',
            message: `"${updated.name}" has been marked as lost`,
            link: `/deals/${updated.id}`,
            metadata: { dealId: updated.id, value: updated.value?.toNumber() },
          })
          .catch((err) => {
            logger.error({ dealId: id, error: err }, 'Failed to dispatch deal lost notification')
          })
      } else if (!stage.isWon && !stage.isLost && updated.ownerId) {
        // Regular stage change (not won/lost)
        const oldStage = deal.pipeline.stages.find((s) => s.id === deal.stageId)
        notificationDispatcher
          .dispatch({
            type: 'deal_stage_changed',
            tenantId,
            userId: updated.ownerId,
            title: 'Deal Stage Changed',
            message: `"${updated.name}" moved from "${oldStage?.name || 'unknown'}" to "${stage.name}"`,
            link: `/deals/${updated.id}`,
            metadata: {
              dealId: updated.id,
              fromStage: oldStage?.name,
              toStage: stage.name,
            },
          })
          .catch((err) => {
            logger.error({ dealId: id, error: err }, 'Failed to dispatch deal stage change notification')
          })
      }
    }

    // Queue contact financial metrics and lead score update (stage change affects scoring)
    if (updated.contactId) {
      contactFinancialService.queueUpdate(updated.contactId, tenantId)
      contactScoringService.queueUpdate(updated.contactId, tenantId)
    }

    // Trigger auto-advance — after a manual move to Confirmed, if assignments
    // already cover staffing, advance to Staffed without waiting for the next
    // assignment lifecycle event. Errors are swallowed inside checkAutoAdvance.
    if (stageChanged) {
      void dealStageService.checkAutoAdvance(tenantId, id, userId)
    }

    return toDealResponse(updated)
  }

  /**
   * Mark deal as won or lost
   */
  async markOutcome(
    request: FastifyRequest,
    id: string,
    outcome: { isWon?: boolean; isLost?: boolean; lostReason?: string | null }
  ): Promise<DealResponse> {
    const tenantId = request.tenant!.id

    const deal = await prisma.deal.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!deal) {
      throw new NotFoundError('Deal', id)
    }

    const updated = await prisma.deal.update({
      where: { id },
      data: {
        isWon: outcome.isWon ?? deal.isWon,
        isLost: outcome.isLost ?? deal.isLost,
        lostReason: outcome.lostReason,
        actualCloseDate: (outcome.isWon || outcome.isLost) && !deal.actualCloseDate ? new Date() : deal.actualCloseDate,
      },
      include: dealInclude,
    })

    // Handle vehicle status based on outcome
    if (deal.vehicleId) {
      if (outcome.isWon && !deal.isWon) {
        await vehicleStatusService.markAsSold(deal.vehicleId, id, tenantId)
      } else if (outcome.isLost && !deal.isLost) {
        await vehicleStatusService.releaseReservation(deal.vehicleId, id, tenantId)
      }
    }

    // Notify deal owner of won/lost outcome
    if (outcome.isWon && updated.ownerId) {
      notificationDispatcher
        .dispatch({
          type: 'deal_won',
          tenantId,
          userId: updated.ownerId,
          title: 'Deal Won! 🎉',
          message: `Congratulations! "${updated.name}" has been won`,
          link: `/deals/${updated.id}`,
          metadata: { dealId: updated.id, value: updated.value?.toNumber() },
        })
        .catch((err) => {
          logger.error({ dealId: id, error: err }, 'Failed to dispatch deal won notification')
        })
    } else if (outcome.isLost && updated.ownerId) {
      notificationDispatcher
        .dispatch({
          type: 'deal_lost',
          tenantId,
          userId: updated.ownerId,
          title: 'Deal Lost',
          message: outcome.lostReason
            ? `"${updated.name}" was lost: ${outcome.lostReason}`
            : `"${updated.name}" has been marked as lost`,
          link: `/deals/${updated.id}`,
          metadata: { dealId: updated.id, value: updated.value?.toNumber(), lostReason: outcome.lostReason },
        })
        .catch((err) => {
          logger.error({ dealId: id, error: err }, 'Failed to dispatch deal lost notification')
        })
    }

    // Queue contact financial metrics and lead score update (won/lost significantly affects score)
    if (updated.contactId) {
      contactFinancialService.queueUpdate(updated.contactId, tenantId)
      contactScoringService.queueUpdate(updated.contactId, tenantId)
    }

    return toDealResponse(updated)
  }

  /**
   * Delete a deal (soft delete)
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const deal = await prisma.deal.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!deal) {
      throw new NotFoundError('Deal', id)
    }

    // Release vehicle if one was linked
    if (deal.vehicleId) {
      await vehicleStatusService.releaseReservation(deal.vehicleId, id, tenantId)
    }

    await prisma.deal.update({
      where: { id },
      data: { deletedAt: new Date() },
    })

    // Queue contact financial metrics and lead score update (deleted deal removed from pipeline)
    if (deal.contactId) {
      contactFinancialService.queueUpdate(deal.contactId, tenantId)
      contactScoringService.queueUpdate(deal.contactId, tenantId)
    }
  }

  /**
   * Link a vehicle to a deal
   */
  async linkVehicle(request: FastifyRequest, dealId: string, vehicleId: string): Promise<DealResponse> {
    const tenantId = request.tenant!.id

    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId, deletedAt: null },
    })

    if (!deal) {
      throw new NotFoundError('Deal', dealId)
    }

    // Cannot link to won/lost deal
    if (deal.isWon || deal.isLost) {
      throw new BadRequestError('Cannot link vehicle to a closed deal')
    }

    // Validate and reserve vehicle
    await vehicleStatusService.validateForDeal(vehicleId, tenantId, dealId)

    // Release old vehicle if any
    if (deal.vehicleId) {
      await vehicleStatusService.releaseReservation(deal.vehicleId, dealId, tenantId)
    }

    // Update deal and reserve new vehicle
    const updated = await prisma.deal.update({
      where: { id: dealId },
      data: { vehicleId },
      include: dealInclude,
    })

    await vehicleStatusService.reserveForDeal(vehicleId, dealId, tenantId)

    return toDealResponse(updated)
  }

  /**
   * Unlink a vehicle from a deal
   */
  async unlinkVehicle(request: FastifyRequest, dealId: string): Promise<DealResponse> {
    const tenantId = request.tenant!.id

    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId, deletedAt: null },
    })

    if (!deal) {
      throw new NotFoundError('Deal', dealId)
    }

    if (!deal.vehicleId) {
      throw new BadRequestError('Deal has no linked vehicle')
    }

    // Cannot unlink from won deal (vehicle is sold)
    if (deal.isWon) {
      throw new BadRequestError('Cannot unlink vehicle from a won deal - vehicle is sold')
    }

    // Release vehicle
    await vehicleStatusService.releaseReservation(deal.vehicleId, dealId, tenantId)

    // Update deal
    const updated = await prisma.deal.update({
      where: { id: dealId },
      data: { vehicleId: null },
      include: dealInclude,
    })

    return toDealResponse(updated)
  }

  /**
   * Get kanban view for a pipeline
   */
  async getKanban(
    request: FastifyRequest,
    pipelineId: string,
    search?: string,
    branchId?: string
  ): Promise<KanbanResponse> {
    const tenantId = request.tenant!.id

    const pipeline = await prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId, deletedAt: null },
      include: {
        stages: { orderBy: { order: 'asc' } },
      },
    })

    if (!pipeline) {
      throw new NotFoundError('Pipeline', pipelineId)
    }

    // Build where clause for deals
    const where: Prisma.DealWhereInput = {
      pipelineId,
      tenantId,
      deletedAt: null,
    }

    // Apply branch access filtering (deals have nullable branchId)
    // If explicit branchId filter is provided, use that instead of the access filter
    if (branchId) {
      where.branchId = branchId
    } else {
      const branchFilter = this.getDealBranchFilter(request)
      if (branchFilter.OR) {
        where.AND = where.AND ? [...(where.AND as Prisma.DealWhereInput[]), branchFilter] : [branchFilter]
      }
    }

    // Add search filter if provided
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }

    // Get all deals in this pipeline, ordered by position within stage
    const deals = await prisma.deal.findMany({
      where,
      include: dealInclude,
      orderBy: [{ stageOrder: 'asc' }, { createdAt: 'asc' }],
    })

    // Group deals by stage
    const dealsByStage = new Map<string, typeof deals>()
    for (const deal of deals) {
      const stageDeals = dealsByStage.get(deal.stageId) || []
      stageDeals.push(deal)
      dealsByStage.set(deal.stageId, stageDeals)
    }

    // Build stage responses
    const stages: KanbanStageResponse[] = pipeline.stages.map((stage) => {
      const stageDeals = dealsByStage.get(stage.id) || []
      const totalValue = stageDeals.reduce((sum, d) => sum + Number(d.value), 0)
      return {
        id: stage.id,
        name: stage.name,
        order: stage.order,
        color: stage.color,
        probability: stage.probability,
        isWon: stage.isWon,
        isLost: stage.isLost,
        deals: stageDeals.map(toDealResponse),
        totalValue,
        dealsCount: stageDeals.length,
      }
    })

    // Calculate summary
    const totalDeals = deals.length
    const totalValue = deals.reduce((sum, d) => sum + Number(d.value), 0)
    const weightedValue = stages.reduce((sum, s) => sum + (s.totalValue * s.probability) / 100, 0)

    return {
      pipeline: { id: pipeline.id, name: pipeline.name },
      stages,
      summary: { totalDeals, totalValue, weightedValue },
    }
  }

  /**
   * Get stage history for a deal
   */
  async getStageHistory(request: FastifyRequest, id: string): Promise<StageHistoryResponse[]> {
    const tenantId = request.tenant!.id

    const deal = await prisma.deal.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!deal) {
      throw new NotFoundError('Deal', id)
    }

    const history = await prisma.dealStageHistory.findMany({
      where: { dealId: id },
      orderBy: { movedAt: 'desc' },
    })

    // Fetch all unique stage IDs
    const stageIds = new Set<string>()
    const userIds = new Set<string>()
    for (const h of history) {
      if (h.fromStageId) stageIds.add(h.fromStageId)
      stageIds.add(h.toStageId)
      userIds.add(h.movedBy)
    }

    const [stages, users] = await Promise.all([
      prisma.pipelineStage.findMany({
        where: { id: { in: Array.from(stageIds) } },
        select: { id: true, name: true },
      }),
      prisma.user.findMany({
        where: { id: { in: Array.from(userIds) } },
        select: { id: true, firstName: true, lastName: true },
      }),
    ])

    const stageMap = new Map(stages.map((s) => [s.id, s]))
    const userMap = new Map(users.map((u) => [u.id, u]))

    return history.map((h) => ({
      id: h.id,
      fromStage: h.fromStageId ? (stageMap.get(h.fromStageId) ?? null) : null,
      toStage: stageMap.get(h.toStageId)!,
      movedBy: userMap.get(h.movedBy)!,
      movedAt: h.movedAt,
      duration: h.duration,
    }))
  }

  /**
   * Link a trade-in to a deal
   */
  async linkTradeIn(
    request: FastifyRequest,
    dealId: string,
    tradeInId: string,
    isPrimary: boolean = false
  ): Promise<DealResponse> {
    const tenantId = request.tenant!.id

    // Verify deal exists
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId, deletedAt: null },
    })

    if (!deal) {
      throw new NotFoundError('Deal', dealId)
    }

    // Verify trade-in exists and belongs to tenant
    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId)
    }

    // Check if trade-in already linked to another deal
    const existingLink = await prisma.dealTradeIn.findFirst({
      where: {
        tradeInId,
        NOT: { dealId },
      },
      include: { deal: { select: { name: true } } },
    })

    if (existingLink) {
      throw new BadRequestError(`Trade-in is already linked to deal "${existingLink.deal.name}"`)
    }

    // Use transaction to handle primary flag
    await prisma.$transaction(async (tx) => {
      // If setting as primary, unset other primaries
      if (isPrimary) {
        await tx.dealTradeIn.updateMany({
          where: { dealId, isPrimary: true },
          data: { isPrimary: false },
        })
      }

      // Create or update link (upsert pattern)
      await tx.dealTradeIn.upsert({
        where: {
          dealId_tradeInId: { dealId, tradeInId },
        },
        create: {
          dealId,
          tradeInId,
          isPrimary: isPrimary || false,
        },
        update: {
          isPrimary: isPrimary || false,
        },
      })

      // If this is the only trade-in, make it primary
      const count = await tx.dealTradeIn.count({ where: { dealId } })
      if (count === 1) {
        await tx.dealTradeIn.update({
          where: { dealId_tradeInId: { dealId, tradeInId } },
          data: { isPrimary: true },
        })
      }
    })

    // Fetch and return updated deal
    const updated = await prisma.deal.findFirst({
      where: { id: dealId },
      include: dealInclude,
    })

    return toDealResponse(updated!)
  }

  /**
   * Unlink a trade-in from a deal
   */
  async unlinkTradeIn(request: FastifyRequest, dealId: string, tradeInId: string): Promise<DealResponse> {
    const tenantId = request.tenant!.id

    // Verify deal exists
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId, deletedAt: null },
    })

    if (!deal) {
      throw new NotFoundError('Deal', dealId)
    }

    // Find and delete link
    const link = await prisma.dealTradeIn.findUnique({
      where: { dealId_tradeInId: { dealId, tradeInId } },
    })

    if (!link) {
      throw new BadRequestError('Trade-in is not linked to this deal')
    }

    await prisma.$transaction(async (tx) => {
      // Delete the link
      await tx.dealTradeIn.delete({
        where: { dealId_tradeInId: { dealId, tradeInId } },
      })

      // If deleted was primary, promote next one
      if (link.isPrimary) {
        const nextTradeIn = await tx.dealTradeIn.findFirst({
          where: { dealId },
          orderBy: { createdAt: 'asc' },
        })

        if (nextTradeIn) {
          await tx.dealTradeIn.update({
            where: { id: nextTradeIn.id },
            data: { isPrimary: true },
          })
        }
      }
    })

    // Fetch and return updated deal
    const updated = await prisma.deal.findFirst({
      where: { id: dealId },
      include: dealInclude,
    })

    return toDealResponse(updated!)
  }

  /**
   * Get unified timeline for a deal
   * Aggregates activities, stage history, and quote events into a single chronological feed
   */
  async getTimeline(tenantId: string, id: string, limit: number = 50): Promise<TimelineResponse> {
    // Verify deal exists
    const deal = await prisma.deal.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!deal) {
      throw new NotFoundError('Deal', id)
    }

    // Fetch all data sources in parallel
    const [activities, stageHistory, quoteActivities] = await Promise.all([
      // Regular activities linked to this deal
      prisma.activity.findMany({
        where: {
          tenantId,
          dealId: id,
          deletedAt: null,
          // Exclude quote events (they're handled separately)
          NOT: { type: 'quote_event' },
        },
        include: {
          owner: { select: { id: true, firstName: true, lastName: true } },
          assignedTo: { select: { id: true, firstName: true, lastName: true } },
          contact: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),

      // Stage history (no relations, we'll fetch stage/user data separately)
      prisma.dealStageHistory.findMany({
        where: { dealId: id },
        orderBy: { movedAt: 'desc' },
        take: limit,
      }),

      // Quote event activities (activities created for quote lifecycle events)
      prisma.activity.findMany({
        where: {
          tenantId,
          dealId: id,
          deletedAt: null,
          type: 'quote_event',
        },
        include: {
          owner: { select: { id: true, firstName: true, lastName: true } },
          quote: {
            select: {
              id: true,
              quoteNumber: true,
              total: true,
              // Get the primary recipient email from recipients relation
              recipients: {
                where: { type: 'to' },
                select: { email: true },
                take: 1,
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
    ])

    // Collect stage IDs and user IDs from stage history for lookup
    const stageIds = new Set<string>()
    const userIds = new Set<string>()
    for (const h of stageHistory) {
      if (h.fromStageId) stageIds.add(h.fromStageId)
      stageIds.add(h.toStageId)
      userIds.add(h.movedBy)
    }

    // Fetch stages and users for stage history
    const [stages, users] = await Promise.all([
      stageIds.size > 0
        ? prisma.pipelineStage.findMany({
            where: { id: { in: Array.from(stageIds) } },
            select: { id: true, name: true, color: true },
          })
        : [],
      userIds.size > 0
        ? prisma.user.findMany({
            where: { id: { in: Array.from(userIds) } },
            select: { id: true, firstName: true, lastName: true },
          })
        : [],
    ])

    const stageMap = new Map(stages.map((s) => [s.id, s]))
    const userMap = new Map(users.map((u) => [u.id, u]))

    // Transform activities to timeline items
    const activityItems: TimelineItem[] = activities.map((activity) => {
      const item: TimelineItem = {
        id: `activity-${activity.id}`,
        itemType: 'activity',
        timestamp: activity.createdAt.toISOString(),
        activity: {
          id: activity.id,
          type: activity.type as TimelineActivity['type'],
          subject: activity.subject,
          description: activity.description,
          dueDate: activity.dueDate?.toISOString() ?? null,
          priority: activity.priority,
          completedAt: activity.completedAt?.toISOString() ?? null,
          callDirection: activity.callDirection,
          callDuration: activity.callDuration,
          callOutcome: activity.callOutcome,
          meetingStartTime: activity.meetingStartTime?.toISOString() ?? null,
          meetingEndTime: activity.meetingEndTime?.toISOString() ?? null,
          meetingLocation: activity.meetingLocation,
          meetingStatus: activity.meetingStatus,
          owner: activity.owner,
          assignedTo: activity.assignedTo,
          contact: activity.contact,
        },
      }

      // Add navigation context for email activities
      if (activity.type === 'email' && activity.conversationId) {
        item.navigation = {
          type: 'inbox',
          path: '/inbox',
          params: { conversationId: activity.conversationId },
        }
      }

      return item
    })

    // Transform stage history to timeline items
    const stageItems: TimelineItem[] = stageHistory.map((history) => {
      const fromStage = history.fromStageId ? stageMap.get(history.fromStageId) : null
      const toStage = stageMap.get(history.toStageId)
      const movedBy = userMap.get(history.movedBy)

      return {
        id: `stage-${history.id}`,
        itemType: 'stage_change' as const,
        timestamp: history.movedAt.toISOString(),
        stageChange: {
          id: history.id,
          fromStage: fromStage ? { id: fromStage.id, name: fromStage.name, color: fromStage.color } : null,
          toStage: toStage
            ? { id: toStage.id, name: toStage.name, color: toStage.color }
            : { id: history.toStageId, name: 'Unknown Stage', color: '#808080' },
          movedBy: movedBy ?? { id: history.movedBy, firstName: 'Unknown', lastName: 'User' },
          duration: history.duration,
        },
        navigation: {
          type: 'deal',
          path: `/deals/${id}`,
        },
      } satisfies TimelineItem
    })

    // Transform quote activities to timeline items
    const quoteItems: TimelineItem[] = quoteActivities
      .filter((activity) => activity.quote && activity.quoteEventType) // Only include activities with valid quote and event type
      .map((activity) => {
        const recipientEmail = activity.quote!.recipients?.[0]?.email ?? null
        return {
          id: `quote-${activity.id}`,
          itemType: 'quote_event' as const,
          timestamp: activity.createdAt.toISOString(),
          quoteEvent: {
            id: activity.id,
            eventType: activity.quoteEventType as TimelineQuoteEvent['eventType'],
            quoteId: activity.quote!.id,
            quoteNumber: activity.quote!.quoteNumber,
            quoteName: null, // Quote model doesn't have name field
            quoteValue: Number(activity.quote!.total),
            recipientEmail,
            performedBy: activity.owner,
          },
          navigation: {
            type: 'quote',
            path: `/quotes/${activity.quote!.id}`,
          },
        } satisfies TimelineItem
      })

    // Merge and sort all items by timestamp (descending - most recent first)
    const allItems = [...activityItems, ...stageItems, ...quoteItems]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit)

    return {
      items: allItems,
      hasMore: activities.length >= limit || stageHistory.length >= limit || quoteActivities.length >= limit,
    }
  }
}
