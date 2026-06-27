import type { FastifyRequest } from 'fastify'
import { prisma, env } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, BadRequestError, ForbiddenError } from '../../../utils/errors.js'
import { getBranchFilter, canAccessBranch, isCorporateUser } from '../../../utils/branchAccess.js'
import { emailService } from '../../email/email.service.js'
import { logger } from '../../../utils/logger.js'
import type {
  CreateFIClaimV2Input,
  UpdateFIClaimV2Input,
  ResolveFIClaimV2Input,
  MarkClaimPaidV2Input,
  ListFIClaimV2Query,
  GenerateClaimLinkInput,
  PublicUpdateFIClaimInput,
  SendClaimFormInput,
} from './fi-claim-v2.schema.js'
import type { FIClaimV2Response, FIClaimV2Summary } from './fi-claim-v2.types.js'
import { FIClaimStatus, FIClaimType, type Prisma } from '../../../generated/prisma/client.js'
import { v4 as uuidv4 } from 'uuid'

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
}

const branchSelect = {
  id: true,
  name: true,
  code: true,
}

const contactSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
}

function getUserName(user: { firstName: string; lastName: string } | null | undefined): string {
  if (!user) return 'Unknown'
  return `${user.firstName} ${user.lastName}`.trim()
}

function getContactName(contact: { firstName: string; lastName: string } | null | undefined): string {
  if (!contact) return 'Unknown'
  return `${contact.firstName} ${contact.lastName}`.trim()
}

function generateClaimNumber(): string {
  const timestamp = Date.now().toString(36).toUpperCase()
  const random = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `CLM-${timestamp}-${random}`
}

function toFIClaimV2Response(claim: any): FIClaimV2Response {
  // Get customer name - either from linked contact or captured details
  let customerName = ''
  if (claim.contact) {
    customerName = getContactName(claim.contact)
  } else if (claim.customerFirstName || claim.customerLastName) {
    customerName = `${claim.customerFirstName || ''} ${claim.customerLastName || ''}`.trim()
  }

  return {
    id: claim.id,
    tenantId: claim.tenantId,
    branchId: claim.branchId,

    // Optional links
    dealFIProductId: claim.dealFIProductId,
    contactId: claim.contactId,

    // Claim details
    claimNumber: claim.claimNumber,
    claimType: claim.claimType,
    claimDate: claim.claimDate.toISOString(),
    description: claim.description,
    estimatedAmount: claim.estimatedAmount ? Number(claim.estimatedAmount) : null,
    approvedAmount: claim.approvedAmount ? Number(claim.approvedAmount) : null,
    status: claim.status,
    currency: claim.currency,

    // Customer details
    customerFirstName: claim.customerFirstName,
    customerLastName: claim.customerLastName,
    customerEmail: claim.customerEmail,
    customerPhone: claim.customerPhone,
    customerName, // Computed field

    // Public submission
    claimToken: claim.claimToken,
    submittedViaPublic: claim.submittedViaPublic,

    // Resolution
    resolvedAt: claim.resolvedAt?.toISOString() ?? null,
    resolvedBy: claim.resolvedBy,
    resolutionNotes: claim.resolutionNotes,

    // Payment
    paidAmount: claim.paidAmount ? Number(claim.paidAmount) : null,
    paidAt: claim.paidAt?.toISOString() ?? null,
    paidBy: claim.paidBy,

    // Audit
    createdBy: claim.createdBy,
    createdAt: claim.createdAt.toISOString(),
    updatedAt: claim.updatedAt.toISOString(),

    // Relations
    branch: claim.branch
      ? {
          id: claim.branch.id,
          name: claim.branch.name,
          code: claim.branch.code,
        }
      : undefined,
    contact: claim.contact
      ? {
          id: claim.contact.id,
          firstName: claim.contact.firstName,
          lastName: claim.contact.lastName,
          email: claim.contact.email,
          phone: claim.contact.phone,
        }
      : undefined,
    dealFIProduct: claim.dealFIProduct
      ? {
          id: claim.dealFIProduct.id,
          productName: claim.dealFIProduct.productName,
          productType: claim.dealFIProduct.productType,
          dealId: claim.dealFIProduct.dealId,
          deal: claim.dealFIProduct.deal
            ? {
                dealNumber: claim.dealFIProduct.deal.id.substring(0, 8).toUpperCase(),
                contactName: getContactName(claim.dealFIProduct.deal.contact),
              }
            : undefined,
        }
      : undefined,
    createdByUser: claim.createdByUser
      ? {
          id: claim.createdByUser.id,
          name: getUserName(claim.createdByUser),
        }
      : undefined,
    resolvedByUser: claim.resolvedByUser
      ? {
          id: claim.resolvedByUser.id,
          name: getUserName(claim.resolvedByUser),
        }
      : undefined,
    paidByUser: claim.paidByUser
      ? {
          id: claim.paidByUser.id,
          name: getUserName(claim.paidByUser),
        }
      : undefined,
    documentCount: claim._count?.documents ?? 0,
  }
}

export class FIClaimV2Service {
  async list(request: FastifyRequest, query: ListFIClaimV2Query) {
    const tenantId = (request as any).tenant!.id
    const {
      page,
      limit,
      branchId,
      contactId,
      dealFIProductId,
      claimType,
      status,
      fromDate,
      toDate,
      minAmount,
      maxAmount,
      search,
      sortBy,
      sortOrder,
    } = query

    // Build base where clause
    const where: Prisma.FIClaimWhereInput = {
      tenantId,
      deletedAt: null,
    }

    // Apply branch filter based on user access
    if (branchId) {
      if (!canAccessBranch(request, branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = branchId
    } else if (!isCorporateUser(request)) {
      // Non-corporate users only see their branches
      const branchFilter = getBranchFilter(request)
      if (branchFilter.branchId) {
        where.branchId = branchFilter.branchId
      }
    }

    if (contactId) {
      where.contactId = contactId
    }

    if (dealFIProductId) {
      where.dealFIProductId = dealFIProductId
    }

    if (claimType) {
      where.claimType = Array.isArray(claimType) ? { in: claimType } : claimType
    }

    if (status) {
      where.status = Array.isArray(status) ? { in: status } : status
    }

    if (fromDate || toDate) {
      where.claimDate = {}
      if (fromDate) where.claimDate.gte = new Date(fromDate)
      if (toDate) where.claimDate.lte = new Date(toDate)
    }

    if (minAmount !== undefined || maxAmount !== undefined) {
      where.estimatedAmount = {}
      if (minAmount !== undefined) where.estimatedAmount.gte = minAmount
      if (maxAmount !== undefined) where.estimatedAmount.lte = maxAmount
    }

    if (search) {
      where.OR = [
        { claimNumber: { contains: search, mode: 'insensitive' } },
        { customerFirstName: { contains: search, mode: 'insensitive' } },
        { customerLastName: { contains: search, mode: 'insensitive' } },
        { customerEmail: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { contact: { firstName: { contains: search, mode: 'insensitive' } } },
        { contact: { lastName: { contains: search, mode: 'insensitive' } } },
      ]
    }

    const [items, total] = await Promise.all([
      prisma.fIClaim.findMany({
        where,
        include: {
          branch: { select: branchSelect },
          contact: { select: contactSelect },
          dealFIProduct: {
            select: {
              id: true,
              productName: true,
              productType: true,
              dealId: true,
              deal: {
                select: {
                  id: true,
                  contact: { select: { firstName: true, lastName: true } },
                },
              },
            },
          },
          createdByUser: { select: userSelect },
          resolvedByUser: { select: userSelect },
          paidByUser: { select: userSelect },
          _count: { select: { documents: true } },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.fIClaim.count({ where }),
    ])

    return {
      items: items.map(toFIClaimV2Response),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  async getById(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id

    const claim = await prisma.fIClaim.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        branch: { select: branchSelect },
        contact: { select: contactSelect },
        dealFIProduct: {
          select: {
            id: true,
            productName: true,
            productType: true,
            dealId: true,
            deal: {
              select: {
                id: true,
                contact: { select: { firstName: true, lastName: true } },
              },
            },
          },
        },
        createdByUser: { select: userSelect },
        resolvedByUser: { select: userSelect },
        paidByUser: { select: userSelect },
        _count: { select: { documents: true } },
      },
    })

    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    // Verify branch access
    if (!canAccessBranch(request, claim.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    return toFIClaimV2Response(claim)
  }

  async create(request: FastifyRequest, data: CreateFIClaimV2Input) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).user!.userId

    // Verify branch access
    if (!canAccessBranch(request, data.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Verify branch exists
    const branch = await prisma.branch.findFirst({
      where: { id: data.branchId, tenantId, deletedAt: null },
    })
    if (!branch) {
      throw new NotFoundError('Branch not found')
    }

    // Verify contact if provided
    if (data.contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: data.contactId, tenantId, deletedAt: null },
      })
      if (!contact) {
        throw new NotFoundError('Contact not found')
      }
    }

    // Verify deal F&I product if provided
    if (data.dealFIProductId) {
      const dealFIProduct = await prisma.dealFIProduct.findFirst({
        where: { id: data.dealFIProductId, tenantId, deletedAt: null },
      })
      if (!dealFIProduct) {
        throw new NotFoundError('Deal F&I product not found')
      }
    }

    const claim = await prisma.fIClaim.create({
      data: {
        tenantId,
        branchId: data.branchId,
        ...(data.dealFIProductId && { dealFIProductId: data.dealFIProductId }),
        ...(data.contactId && { contactId: data.contactId }),
        claimNumber: generateClaimNumber(),
        claimType: data.claimType,
        claimDate: new Date(data.claimDate),
        description: data.description ?? null,
        estimatedAmount: data.estimatedAmount ?? null,
        status: FIClaimStatus.DRAFT,
        customerFirstName: data.customerFirstName ?? null,
        customerLastName: data.customerLastName ?? null,
        customerEmail: data.customerEmail ?? null,
        customerPhone: data.customerPhone ?? null,
        createdBy: userId,
      },
      include: {
        branch: { select: branchSelect },
        contact: { select: contactSelect },
        dealFIProduct: {
          select: {
            id: true,
            productName: true,
            productType: true,
            dealId: true,
            deal: {
              select: {
                id: true,
                contact: { select: { firstName: true, lastName: true } },
              },
            },
          },
        },
        createdByUser: { select: userSelect },
        _count: { select: { documents: true } },
      },
    })

    return toFIClaimV2Response(claim)
  }

  async update(request: FastifyRequest, id: string, data: UpdateFIClaimV2Input) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.fIClaim.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Claim not found')
    }

    // Verify branch access
    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Can only update draft or submitted claims
    const updatableStatuses: FIClaimStatus[] = [
      FIClaimStatus.DRAFT,
      FIClaimStatus.SUBMITTED,
      FIClaimStatus.UNDER_REVIEW,
    ]
    if (!updatableStatuses.includes(existing.status)) {
      throw new BadRequestError(`Cannot update claim with status: ${existing.status}`)
    }

    // Verify contact if changing
    if (data.contactId && data.contactId !== existing.contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: data.contactId, tenantId, deletedAt: null },
      })
      if (!contact) {
        throw new NotFoundError('Contact not found')
      }
    }

    const claim = await prisma.fIClaim.update({
      where: { id },
      data: {
        contactId: data.contactId,
        claimType: data.claimType,
        claimDate: data.claimDate ? new Date(data.claimDate) : undefined,
        description: data.description,
        estimatedAmount: data.estimatedAmount,
        customerFirstName: data.customerFirstName,
        customerLastName: data.customerLastName,
        customerEmail: data.customerEmail,
        customerPhone: data.customerPhone,
      },
      include: {
        branch: { select: branchSelect },
        contact: { select: contactSelect },
        dealFIProduct: {
          select: {
            id: true,
            productName: true,
            productType: true,
            dealId: true,
            deal: {
              select: {
                id: true,
                contact: { select: { firstName: true, lastName: true } },
              },
            },
          },
        },
        createdByUser: { select: userSelect },
        resolvedByUser: { select: userSelect },
        paidByUser: { select: userSelect },
        _count: { select: { documents: true } },
      },
    })

    return toFIClaimV2Response(claim)
  }

  async delete(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.fIClaim.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Claim not found')
    }

    // Verify branch access
    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Can only delete draft or submitted claims
    const deletableStatuses: FIClaimStatus[] = [FIClaimStatus.DRAFT, FIClaimStatus.SUBMITTED]
    if (!deletableStatuses.includes(existing.status)) {
      throw new BadRequestError(`Cannot delete claim with status: ${existing.status}`)
    }

    // Soft delete
    await prisma.fIClaim.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  async markUnderReview(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.fIClaim.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Claim not found')
    }

    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    if (existing.status !== FIClaimStatus.SUBMITTED) {
      throw new BadRequestError(`Cannot mark as under review from status: ${existing.status}`)
    }

    const claim = await prisma.fIClaim.update({
      where: { id },
      data: { status: FIClaimStatus.UNDER_REVIEW },
      include: {
        branch: { select: branchSelect },
        contact: { select: contactSelect },
        dealFIProduct: {
          select: {
            id: true,
            productName: true,
            productType: true,
            dealId: true,
            deal: {
              select: {
                id: true,
                contact: { select: { firstName: true, lastName: true } },
              },
            },
          },
        },
        createdByUser: { select: userSelect },
        resolvedByUser: { select: userSelect },
        paidByUser: { select: userSelect },
        _count: { select: { documents: true } },
      },
    })

    return toFIClaimV2Response(claim)
  }

  /**
   * Submit a draft claim (DRAFT -> SUBMITTED)
   */
  async submit(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.fIClaim.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Claim not found')
    }

    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    if (existing.status !== FIClaimStatus.DRAFT) {
      throw new BadRequestError(`Cannot submit claim with status: ${existing.status}`)
    }

    const claim = await prisma.fIClaim.update({
      where: { id },
      data: {
        status: FIClaimStatus.SUBMITTED,
      },
      include: {
        branch: { select: branchSelect },
        contact: { select: contactSelect },
        dealFIProduct: {
          select: {
            id: true,
            productName: true,
            productType: true,
            dealId: true,
            deal: {
              select: {
                id: true,
                contact: { select: { firstName: true, lastName: true } },
              },
            },
          },
        },
        createdByUser: { select: userSelect },
        _count: { select: { documents: true } },
      },
    })

    return toFIClaimV2Response(claim)
  }

  async resolve(request: FastifyRequest, id: string, data: ResolveFIClaimV2Input) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).user!.userId

    const existing = await prisma.fIClaim.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Claim not found')
    }

    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    const resolvableStatuses: FIClaimStatus[] = [FIClaimStatus.SUBMITTED, FIClaimStatus.UNDER_REVIEW]
    if (!resolvableStatuses.includes(existing.status)) {
      throw new BadRequestError(`Cannot resolve claim with status: ${existing.status}`)
    }

    const claim = await prisma.fIClaim.update({
      where: { id },
      data: {
        status: data.status,
        resolvedAt: new Date(),
        resolvedBy: userId,
        resolutionNotes: data.resolutionNotes,
        approvedAmount: data.status === FIClaimStatus.APPROVED ? data.approvedAmount : null,
      },
      include: {
        branch: { select: branchSelect },
        contact: { select: contactSelect },
        dealFIProduct: {
          select: {
            id: true,
            productName: true,
            productType: true,
            dealId: true,
            deal: {
              select: {
                id: true,
                contact: { select: { firstName: true, lastName: true } },
              },
            },
          },
        },
        createdByUser: { select: userSelect },
        resolvedByUser: { select: userSelect },
        paidByUser: { select: userSelect },
        _count: { select: { documents: true } },
      },
    })

    return toFIClaimV2Response(claim)
  }

  async markPaid(request: FastifyRequest, id: string, data: MarkClaimPaidV2Input) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).user!.userId

    const existing = await prisma.fIClaim.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Claim not found')
    }

    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    if (existing.status !== FIClaimStatus.APPROVED) {
      throw new BadRequestError(`Cannot mark as paid from status: ${existing.status}`)
    }

    const claim = await prisma.fIClaim.update({
      where: { id },
      data: {
        status: FIClaimStatus.PAID,
        paidAmount: data.paidAmount,
        paidAt: data.paidAt ? new Date(data.paidAt) : new Date(),
        paidBy: userId,
      },
      include: {
        branch: { select: branchSelect },
        contact: { select: contactSelect },
        dealFIProduct: {
          select: {
            id: true,
            productName: true,
            productType: true,
            dealId: true,
            deal: {
              select: {
                id: true,
                contact: { select: { firstName: true, lastName: true } },
              },
            },
          },
        },
        createdByUser: { select: userSelect },
        resolvedByUser: { select: userSelect },
        paidByUser: { select: userSelect },
        _count: { select: { documents: true } },
      },
    })

    return toFIClaimV2Response(claim)
  }

  async generatePublicLink(request: FastifyRequest, data: GenerateClaimLinkInput) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).user!.userId

    // If branchId provided, verify access and existence
    if (data.branchId) {
      if (!canAccessBranch(request, data.branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }

      const branch = await prisma.branch.findFirst({
        where: { id: data.branchId, tenantId, deletedAt: null },
      })
      if (!branch) {
        throw new NotFoundError('Branch not found')
      }
    }

    // Get tenant slug for the URL
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { slug: true },
    })
    if (!tenant) {
      throw new NotFoundError('Tenant not found')
    }

    // Create a draft claim with a token (branchId is optional)
    const claimToken = uuidv4()
    const claim = await prisma.fIClaim.create({
      data: {
        tenantId,
        ...(data.branchId && { branchId: data.branchId }),
        claimType: data.claimType || FIClaimType.OTHER,
        claimDate: new Date(),
        status: FIClaimStatus.DRAFT,
        claimToken,
        submittedViaPublic: true,
        createdBy: userId,
      },
      include: {
        branch: { select: branchSelect },
        _count: { select: { documents: true } },
      },
    })

    const frontendUrl = env.FRONTEND_URL

    return {
      claim: toFIClaimV2Response(claim),
      publicUrl: `${frontendUrl}/claim/${tenant.slug}/${claimToken}`,
      claimToken,
    }
  }

  /**
   * Generate or retrieve public link for an existing claim
   */
  async generateLinkForClaim(request: FastifyRequest, claimId: string) {
    const tenantId = (request as any).tenant!.id

    const claim = await prisma.fIClaim.findFirst({
      where: { id: claimId, tenantId, deletedAt: null },
    })
    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    // Verify branch access
    if (!canAccessBranch(request, claim.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Get tenant slug for the URL
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { slug: true },
    })
    if (!tenant) {
      throw new NotFoundError('Tenant not found')
    }

    const frontendUrl = env.FRONTEND_URL

    // If claim already has a token, return it
    if (claim.claimToken) {
      return {
        publicUrl: `${frontendUrl}/claim/${tenant.slug}/${claim.claimToken}`,
        claimToken: claim.claimToken,
      }
    }

    // Generate new token and save
    const claimToken = uuidv4()
    await prisma.fIClaim.update({
      where: { id: claimId },
      data: { claimToken },
    })

    return {
      publicUrl: `${frontendUrl}/claim/${tenant.slug}/${claimToken}`,
      claimToken,
    }
  }

  async getSummary(
    request: FastifyRequest,
    branchId?: string,
    fromDate?: string,
    toDate?: string
  ): Promise<FIClaimV2Summary> {
    const tenantId = (request as any).tenant!.id

    const where: Prisma.FIClaimWhereInput = { tenantId, deletedAt: null }

    if (branchId) {
      if (!canAccessBranch(request, branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = branchId
    } else if (!isCorporateUser(request)) {
      const branchFilter = getBranchFilter(request)
      if (branchFilter.branchId) {
        where.branchId = branchFilter.branchId
      }
    }

    if (fromDate || toDate) {
      where.claimDate = {}
      if (fromDate) where.claimDate.gte = new Date(fromDate)
      if (toDate) where.claimDate.lte = new Date(toDate)
    }

    const claims = await prisma.fIClaim.findMany({
      where,
      select: {
        status: true,
        claimType: true,
        estimatedAmount: true,
        approvedAmount: true,
        paidAmount: true,
      },
    })

    const summary: FIClaimV2Summary = {
      totalClaims: claims.length,
      totalEstimatedAmount: 0,
      draftClaims: 0,
      submittedClaims: 0,
      submittedAmount: 0,
      underReviewClaims: 0,
      underReviewAmount: 0,
      approvedClaims: 0,
      approvedAmount: 0,
      deniedClaims: 0,
      paidClaims: 0,
      paidAmount: 0,
      byType: {},
    }

    for (const claim of claims) {
      const estimatedAmount = claim.estimatedAmount ? Number(claim.estimatedAmount) : 0
      summary.totalEstimatedAmount += estimatedAmount

      // Count by type
      if (!summary.byType[claim.claimType]) {
        summary.byType[claim.claimType] = { count: 0, amount: 0 }
      }
      summary.byType[claim.claimType]!.count++
      summary.byType[claim.claimType]!.amount += estimatedAmount

      // Count by status
      switch (claim.status) {
        case FIClaimStatus.DRAFT:
          summary.draftClaims++
          break
        case FIClaimStatus.SUBMITTED:
          summary.submittedClaims++
          summary.submittedAmount += estimatedAmount
          break
        case FIClaimStatus.UNDER_REVIEW:
          summary.underReviewClaims++
          summary.underReviewAmount += estimatedAmount
          break
        case FIClaimStatus.APPROVED:
          summary.approvedClaims++
          summary.approvedAmount += claim.approvedAmount ? Number(claim.approvedAmount) : estimatedAmount
          break
        case FIClaimStatus.DENIED:
          summary.deniedClaims++
          break
        case FIClaimStatus.PAID:
          summary.paidClaims++
          summary.paidAmount += claim.paidAmount ? Number(claim.paidAmount) : 0
          break
      }
    }

    return summary
  }

  // =========================================================================
  // Public methods (no auth required)
  // =========================================================================

  async getByToken(tenantSlug: string, claimToken: string) {
    const tenant = await prisma.tenant.findUnique({
      where: { slug: tenantSlug, isActive: true, deletedAt: null },
      select: { id: true, name: true },
    })
    if (!tenant) {
      throw new NotFoundError('Tenant not found')
    }

    const claim = await prisma.fIClaim.findFirst({
      where: {
        tenantId: tenant.id,
        claimToken,
        deletedAt: null,
      },
      include: {
        branch: { select: branchSelect },
        contact: { select: contactSelect },
        documents: {
          where: { deletedAt: null },
          orderBy: { sortOrder: 'asc' },
        },
        _count: { select: { documents: true } },
      },
    })

    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    // Don't allow access to completed claims via public link
    const terminalStatuses: FIClaimStatus[] = [
      FIClaimStatus.APPROVED,
      FIClaimStatus.DENIED,
      FIClaimStatus.PAID,
      FIClaimStatus.CLOSED,
    ]
    if (terminalStatuses.includes(claim.status)) {
      throw new BadRequestError('This claim has already been processed')
    }

    // Get default brand identity for tenant to get logo
    const brandIdentity = await prisma.brandIdentity.findFirst({
      where: { tenantId: tenant.id, isDefault: true },
      select: { logos: true },
    })

    const logos = brandIdentity?.logos as { primary?: string } | null

    return {
      ...toFIClaimV2Response(claim),
      tenant: { name: tenant.name },
      branding: {
        logo: logos?.primary || null,
      },
    }
  }

  async updatePublicClaim(claimToken: string, data: PublicUpdateFIClaimInput) {
    const existing = await prisma.fIClaim.findFirst({
      where: { claimToken, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Claim not found')
    }

    // Only allow updating draft claims via public link
    if (existing.status !== FIClaimStatus.DRAFT) {
      throw new BadRequestError('This claim cannot be modified')
    }

    // Validate branch if provided
    if (data.branchId) {
      const branch = await prisma.branch.findFirst({
        where: {
          id: data.branchId,
          tenantId: existing.tenantId,
          deletedAt: null,
          isActive: true,
        },
      })
      if (!branch) {
        throw new BadRequestError('Invalid branch selected')
      }
    }

    const claim = await prisma.fIClaim.update({
      where: { id: existing.id },
      data: {
        branchId: data.branchId,
        claimType: data.claimType,
        claimDate: data.claimDate ? new Date(data.claimDate) : undefined,
        description: data.description,
        estimatedAmount: data.estimatedAmount,
        customerFirstName: data.customerFirstName,
        customerLastName: data.customerLastName,
        customerEmail: data.customerEmail,
        customerPhone: data.customerPhone,
      },
      include: {
        branch: { select: branchSelect },
        _count: { select: { documents: true } },
      },
    })

    return toFIClaimV2Response(claim)
  }

  async submitPublicClaim(claimToken: string) {
    const existing = await prisma.fIClaim.findFirst({
      where: { claimToken, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Claim not found')
    }

    if (existing.status !== FIClaimStatus.DRAFT) {
      throw new BadRequestError('This claim has already been submitted')
    }

    // Validate required fields
    if (!existing.branchId) {
      throw new BadRequestError('Please select a branch')
    }
    if (!existing.customerFirstName || !existing.customerLastName) {
      throw new BadRequestError('Customer name is required')
    }
    if (!existing.customerEmail) {
      throw new BadRequestError('Customer email is required')
    }

    const claim = await prisma.fIClaim.update({
      where: { id: existing.id },
      data: {
        status: FIClaimStatus.SUBMITTED,
        claimNumber: generateClaimNumber(),
      },
      include: {
        branch: { select: branchSelect },
        _count: { select: { documents: true } },
      },
    })

    return toFIClaimV2Response(claim)
  }

  // =========================================================================
  // Send Claim Form via Email
  // =========================================================================

  /**
   * Send claim form link to customer via email
   */
  async sendClaimForm(
    request: FastifyRequest,
    claimId: string,
    options: SendClaimFormInput
  ): Promise<{
    claim: FIClaimV2Response
    emailSent: boolean
    publicUrl: string
    emailLogId?: string
  }> {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).user!.userId

    // Fetch claim with related data
    const claim = await prisma.fIClaim.findFirst({
      where: { id: claimId, tenantId, deletedAt: null },
      include: {
        branch: { select: branchSelect },
        contact: { select: contactSelect },
        tenant: { select: { name: true, companyName: true, slug: true } },
        _count: { select: { documents: true } },
      },
    })

    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    // Verify branch access
    if (!canAccessBranch(request, claim.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Generate or get public link
    let claimToken = claim.claimToken
    if (!claimToken) {
      const result = await this.generateLinkForClaim(request, claimId)
      claimToken = result.claimToken
    }

    const publicUrl = `${env.FRONTEND_URL}/claim/${claim.tenant.slug}/${claimToken}`

    // Get company name
    const companyName = claim.tenant.companyName || claim.tenant.name

    // Get customer/contact name
    let customerName = ''
    let customerFirstName = ''
    if (claim.contact) {
      customerName = getContactName(claim.contact)
      customerFirstName = claim.contact.firstName || 'Valued'
    } else if (claim.customerFirstName) {
      customerName = `${claim.customerFirstName || ''} ${claim.customerLastName || ''}`.trim()
      customerFirstName = claim.customerFirstName
    } else {
      customerName = 'Valued Customer'
      customerFirstName = 'Valued'
    }

    // Fetch sender (user) info for dynamic field replacement
    const sender = await prisma.user.findFirst({
      where: { id: userId },
      select: { firstName: true, lastName: true, email: true },
    })
    const senderName = sender ? `${sender.firstName} ${sender.lastName}`.trim() : companyName

    // Claim type labels
    const claimTypeLabels: Record<string, string> = {
      ACCIDENT: 'Accident',
      THEFT: 'Theft',
      PROPERTY_DAMAGE: 'Property Damage',
      FIRE: 'Fire',
      WARRANTY: 'Warranty',
      MECHANICAL: 'Mechanical',
      HAIL_DAMAGE: 'Hail Damage',
      OTHER: 'Other',
    }
    const claimTypeLabel = claimTypeLabels[claim.claimType] || claim.claimType

    // Dynamic field replacement function
    const replaceDynamicFields = (text: string): string => {
      return text
        .replace(/\{Customer Name\}/gi, customerName)
        .replace(/\{Customer First Name\}/gi, customerFirstName)
        .replace(/\{Company Name\}/gi, companyName)
        .replace(/\{Claim Type\}/gi, claimTypeLabel)
        .replace(/\{Branch Name\}/gi, claim.branch?.name || '')
        .replace(/\{Sender Name\}/gi, senderName)
        .replace(/\{Link\}/gi, publicUrl)
    }

    // Build email content
    const defaultSubject = `Complete Your ${claimTypeLabel} Claim Form - ${companyName}`
    const subject = options.subject ? replaceDynamicFields(options.subject) : defaultSubject

    const defaultGreeting = `Dear ${customerFirstName},`
    const greeting = options.greeting ? replaceDynamicFields(options.greeting) : defaultGreeting

    const defaultMessage = `We need you to complete your ${claimTypeLabel.toLowerCase()} claim form. Please click the link below to provide the required information and upload any supporting documents.`
    const messageBody = options.message ? replaceDynamicFields(options.message) : defaultMessage

    const defaultSignoff = `Best regards,\n${senderName}\n${companyName}`
    const signoff = options.signoff ? replaceDynamicFields(options.signoff) : defaultSignoff

    // Build email HTML
    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td style="background-color: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          ${escapeHtml(greeting)}
        </p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          ${escapeHtml(messageBody)}
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 0 24px;">
          <tr>
            <td style="border-radius: 6px; background-color: #2563eb;">
              <a href="${escapeHtml(publicUrl)}" target="_blank" style="display: inline-block; padding: 14px 28px; font-size: 16px; font-weight: 500; color: #ffffff; text-decoration: none;">
                Complete Claim Form
              </a>
            </td>
          </tr>
        </table>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 20px; color: #71717a;">
          Or copy and paste this link into your browser:
        </p>
        <p style="margin: 0 0 24px; font-size: 14px; line-height: 20px; color: #2563eb; word-break: break-all;">
          ${escapeHtml(publicUrl)}
        </p>
        <div style="border-top: 1px solid #e4e4e7; padding-top: 24px; margin-top: 24px;">
          <p style="margin: 0; font-size: 14px; line-height: 20px; color: #3f3f46; white-space: pre-line;">
            ${escapeHtml(signoff)}
          </p>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding: 24px; text-align: center;">
        <p style="margin: 0; font-size: 12px; color: #71717a;">
          Sent by ${escapeHtml(companyName)}
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`

    // Build plain text version
    const textBody = `${greeting}

${messageBody}

Complete your claim form here:
${publicUrl}

${signoff}

---
Sent by ${companyName}`

    try {
      // Send email
      const result = await emailService.sendEmail({
        tenantId,
        userId,
        to: options.to,
        cc: options.cc,
        bcc: options.bcc,
        subject,
        htmlBody,
        textBody,
      })

      logger.info(
        {
          claimId,
          publicUrl,
          to: options.to,
          emailLogId: result.emailLogId,
        },
        'Claim form email sent successfully'
      )

      // Refresh claim data
      const updatedClaim = await prisma.fIClaim.findFirst({
        where: { id: claimId, tenantId },
        include: {
          branch: { select: branchSelect },
          contact: { select: contactSelect },
          createdByUser: { select: userSelect },
          resolvedByUser: { select: userSelect },
          paidByUser: { select: userSelect },
          dealFIProduct: {
            select: {
              id: true,
              productName: true,
              productType: true,
              dealId: true,
              deal: { select: { id: true } },
            },
          },
          _count: { select: { documents: true } },
        },
      })

      return {
        claim: toFIClaimV2Response(updatedClaim!),
        emailSent: true,
        publicUrl,
        emailLogId: result.emailLogId,
      }
    } catch (error) {
      logger.error({ claimId, error }, 'Failed to send claim form email')
      throw new BadRequestError('Failed to send email. Please check your email configuration.')
    }
  }
}

/**
 * Escape HTML for email templates
 */
function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  }
  return text.replace(/[&<>"']/g, (m) => map[m] || m)
}
