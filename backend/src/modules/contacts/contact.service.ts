import type { FastifyRequest } from 'fastify'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { buildAccessFilter, getDataAccessLevel } from '../../utils/dataAccess.js'
import { NotFoundError, ConflictError, ForbiddenError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import { getFileUrl, isStorageConfigured } from '../../services/storage.service.js'
import { normalizeEmail, normalizePhoneToE164 } from './normalization.utils.js'
import { parsePagination, getPrismaOffsets, buildPaginationMeta } from '../../utils/pagination.js'
import type {
  CreateContactInput,
  UpdateContactInput,
  ListContactsQuery,
  ContactResponse,
  ContactGroupRef,
  ListContactsResponse,
  BulkCreateResponse,
  BulkUpdateResponse,
  BulkDeleteResponse,
  TagsInput,
  ContactConversationsQuery,
  ContactConversationsResponse,
  TimelineQuery,
  TimelineResponse,
  TimelineItem,
} from './contact.schema.js'

// Type for group membership data from Prisma include
interface GroupMembershipWithGroup {
  group: {
    id: string
    name: string
    color: string
    order: number
    deletedAt: Date | null
  }
}

function toContactResponse(
  contact: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
    mobile: string | null
    jobTitle: string | null
    department: string | null
    addressLine1: string | null
    addressLine2: string | null
    city: string | null
    state: string | null
    postalCode: string | null
    country: string | null
    linkedinUrl: string | null
    twitterHandle: string | null
    lifecycleStage: string
    contactType?: string | null
    leadScore: number
    source: string | null
    customFields: unknown
    tags: string[]
    ownerId: string
    lastActivityAt: Date | null
    createdAt: Date
    updatedAt: Date
    owner?: { id: string; firstName: string; lastName: string } | null
    groupMemberships?: GroupMembershipWithGroup[]
    // Financial metrics
    totalRevenue?: { toNumber(): number } | null
    outstandingBalance?: { toNumber(): number } | null
    quoteValuePending?: { toNumber(): number } | null
    paidBookingsTotal?: { toNumber(): number } | null
    dealPipelineValue?: { toNumber(): number } | null
    activeSequencesCount?: number
    financialMetricsUpdatedAt?: Date | null
    // Email consent
    doNotCall?: boolean
    doNotEmail?: boolean
    emailConsent?: boolean
    emailConsentDate?: Date | null
    unsubscribedAt?: Date | null
    unsubscribeReason?: string | null
    bounceCount?: number
    lastBouncedAt?: Date | null
    // Automotive extension
    primaryBranchId: string | null
    primaryBranch?: {
      id: string
      name: string
      code: string
    } | null
    // Customer profile (automotive)
    customerSince?: Date | null
    currentVehicleId?: string | null
    currentVehicle?: {
      id: string
      make: string
      model: string
      variant: string | null
      year: number
      registrationNo: string | null
      mileage: number
      mileageUnit: string
      exteriorColor: string | null
      soldDate: Date | null
    } | null
  },
  options?: { includeGroups?: boolean }
): ContactResponse {
  const response: ContactResponse = {
    id: contact.id,
    firstName: contact.firstName,
    lastName: contact.lastName,
    email: contact.email,
    phone: contact.phone,
    mobile: contact.mobile,
    jobTitle: contact.jobTitle,
    department: contact.department,
    addressLine1: contact.addressLine1,
    addressLine2: contact.addressLine2,
    city: contact.city,
    state: contact.state,
    postalCode: contact.postalCode,
    country: contact.country,
    linkedinUrl: contact.linkedinUrl,
    twitterHandle: contact.twitterHandle,
    lifecycleStage: contact.lifecycleStage as ContactResponse['lifecycleStage'],
    contactType: (contact.contactType as ContactResponse['contactType']) ?? null,
    // Hardware demo (S2/3): account record fields
    tradingName: (contact as { tradingName?: string | null }).tradingName ?? null,
    legalName: (contact as { legalName?: string | null }).legalName ?? null,
    territory: (contact as { territory?: string | null }).territory ?? null,
    creditTermsDays: (contact as { creditTermsDays?: number | null }).creditTermsDays ?? null,
    creditLimit: (contact as { creditLimit?: { toNumber(): number } | null }).creditLimit?.toNumber?.() ?? null,
    leadScore: contact.leadScore,
    source: contact.source,
    customFields: contact.customFields as Record<string, unknown>,
    tags: contact.tags,
    ownerId: contact.ownerId,
    lastActivityAt: contact.lastActivityAt,
    createdAt: contact.createdAt,
    updatedAt: contact.updatedAt,
    owner: contact.owner,
    // Financial metrics (convert Decimal to number)
    totalRevenue: contact.totalRevenue?.toNumber() ?? null,
    outstandingBalance: contact.outstandingBalance?.toNumber() ?? null,
    quoteValuePending: contact.quoteValuePending?.toNumber() ?? null,
    paidBookingsTotal: contact.paidBookingsTotal?.toNumber() ?? null,
    dealPipelineValue: contact.dealPipelineValue?.toNumber() ?? null,
    activeSequencesCount: contact.activeSequencesCount ?? 0,
    financialMetricsUpdatedAt: contact.financialMetricsUpdatedAt ?? null,
    // Email consent
    doNotCall: contact.doNotCall,
    doNotEmail: contact.doNotEmail,
    emailConsent: contact.emailConsent,
    emailConsentDate: contact.emailConsentDate ?? null,
    unsubscribedAt: contact.unsubscribedAt ?? null,
    unsubscribeReason: contact.unsubscribeReason ?? null,
    bounceCount: contact.bounceCount ?? 0,
    lastBouncedAt: contact.lastBouncedAt ?? null,
    // Automotive extension
    primaryBranchId: contact.primaryBranchId,
    primaryBranch: contact.primaryBranch ?? undefined,
    // Customer profile (automotive)
    customerSince: contact.customerSince ?? null,
    currentVehicleId: contact.currentVehicleId ?? null,
    currentVehicle: contact.currentVehicle
      ? {
          id: contact.currentVehicle.id,
          make: contact.currentVehicle.make,
          model: contact.currentVehicle.model,
          variant: contact.currentVehicle.variant,
          year: contact.currentVehicle.year,
          registrationNo: contact.currentVehicle.registrationNo,
          mileage: contact.currentVehicle.mileage,
          mileageUnit: contact.currentVehicle.mileageUnit,
          exteriorColor: contact.currentVehicle.exteriorColor,
          soldDate: contact.currentVehicle.soldDate,
        }
      : null,
  }

  // Add groups if requested and available
  if (options?.includeGroups && contact.groupMemberships) {
    const groups: ContactGroupRef[] = contact.groupMemberships
      .filter((gm) => gm.group.deletedAt === null) // Only include non-deleted groups
      .sort((a, b) => a.group.order - b.group.order) // Sort by group order
      .map((gm) => ({
        id: gm.group.id,
        name: gm.group.name,
        color: gm.group.color,
      }))
    response.groups = groups
  }

  return response
}

// Helper to convert Activity to TimelineItem
function toTimelineItem(activity: any): TimelineItem {
  return {
    id: activity.id,
    type: activity.type as TimelineItem['type'],
    subject: activity.subject,
    description: activity.description,
    timestamp: activity.createdAt.toISOString(),
    quoteEventType: activity.quoteEventType as TimelineItem['quoteEventType'],
    invoiceEventType: activity.invoiceEventType as TimelineItem['invoiceEventType'],
    dealEventType: activity.dealEventType as TimelineItem['dealEventType'],
    bookingEventType: activity.bookingEventType as TimelineItem['bookingEventType'],
    deal: activity.deal
      ? {
          id: activity.deal.id,
          name: activity.deal.name,
          value: Number(activity.deal.value),
          isWon: activity.deal.isWon,
          isLost: activity.deal.isLost,
        }
      : undefined,
    quote: activity.quote
      ? {
          id: activity.quote.id,
          quoteNumber: activity.quote.quoteNumber,
          total: Number(activity.quote.total),
          status: activity.quote.status,
        }
      : undefined,
    invoice: activity.invoice
      ? {
          id: activity.invoice.id,
          invoiceNumber: activity.invoice.invoiceNumber,
          total: Number(activity.invoice.total),
          status: activity.invoice.status,
        }
      : undefined,
    owner: activity.owner,
  }
}

export class ContactService {
  /**
   * List contacts with pagination, filtering, and sorting
   */
  async list(request: FastifyRequest, query: ListContactsQuery): Promise<ListContactsResponse> {
    const {
      search,
      lifecycleStage,
      contactType,
      ownerId,
      groupId,
      tags,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      includeGroups = false,
      branchId,
    } = query

    // Parse pagination from request
    const pagination = parsePagination(request)
    const { skip, take } = getPrismaOffsets(pagination)

    // Build base filter with tenant + access level
    const accessFilter = buildAccessFilter(request)

    // Build where clause
    const where: Record<string, unknown> = {
      ...accessFilter,
      deletedAt: null,
    }

    // Search across multiple fields
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
      ]
    }

    if (lifecycleStage) {
      where.lifecycleStage = lifecycleStage
    }

    if (contactType) {
      where.contactType = contactType
    }

    if (ownerId) {
      where.ownerId = ownerId
    }

    if (tags) {
      const tagArray = tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
      if (tagArray.length > 0) {
        where.tags = { hasSome: tagArray }
      }
    }

    // Filter by contact group
    if (groupId) {
      where.groupMemberships = {
        some: {
          groupId,
          group: {
            deletedAt: null,
          },
        },
      }
    }

    // Filter by branch
    if (branchId) {
      where.primaryBranchId = branchId
    }

    // Financial filters
    const { minRevenue, maxRevenue, minOutstanding, maxOutstanding, hasOutstanding, emailConsent, doNotEmail } = query

    if (minRevenue !== undefined) {
      where.totalRevenue = { ...((where.totalRevenue as Record<string, unknown>) || {}), gte: minRevenue }
    }
    if (maxRevenue !== undefined) {
      where.totalRevenue = { ...((where.totalRevenue as Record<string, unknown>) || {}), lte: maxRevenue }
    }
    if (minOutstanding !== undefined) {
      where.outstandingBalance = {
        ...((where.outstandingBalance as Record<string, unknown>) || {}),
        gte: minOutstanding,
      }
    }
    if (maxOutstanding !== undefined) {
      where.outstandingBalance = {
        ...((where.outstandingBalance as Record<string, unknown>) || {}),
        lte: maxOutstanding,
      }
    }
    if (hasOutstanding === true) {
      where.outstandingBalance = { gt: 0 }
    }
    if (emailConsent !== undefined) {
      where.emailConsent = emailConsent
    }
    if (doNotEmail !== undefined) {
      where.doNotEmail = doNotEmail
    }

    // Validate sortBy field
    const allowedSortFields = [
      'firstName',
      'lastName',
      'email',
      'lifecycleStage',
      'leadScore',
      'createdAt',
      'updatedAt',
      'lastActivityAt',
      // Financial sort fields
      'totalRevenue',
      'outstandingBalance',
      'quoteValuePending',
      'dealPipelineValue',
      'activeSequencesCount',
    ]
    const actualSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt'

    // Build include object conditionally
    const includeObj: Record<string, unknown> = {
      owner: { select: { id: true, firstName: true, lastName: true } },
      primaryBranch: {
        select: {
          id: true,
          name: true,
          code: true,
        },
      },
    }

    // Optionally include group memberships
    if (includeGroups) {
      includeObj.groupMemberships = {
        select: {
          group: {
            select: {
              id: true,
              name: true,
              color: true,
              order: true,
              deletedAt: true,
            },
          },
        },
      }
    }

    // Get paginated results and total count
    const [contacts, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        include: includeObj,
        orderBy: { [actualSortBy]: sortOrder },
        skip,
        take,
      }),
      prisma.contact.count({ where }),
    ])

    return {
      contacts: contacts.map((c) => toContactResponse(c, { includeGroups })),
      pagination: buildPaginationMeta(total, pagination),
    }
  }

  /**
   * Get a single contact by ID with full details
   */
  async getById(
    request: FastifyRequest,
    id: string
  ): Promise<{ contact: ContactResponse; recentActivities: unknown[] }> {
    const contact = await prisma.contact.findFirst({
      where: {
        id,
        tenantId: request.tenant!.id,
        deletedAt: null,
      },
      include: {
        owner: { select: { id: true, firstName: true, lastName: true } },
        primaryBranch: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        groupMemberships: {
          where: { group: { deletedAt: null } },
          include: { group: { select: { id: true, name: true, color: true, order: true, deletedAt: true } } },
        },
        currentVehicle: {
          select: {
            id: true,
            make: true,
            model: true,
            variant: true,
            year: true,
            registrationNo: true,
            mileage: true,
            mileageUnit: true,
            exteriorColor: true,
            soldDate: true,
          },
        },
      },
    })

    if (!contact) {
      throw new NotFoundError('Contact', id)
    }

    // Check access level
    const canAccess = this.canAccessContact(request, contact)
    if (!canAccess) {
      throw new ForbiddenError('You do not have access to this contact')
    }

    // Get recent activities
    const recentActivities = await prisma.activity.findMany({
      where: { contactId: id, tenantId: request.tenant!.id },
      orderBy: { createdAt: 'desc' },
      take: 10,
    })

    const response = toContactResponse(contact)

    return {
      contact: response,
      recentActivities,
    }
  }

  /**
   * Create a new contact
   */
  async create(request: FastifyRequest, data: CreateContactInput): Promise<ContactResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Check for duplicate email within tenant
    if (data.email) {
      const existing = await prisma.contact.findFirst({
        where: { tenantId, email: data.email, deletedAt: null },
      })
      if (existing) {
        throw new ConflictError('A contact with this email already exists')
      }
    }

    // Validate branch if provided
    if (data.primaryBranchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: data.primaryBranchId, tenantId, deletedAt: null },
      })
      if (!branch) {
        throw new NotFoundError('Branch', data.primaryBranchId)
      }
    }

    // Normalize identifiers for cross-channel matching
    const emailNormalized = data.email ? normalizeEmail(data.email) : null
    const phoneNormalized = data.phone ? normalizePhoneToE164(data.phone, 'US') : null
    const mobileNormalized = data.mobile ? normalizePhoneToE164(data.mobile, 'US') : null

    const contact = await prisma.contact.create({
      data: {
        ...data,
        tenantId,
        ownerId: userId,
        createdBy: userId,
        customFields: (data.customFields ?? {}) as object,
        tags: data.tags ?? [],
        emailNormalized,
        phoneNormalized,
        mobileNormalized,
      },
      include: {
        owner: { select: { id: true, firstName: true, lastName: true } },
        primaryBranch: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    })

    return toContactResponse(contact)
  }

  /**
   * Update a contact
   */
  async update(request: FastifyRequest, id: string, data: UpdateContactInput): Promise<ContactResponse> {
    const tenantId = request.tenant!.id

    // Find the contact
    const contact = await prisma.contact.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!contact) {
      throw new NotFoundError('Contact', id)
    }

    // Check access level
    const canAccess = this.canAccessContact(request, contact)
    if (!canAccess) {
      throw new ForbiddenError('You do not have access to update this contact')
    }

    // Check for duplicate email if changing email
    if (data.email && data.email !== contact.email) {
      const existing = await prisma.contact.findFirst({
        where: { tenantId, email: data.email, deletedAt: null, id: { not: id } },
      })
      if (existing) {
        throw new ConflictError('A contact with this email already exists')
      }
    }

    // Verify ownerId if provided
    if (data.ownerId) {
      const owner = await prisma.tenantUser.findFirst({
        where: { tenantId, userId: data.ownerId },
      })
      if (!owner) {
        throw new NotFoundError('Owner user', data.ownerId)
      }
    }

    // Validate branch if provided
    if (data.primaryBranchId !== undefined && data.primaryBranchId !== null) {
      const branch = await prisma.branch.findFirst({
        where: { id: data.primaryBranchId, tenantId, deletedAt: null },
      })
      if (!branch) {
        throw new NotFoundError('Branch', data.primaryBranchId)
      }
    }

    // Merge custom fields if provided
    const updatedCustomFields = data.customFields
      ? { ...(contact.customFields as object), ...data.customFields }
      : contact.customFields

    // Update normalized fields when identifiers change
    const updateData: Record<string, unknown> = {
      ...data,
      customFields: updatedCustomFields as object,
    }

    if (data.email !== undefined) {
      updateData.emailNormalized = data.email ? normalizeEmail(data.email) : null
    }
    if (data.phone !== undefined) {
      updateData.phoneNormalized = data.phone ? normalizePhoneToE164(data.phone, 'US') : null
    }
    if (data.mobile !== undefined) {
      updateData.mobileNormalized = data.mobile ? normalizePhoneToE164(data.mobile, 'US') : null
    }

    const updated = await prisma.contact.update({
      where: { id },
      data: updateData,
      include: {
        owner: { select: { id: true, firstName: true, lastName: true } },
        primaryBranch: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    })

    // Trigger smart group membership change detection
    // This is done asynchronously to not block the response
    try {
      const { groupAutomationService } = await import('../group-automations/group-automation.service.js')
      // Fire and forget - don't await to avoid slowing down the update
      groupAutomationService.updateSmartGroupMembershipCache(tenantId, id).catch((error) => {
        logger.error({ contactId: id, error }, 'Failed to update smart group membership cache')
      })
    } catch (error) {
      logger.error({ contactId: id, error }, 'Failed to load group automation service')
    }

    return toContactResponse(updated)
  }

  /**
   * Soft delete a contact
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const contact = await prisma.contact.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!contact) {
      throw new NotFoundError('Contact', id)
    }

    // Check access level
    const canAccess = this.canAccessContact(request, contact)
    if (!canAccess) {
      throw new ForbiddenError('You do not have access to delete this contact')
    }

    await prisma.contact.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  /**
   * Bulk create contacts
   */
  async bulkCreate(request: FastifyRequest, contacts: CreateContactInput[]): Promise<BulkCreateResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const created: ContactResponse[] = []
    const errors: Array<{ index: number; error: string }> = []

    for (let i = 0; i < contacts.length; i++) {
      const data = contacts[i]
      try {
        // Check for duplicate email within tenant
        if (data.email) {
          const existing = await prisma.contact.findFirst({
            where: { tenantId, email: data.email, deletedAt: null },
          })
          if (existing) {
            errors.push({ index: i, error: 'A contact with this email already exists' })
            continue
          }
        }

        // Normalize identifiers for cross-channel matching
        const emailNormalized = data.email ? normalizeEmail(data.email) : null
        const phoneNormalized = data.phone ? normalizePhoneToE164(data.phone, 'US') : null
        const mobileNormalized = data.mobile ? normalizePhoneToE164(data.mobile, 'US') : null

        const contact = await prisma.contact.create({
          data: {
            ...data,
            tenantId,
            ownerId: userId,
            createdBy: userId,
            customFields: (data.customFields ?? {}) as object,
            tags: data.tags ?? [],
            emailNormalized,
            phoneNormalized,
            mobileNormalized,
          },
          include: {
            owner: { select: { id: true, firstName: true, lastName: true } },
            primaryBranch: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        })

        created.push(toContactResponse(contact))
      } catch (error) {
        errors.push({
          index: i,
          error: error instanceof Error ? error.message : 'Unknown error',
        })
      }
    }

    return { created, errors }
  }

  /**
   * Bulk update contacts
   */
  async bulkUpdate(request: FastifyRequest, ids: string[], updates: UpdateContactInput): Promise<BulkUpdateResponse> {
    const tenantId = request.tenant!.id
    const accessFilter = buildAccessFilter(request)

    let updated = 0
    const errors: Array<{ id: string; error: string }> = []

    for (const id of ids) {
      try {
        // Find and verify access
        const contact = await prisma.contact.findFirst({
          where: { id, tenantId, deletedAt: null },
        })

        if (!contact) {
          errors.push({ id, error: 'Contact not found' })
          continue
        }

        const canAccess = this.canAccessContact(request, contact)
        if (!canAccess) {
          errors.push({ id, error: 'Access denied' })
          continue
        }

        // Check email uniqueness if changing
        if (updates.email && updates.email !== contact.email) {
          const existing = await prisma.contact.findFirst({
            where: { tenantId, email: updates.email, deletedAt: null, id: { not: id } },
          })
          if (existing) {
            errors.push({ id, error: 'Email already exists' })
            continue
          }
        }

        // Merge custom fields if provided
        const updatedCustomFields = updates.customFields
          ? { ...(contact.customFields as object), ...updates.customFields }
          : undefined

        // Update normalized fields when identifiers change
        const updateData: Record<string, unknown> = {
          ...updates,
          ...(updatedCustomFields && { customFields: updatedCustomFields as object }),
        }

        if (updates.email !== undefined) {
          updateData.emailNormalized = updates.email ? normalizeEmail(updates.email) : null
        }
        if (updates.phone !== undefined) {
          updateData.phoneNormalized = updates.phone ? normalizePhoneToE164(updates.phone, 'US') : null
        }
        if (updates.mobile !== undefined) {
          updateData.mobileNormalized = updates.mobile ? normalizePhoneToE164(updates.mobile, 'US') : null
        }

        await prisma.contact.update({
          where: { id },
          data: updateData,
        })

        updated++
      } catch (error) {
        errors.push({
          id,
          error: error instanceof Error ? error.message : 'Unknown error',
        })
      }
    }

    return { updated, errors }
  }

  /**
   * Bulk soft delete contacts
   */
  async bulkDelete(request: FastifyRequest, ids: string[]): Promise<BulkDeleteResponse> {
    const tenantId = request.tenant!.id

    let deleted = 0

    for (const id of ids) {
      try {
        const contact = await prisma.contact.findFirst({
          where: { id, tenantId, deletedAt: null },
        })

        if (!contact) {
          continue
        }

        const canAccess = this.canAccessContact(request, contact)
        if (!canAccess) {
          continue
        }

        await prisma.contact.update({
          where: { id },
          data: { deletedAt: new Date() },
        })

        deleted++
      } catch {
        // Skip errors in bulk delete
      }
    }

    return { deleted }
  }

  /**
   * Add tags to a contact
   */
  async addTags(request: FastifyRequest, id: string, tagsToAdd: string[]): Promise<ContactResponse> {
    const tenantId = request.tenant!.id

    const contact = await prisma.contact.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!contact) {
      throw new NotFoundError('Contact', id)
    }

    const canAccess = this.canAccessContact(request, contact)
    if (!canAccess) {
      throw new ForbiddenError('You do not have access to update this contact')
    }

    // Merge tags without duplicates
    const existingTags = new Set(contact.tags)
    for (const tag of tagsToAdd) {
      existingTags.add(tag)
    }

    const updated = await prisma.contact.update({
      where: { id },
      data: { tags: Array.from(existingTags) },
      include: {
        owner: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    return toContactResponse(updated)
  }

  /**
   * Remove tags from a contact
   */
  async removeTags(request: FastifyRequest, id: string, tagsToRemove: string[]): Promise<ContactResponse> {
    const tenantId = request.tenant!.id

    const contact = await prisma.contact.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!contact) {
      throw new NotFoundError('Contact', id)
    }

    const canAccess = this.canAccessContact(request, contact)
    if (!canAccess) {
      throw new ForbiddenError('You do not have access to update this contact')
    }

    // Remove specified tags
    const removeSet = new Set(tagsToRemove)
    const updatedTags = contact.tags.filter((tag) => !removeSet.has(tag))

    const updated = await prisma.contact.update({
      where: { id },
      data: { tags: updatedTags },
      include: {
        owner: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    return toContactResponse(updated)
  }

  /**
   * Get all conversations for a contact across all channels
   */
  async getContactConversations(
    request: FastifyRequest,
    contactId: string,
    query: ContactConversationsQuery
  ): Promise<ContactConversationsResponse> {
    const tenantId = request.tenant!.id
    const { limit = 15, offset = 0 } = query

    // Verify contact exists
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, tenantId, deletedAt: null },
      select: { id: true },
    })

    if (!contact) {
      throw new NotFoundError('Contact', contactId)
    }

    // Fetch conversations with last message
    const [conversations, total] = await Promise.all([
      prisma.conversation.findMany({
        where: {
          tenantId,
          contactId,
        },
        select: {
          id: true,
          subject: true,
          channel: true,
          status: true,
          lastMessageAt: true,
          unreadCount: true,
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { content: true },
          },
        },
        orderBy: { lastMessageAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.conversation.count({
        where: { tenantId, contactId },
      }),
    ])

    return {
      conversations: conversations.map((conv) => ({
        id: conv.id,
        subject: conv.subject,
        channel: conv.channel,
        status: conv.status,
        lastMessageAt: conv.lastMessageAt?.toISOString() ?? null,
        lastMessagePreview: conv.messages[0]?.content?.slice(0, 100) ?? null,
        unreadCount: conv.unreadCount ?? 0,
      })),
      total,
      limit,
      offset,
      hasMore: offset + conversations.length < total,
    }
  }

  /**
   * Get timeline of all activities for a contact
   */
  async getContactTimeline(
    request: FastifyRequest,
    contactId: string,
    query: TimelineQuery
  ): Promise<TimelineResponse> {
    const tenantId = request.tenant!.id
    const { limit = 30, offset = 0, type } = query

    // Verify contact exists and belongs to tenant
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, tenantId, deletedAt: null },
      select: { id: true },
    })

    if (!contact) {
      throw new NotFoundError('Contact', contactId)
    }

    // Build where clause
    const where: Prisma.ActivityWhereInput = {
      tenantId,
      contactId,
      deletedAt: null,
    }

    // Add type filter if provided
    if (type) {
      if (Array.isArray(type)) {
        where.type = { in: type as any }
      } else {
        where.type = type as any
      }
    }

    // Fetch with eager loading (single query, no N+1)
    const [activities, total] = await Promise.all([
      prisma.activity.findMany({
        where,
        include: {
          deal: { select: { id: true, name: true, value: true, isWon: true, isLost: true } },
          quote: { select: { id: true, quoteNumber: true, total: true, status: true } },
          invoice: { select: { id: true, invoiceNumber: true, total: true, status: true } },
          owner: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.activity.count({ where }),
    ])

    return {
      items: activities.map(toTimelineItem),
      total,
      limit,
      offset,
      hasMore: offset + activities.length < total,
    }
  }

  /**
   * Get customer context for automotive: vehicle, F&I products, claims, trade-ins
   */
  async getCustomerContext(
    contactId: string,
    tenantId: string
  ): Promise<{
    isCustomer: boolean
    customerSince: string | null
    currentVehicle: {
      id: string
      make: string
      model: string
      variant: string | null
      year: number
      registrationNo: string | null
      mileage: number
      mileageUnit: string
      exteriorColor: string | null
      purchaseDate: string | null
      primaryImage: { url: string; thumbnailUrl: string | null } | null
    } | null
    fiProducts: Array<{
      id: string
      productName: string
      productType: string
      providerName: string | null
      status: string
      termMonths: number | null
      coverageKm: number | null
      contractStartDate: string | null
      contractEndDate: string | null
      sellPrice: number
      isExpired: boolean
      isActive: boolean
      dealId: string
      dealName: string
      claimCount: number
    }>
    tradeIns: Array<{
      id: string
      make: string
      model: string
      year: number
      registrationNo: string | null
      acceptedValue: number | null
      tradedDate: string
    }>
    claims: Array<{
      id: string
      claimNumber: string
      claimType: string
      status: string
      claimDate: string
      estimatedAmount: number | null
      approvedAmount: number | null
      paidAmount: number | null
    }>
    stats: {
      totalVehiclesPurchased: number
      totalTradeIns: number
      activeFIProducts: number
      expiredFIProducts: number
      totalClaims: number
      pendingClaims: number
    }
  }> {
    // Fetch the contact with their current vehicle
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, tenantId, deletedAt: null },
      select: {
        id: true,
        customerSince: true,
        currentVehicleId: true,
        currentVehicle: {
          select: {
            id: true,
            make: true,
            model: true,
            variant: true,
            year: true,
            registrationNo: true,
            mileage: true,
            mileageUnit: true,
            exteriorColor: true,
            soldDate: true,
            mediaItems: {
              where: { deletedAt: null },
              orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
              take: 1,
              select: { url: true, thumbnailUrl: true },
            },
          },
        },
      },
    })

    if (!contact) {
      throw new NotFoundError('Contact', contactId)
    }

    const isCustomer = !!contact.customerSince

    // Fetch deals for this contact to get F&I products and trade-ins
    const deals = await prisma.deal.findMany({
      where: {
        tenantId,
        contactId,
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        isWon: true,
        actualCloseDate: true,
        fiProducts: {
          select: {
            id: true,
            productName: true,
            productType: true,
            providerName: true,
            contractStartDate: true,
            contractEndDate: true,
            termMonths: true,
            coverageKm: true,
            sellPrice: true,
            status: true,
            claimCount: true,
          },
        },
        dealTradeIns: {
          select: {
            tradeIn: {
              select: {
                id: true,
                make: true,
                model: true,
                year: true,
                registrationNo: true,
                acceptedValue: true,
              },
            },
          },
        },
      },
    })

    // Process F&I products from won deals
    const fiProducts: Array<{
      id: string
      productName: string
      productType: string
      providerName: string | null
      status: string
      termMonths: number | null
      coverageKm: number | null
      contractStartDate: string | null
      contractEndDate: string | null
      sellPrice: number
      isExpired: boolean
      isActive: boolean
      dealId: string
      dealName: string
      claimCount: number
    }> = []

    const now = new Date()
    let activeFIProducts = 0
    let expiredFIProducts = 0

    for (const deal of deals) {
      if (deal.isWon && deal.fiProducts) {
        for (const fp of deal.fiProducts) {
          // Determine if expired based on contract end date
          const isExpired = fp.contractEndDate ? new Date(fp.contractEndDate) < now : false
          // Active if status is ACTIVE/FUNDED/SOLD and not expired
          const isActive = (fp.status === 'ACTIVE' || fp.status === 'FUNDED' || fp.status === 'SOLD') && !isExpired

          if (isExpired) {
            expiredFIProducts++
          } else if (isActive) {
            activeFIProducts++
          }

          fiProducts.push({
            id: fp.id,
            productName: fp.productName || 'Unknown Product',
            productType: fp.productType || 'UNKNOWN',
            providerName: fp.providerName || null,
            status: fp.status,
            termMonths: fp.termMonths || null,
            coverageKm: fp.coverageKm || null,
            contractStartDate: fp.contractStartDate?.toISOString() || null,
            contractEndDate: fp.contractEndDate?.toISOString() || null,
            sellPrice: fp.sellPrice ? Number(fp.sellPrice) : 0,
            isExpired,
            isActive,
            dealId: deal.id,
            dealName: deal.name,
            claimCount: fp.claimCount || 0,
          })
        }
      }
    }

    // Process trade-ins from deals
    const tradeIns: Array<{
      id: string
      make: string
      model: string
      year: number
      registrationNo: string | null
      acceptedValue: number | null
      tradedDate: string
    }> = []

    for (const deal of deals) {
      if (deal.dealTradeIns && deal.isWon) {
        for (const dti of deal.dealTradeIns) {
          tradeIns.push({
            id: dti.tradeIn.id,
            make: dti.tradeIn.make,
            model: dti.tradeIn.model,
            year: dti.tradeIn.year,
            registrationNo: dti.tradeIn.registrationNo,
            acceptedValue: dti.tradeIn.acceptedValue ? Number(dti.tradeIn.acceptedValue) : null,
            tradedDate: deal.actualCloseDate?.toISOString() || new Date().toISOString(),
          })
        }
      }
    }

    // Fetch claims for this contact
    const claimsData = await prisma.fIClaim.findMany({
      where: {
        tenantId,
        contactId,
        deletedAt: null,
      },
      select: {
        id: true,
        claimNumber: true,
        claimType: true,
        status: true,
        claimDate: true,
        estimatedAmount: true,
        approvedAmount: true,
        paidAmount: true,
      },
      orderBy: { claimDate: 'desc' },
    })

    const claims = claimsData.map(
      (claim: {
        id: string
        claimNumber: string | null
        claimType: string
        status: string
        claimDate: Date
        estimatedAmount: { toNumber(): number } | null
        approvedAmount: { toNumber(): number } | null
        paidAmount: { toNumber(): number } | null
      }) => ({
        id: claim.id,
        claimNumber: claim.claimNumber || '',
        claimType: claim.claimType,
        status: claim.status,
        claimDate: claim.claimDate?.toISOString() || new Date().toISOString(),
        estimatedAmount: claim.estimatedAmount ? Number(claim.estimatedAmount) : null,
        approvedAmount: claim.approvedAmount ? Number(claim.approvedAmount) : null,
        paidAmount: claim.paidAmount ? Number(claim.paidAmount) : null,
      })
    )

    const pendingClaims = claimsData.filter(
      (c: { status: string }) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW' || c.status === 'DRAFT'
    ).length

    // Count vehicles purchased (won deals with a vehicle)
    const vehiclesPurchased = await prisma.deal.count({
      where: {
        tenantId,
        contactId,
        isWon: true,
        vehicleId: { not: null },
        deletedAt: null,
      },
    })

    // Get primary image if available and sign URLs
    let primaryImage = null
    const mediaItem = contact.currentVehicle?.mediaItems?.[0]
    if (mediaItem && isStorageConfigured()) {
      try {
        const signedUrl = await getFileUrl(mediaItem.url)
        const signedThumbnailUrl = mediaItem.thumbnailUrl ? await getFileUrl(mediaItem.thumbnailUrl) : null
        primaryImage = {
          url: signedUrl,
          thumbnailUrl: signedThumbnailUrl,
        }
      } catch (error) {
        logger.warn({ error, vehicleId: contact.currentVehicle?.id }, 'Failed to sign vehicle image URL')
      }
    }

    return {
      isCustomer,
      customerSince: contact.customerSince?.toISOString() || null,
      currentVehicle: contact.currentVehicle
        ? {
            id: contact.currentVehicle.id,
            make: contact.currentVehicle.make,
            model: contact.currentVehicle.model,
            variant: contact.currentVehicle.variant,
            year: contact.currentVehicle.year,
            registrationNo: contact.currentVehicle.registrationNo,
            mileage: contact.currentVehicle.mileage,
            mileageUnit: contact.currentVehicle.mileageUnit,
            exteriorColor: contact.currentVehicle.exteriorColor,
            purchaseDate: contact.currentVehicle.soldDate?.toISOString() || null,
            primaryImage,
          }
        : null,
      fiProducts,
      tradeIns,
      claims,
      stats: {
        totalVehiclesPurchased: vehiclesPurchased,
        totalTradeIns: tradeIns.length,
        activeFIProducts,
        expiredFIProducts,
        totalClaims: claims.length,
        pendingClaims,
      },
    }
  }

  /**
   * Check if user can access a contact based on data access level
   */
  private canAccessContact(request: FastifyRequest, contact: { ownerId: string }): boolean {
    const accessLevel = getDataAccessLevel(request)

    if (accessLevel === 'all' || accessLevel === 'team') {
      return true
    }

    // 'own' access level - can only access contacts they own
    return contact.ownerId === request.user!.userId
  }
}
