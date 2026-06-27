import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, BadRequestError, ForbiddenError } from '../../../utils/errors.js'
import { getBranchFilter, canAccessBranch } from '../../../utils/branchAccess.js'
import type {
  AddFIProductToDealInput,
  UpdateDealFIProductInput,
  MarkAsSoldInput,
  MarkAsFundedInput,
  MarkAsActiveInput,
  CancelFIProductInput,
  ChargebackFIProductInput,
  UpdateCommissionStatusInput,
  ListDealFIProductsQuery,
} from './deal-fi-product.schema.js'
import type { DealFIProductResponse, DealFISummary, FIMenuResponse } from './deal-fi-product.types.js'
import {
  FIProductStatus,
  FICommissionStatus,
  type Prisma,
  type FIProductType,
} from '../../../generated/prisma/client.js'

function getUserName(user: { firstName: string; lastName: string } | null | undefined): string {
  if (!user) return 'Unknown'
  return `${user.firstName} ${user.lastName}`.trim()
}

function getContactName(contact: { firstName: string; lastName: string } | null | undefined): string {
  if (!contact) return 'Unknown'
  return `${contact.firstName} ${contact.lastName}`.trim()
}

function toDealFIProductResponse(item: any): DealFIProductResponse {
  return {
    id: item.id,
    tenantId: item.tenantId,
    dealId: item.dealId,
    fiProductId: item.fiProductId,
    branchId: item.branchId,

    // Snapshot
    productName: item.productName,
    productCode: item.productCode,
    productType: item.productType,
    categoryName: item.categoryName,
    providerName: item.providerName,

    // Pricing
    sellPrice: Number(item.sellPrice),
    costPrice: Number(item.costPrice),
    grossProfit: Number(item.grossProfit),
    vatAmount: Number(item.vatAmount),

    // Contract Details
    termMonths: item.termMonths,
    coverageKm: item.coverageKm,
    contractNumber: item.contractNumber,
    policyNumber: item.policyNumber,
    contractStartDate: item.contractStartDate?.toISOString() ?? null,
    contractEndDate: item.contractEndDate?.toISOString() ?? null,

    // Status
    status: item.status,
    quotedAt: item.quotedAt.toISOString(),
    soldAt: item.soldAt?.toISOString() ?? null,
    fundedAt: item.fundedAt?.toISOString() ?? null,
    activatedAt: item.activatedAt?.toISOString() ?? null,

    // Cancellation
    cancelledAt: item.cancelledAt?.toISOString() ?? null,
    cancelReason: item.cancelReason,
    cancelledBy: item.cancelledBy,
    refundAmount: item.refundAmount ? Number(item.refundAmount) : null,
    refundDate: item.refundDate?.toISOString() ?? null,

    // Chargeback
    chargebackAt: item.chargebackAt?.toISOString() ?? null,
    chargebackAmount: item.chargebackAmount ? Number(item.chargebackAmount) : null,
    chargebackReason: item.chargebackReason,

    // Claims
    claimCount: item.claimCount,
    totalClaimAmount: Number(item.totalClaimAmount),
    lastClaimDate: item.lastClaimDate?.toISOString() ?? null,

    // Attribution
    soldByUserId: item.soldByUserId,

    // Commission
    commissionAmount: Number(item.commissionAmount),
    commissionStatus: item.commissionStatus,
    commissionPaidAt: item.commissionPaidAt?.toISOString() ?? null,
    commissionClawedAt: item.commissionClawedAt?.toISOString() ?? null,
    commissionClawedAmount: item.commissionClawedAmount ? Number(item.commissionClawedAmount) : null,

    // Notes
    notes: item.notes,

    // Audit
    createdBy: item.createdBy,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),

    // Relations
    deal: item.deal
      ? {
          id: item.deal.id,
          dealNumber: item.deal.id.substring(0, 8).toUpperCase(), // Use ID prefix as deal number
          contactName: getContactName(item.deal.contact),
        }
      : undefined,
    branch: item.branch
      ? {
          id: item.branch.id,
          name: item.branch.name,
          code: item.branch.code,
        }
      : undefined,
    soldByUser: item.soldByUser
      ? {
          id: item.soldByUser.id,
          name: getUserName(item.soldByUser),
        }
      : undefined,
    cancelledByUser: item.cancelledByUser
      ? {
          id: item.cancelledByUser.id,
          name: getUserName(item.cancelledByUser),
        }
      : undefined,
  }
}

function calculateSummary(items: DealFIProductResponse[]): DealFISummary {
  const productsByType: Record<string, number> = {}
  const productsByStatus: Record<string, number> = {}

  let totalSellPrice = 0
  let totalCostPrice = 0
  let totalGrossProfit = 0
  let totalCommission = 0

  for (const item of items) {
    totalSellPrice += item.sellPrice
    totalCostPrice += item.costPrice
    totalGrossProfit += item.grossProfit
    totalCommission += item.commissionAmount

    productsByType[item.productType] = (productsByType[item.productType] || 0) + 1
    productsByStatus[item.status] = (productsByStatus[item.status] || 0) + 1
  }

  return {
    totalProducts: items.length,
    totalSellPrice,
    totalCostPrice,
    totalGrossProfit,
    totalCommission,
    productsByType: productsByType as Record<FIProductType, number>,
    productsByStatus: productsByStatus as Record<FIProductStatus, number>,
  }
}

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
}

export class DealFIProductService {
  // ============================================================================
  // Core CRUD
  // ============================================================================

  async list(request: FastifyRequest, query: ListDealFIProductsQuery) {
    const tenantId = (request as any).tenant!.id
    const {
      page,
      limit,
      dealId,
      branchId,
      soldByUserId,
      status,
      commissionStatus,
      productType,
      fromDate,
      toDate,
      sortBy,
      sortOrder,
    } = query

    // Apply branch access filter
    const branchFilter = getBranchFilter(request)

    const where: Prisma.DealFIProductWhereInput = {
      tenantId,
      deletedAt: null,
      ...branchFilter,
    }

    if (dealId) where.dealId = dealId
    if (branchId) {
      if (!canAccessBranch(request, branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = branchId
    }
    if (soldByUserId) where.soldByUserId = soldByUserId
    if (status) {
      where.status = Array.isArray(status) ? { in: status } : status
    }
    if (commissionStatus) where.commissionStatus = commissionStatus
    if (productType) where.productType = productType as FIProductType

    if (fromDate || toDate) {
      where.soldAt = {}
      if (fromDate) where.soldAt.gte = new Date(fromDate)
      if (toDate) where.soldAt.lte = new Date(toDate)
    }

    const [items, total] = await Promise.all([
      prisma.dealFIProduct.findMany({
        where,
        include: {
          deal: {
            select: {
              id: true,
              contact: { select: { firstName: true, lastName: true } },
            },
          },
          branch: {
            select: { id: true, name: true, code: true },
          },
          soldByUser: {
            select: userSelect,
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.dealFIProduct.count({ where }),
    ])

    return {
      items: items.map(toDealFIProductResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  async getByDeal(request: FastifyRequest, dealId: string): Promise<FIMenuResponse> {
    const tenantId = (request as any).tenant!.id

    // Verify deal exists and user has access
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId },
    })
    if (!deal) {
      throw new NotFoundError('Deal not found')
    }

    const items = await prisma.dealFIProduct.findMany({
      where: { tenantId, dealId, deletedAt: null },
      include: {
        branch: {
          select: { id: true, name: true, code: true },
        },
        soldByUser: {
          select: userSelect,
        },
        cancelledByUser: {
          select: userSelect,
        },
      },
      orderBy: { createdAt: 'asc' },
    })

    const products = items.map(toDealFIProductResponse)

    return {
      dealId,
      products,
      summary: calculateSummary(products),
    }
  }

  async getById(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id

    const item = await prisma.dealFIProduct.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        deal: {
          select: {
            id: true,
            contact: { select: { firstName: true, lastName: true } },
          },
        },
        branch: {
          select: { id: true, name: true, code: true },
        },
        soldByUser: {
          select: userSelect,
        },
        cancelledByUser: {
          select: userSelect,
        },
      },
    })

    if (!item) {
      throw new NotFoundError('Deal F&I product not found')
    }

    // Verify branch access
    if (!canAccessBranch(request, item.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    return toDealFIProductResponse(item)
  }

  async addToDeal(request: FastifyRequest, dealId: string, data: AddFIProductToDealInput) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).user!.id

    // Verify deal exists
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId },
    })
    if (!deal) {
      throw new NotFoundError('Deal not found')
    }

    // Verify branch access
    if (!canAccessBranch(request, data.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Get the F&I product with category and provider info
    const fiProduct = await prisma.fIProduct.findFirst({
      where: { id: data.fiProductId, tenantId, deletedAt: null },
      include: {
        category: { select: { name: true } },
        provider: { select: { name: true } },
      },
    })
    if (!fiProduct) {
      throw new BadRequestError('Invalid F&I product ID')
    }

    // Calculate VAT (assume 15% SA VAT if product is taxable and VAT inclusive)
    const vatRate = fiProduct.taxable && fiProduct.vatInclusive ? 0.15 : 0
    const vatAmount = data.sellPrice * (vatRate / (1 + vatRate))

    // Calculate commission if not provided
    let commissionAmount = data.commissionAmount
    if (commissionAmount === undefined && fiProduct.commissionable) {
      if (fiProduct.commissionType === 'FLAT') {
        commissionAmount = fiProduct.commissionValue ? Number(fiProduct.commissionValue) : 0
      } else if (fiProduct.commissionType === 'PERCENTAGE' && fiProduct.commissionValue) {
        const grossProfit = data.sellPrice - (data.costPrice ?? 0)
        commissionAmount = grossProfit * (Number(fiProduct.commissionValue) / 100)
      } else {
        commissionAmount = 0
      }
    }

    const item = await prisma.dealFIProduct.create({
      data: {
        tenantId,
        dealId,
        fiProductId: data.fiProductId,
        branchId: data.branchId,

        // Snapshot product info
        productName: fiProduct.name,
        productCode: fiProduct.code,
        productType: fiProduct.type,
        categoryName: fiProduct.category?.name ?? null,
        providerName: fiProduct.provider?.name ?? null,

        // Pricing
        sellPrice: data.sellPrice,
        costPrice: data.costPrice ?? (fiProduct.costPrice ? Number(fiProduct.costPrice) : 0),
        vatAmount,

        // Contract Details
        termMonths: data.termMonths,
        coverageKm: data.coverageKm,
        contractNumber: data.contractNumber,
        policyNumber: data.policyNumber,
        contractStartDate: data.contractStartDate ? new Date(data.contractStartDate) : null,
        contractEndDate: data.contractEndDate ? new Date(data.contractEndDate) : null,

        // Attribution
        soldByUserId: data.soldByUserId ?? userId,
        createdBy: userId,

        // Commission
        commissionAmount: commissionAmount ?? 0,

        // Notes
        notes: data.notes,

        // Status
        status: data.status,
        soldAt: data.status === FIProductStatus.SOLD ? new Date() : null,
      },
      include: {
        branch: {
          select: { id: true, name: true, code: true },
        },
        soldByUser: {
          select: userSelect,
        },
      },
    })

    return toDealFIProductResponse(item)
  }

  async update(request: FastifyRequest, id: string, data: UpdateDealFIProductInput) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.dealFIProduct.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Deal F&I product not found')
    }

    // Verify branch access
    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Can only update if still QUOTED
    if (existing.status !== FIProductStatus.QUOTED) {
      throw new BadRequestError('Can only update products with QUOTED status')
    }

    const item = await prisma.dealFIProduct.update({
      where: { id },
      data: {
        ...data,
        contractStartDate: data.contractStartDate ? new Date(data.contractStartDate) : undefined,
        contractEndDate: data.contractEndDate ? new Date(data.contractEndDate) : undefined,
      },
      include: {
        branch: {
          select: { id: true, name: true, code: true },
        },
        soldByUser: {
          select: userSelect,
        },
      },
    })

    return toDealFIProductResponse(item)
  }

  async remove(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.dealFIProduct.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Deal F&I product not found')
    }

    // Verify branch access
    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Can only remove if still QUOTED
    if (existing.status !== FIProductStatus.QUOTED) {
      throw new BadRequestError('Can only remove products with QUOTED status. Use cancel instead.')
    }

    await prisma.dealFIProduct.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  // ============================================================================
  // Status Transitions
  // ============================================================================

  async markAsSold(request: FastifyRequest, id: string, data: MarkAsSoldInput) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.dealFIProduct.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Deal F&I product not found')
    }

    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    if (existing.status !== FIProductStatus.QUOTED) {
      throw new BadRequestError(`Cannot mark as sold from status: ${existing.status}`)
    }

    const item = await prisma.dealFIProduct.update({
      where: { id },
      data: {
        status: FIProductStatus.SOLD,
        soldAt: data.soldAt ? new Date(data.soldAt) : new Date(),
        contractNumber: data.contractNumber ?? existing.contractNumber,
        policyNumber: data.policyNumber ?? existing.policyNumber,
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        soldByUser: { select: userSelect },
      },
    })

    return toDealFIProductResponse(item)
  }

  async markAsFunded(request: FastifyRequest, id: string, data: MarkAsFundedInput) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.dealFIProduct.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Deal F&I product not found')
    }

    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    if (existing.status !== FIProductStatus.SOLD) {
      throw new BadRequestError(`Cannot mark as funded from status: ${existing.status}`)
    }

    const item = await prisma.dealFIProduct.update({
      where: { id },
      data: {
        status: FIProductStatus.FUNDED,
        fundedAt: data.fundedAt ? new Date(data.fundedAt) : new Date(),
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        soldByUser: { select: userSelect },
      },
    })

    return toDealFIProductResponse(item)
  }

  async markAsActive(request: FastifyRequest, id: string, data: MarkAsActiveInput) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.dealFIProduct.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Deal F&I product not found')
    }

    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    if (existing.status !== FIProductStatus.FUNDED) {
      throw new BadRequestError(`Cannot mark as active from status: ${existing.status}`)
    }

    const item = await prisma.dealFIProduct.update({
      where: { id },
      data: {
        status: FIProductStatus.ACTIVE,
        activatedAt: data.activatedAt ? new Date(data.activatedAt) : new Date(),
        contractStartDate: data.contractStartDate ? new Date(data.contractStartDate) : existing.contractStartDate,
        contractEndDate: data.contractEndDate ? new Date(data.contractEndDate) : existing.contractEndDate,
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        soldByUser: { select: userSelect },
      },
    })

    return toDealFIProductResponse(item)
  }

  async cancel(request: FastifyRequest, id: string, data: CancelFIProductInput) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).user!.id

    const existing = await prisma.dealFIProduct.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Deal F&I product not found')
    }

    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Cannot cancel if already cancelled or expired
    const nonCancelableStatuses: FIProductStatus[] = [FIProductStatus.CANCELLED, FIProductStatus.EXPIRED]
    if (nonCancelableStatuses.includes(existing.status)) {
      throw new BadRequestError(`Cannot cancel product with status: ${existing.status}`)
    }

    const item = await prisma.dealFIProduct.update({
      where: { id },
      data: {
        status: FIProductStatus.CANCELLED,
        cancelledAt: new Date(),
        cancelledBy: userId,
        cancelReason: data.cancelReason,
        refundAmount: data.refundAmount,
        refundDate: data.refundDate ? new Date(data.refundDate) : null,
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        soldByUser: { select: userSelect },
        cancelledByUser: { select: userSelect },
      },
    })

    return toDealFIProductResponse(item)
  }

  async chargeback(request: FastifyRequest, id: string, data: ChargebackFIProductInput) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.dealFIProduct.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Deal F&I product not found')
    }

    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Can only chargeback sold/funded/active products
    const chargebackableStatuses: FIProductStatus[] = [
      FIProductStatus.SOLD,
      FIProductStatus.FUNDED,
      FIProductStatus.ACTIVE,
    ]
    if (!chargebackableStatuses.includes(existing.status)) {
      throw new BadRequestError(`Cannot chargeback product with status: ${existing.status}`)
    }

    const item = await prisma.dealFIProduct.update({
      where: { id },
      data: {
        status: FIProductStatus.CHARGEBACK,
        chargebackAt: new Date(),
        chargebackAmount: data.chargebackAmount,
        chargebackReason: data.chargebackReason,
        // Also claw back commission
        commissionStatus: FICommissionStatus.CLAWED_BACK,
        commissionClawedAt: new Date(),
        commissionClawedAmount: Number(existing.commissionAmount),
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        soldByUser: { select: userSelect },
      },
    })

    return toDealFIProductResponse(item)
  }

  // ============================================================================
  // Commission Management
  // ============================================================================

  async updateCommissionStatus(request: FastifyRequest, id: string, data: UpdateCommissionStatusInput) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.dealFIProduct.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('Deal F&I product not found')
    }

    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    const item = await prisma.dealFIProduct.update({
      where: { id },
      data: {
        commissionStatus: data.commissionStatus,
        commissionPaidAt: data.commissionPaidAt ? new Date(data.commissionPaidAt) : undefined,
        commissionClawedAt: data.commissionStatus === FICommissionStatus.CLAWED_BACK ? new Date() : undefined,
        commissionClawedAmount: data.commissionClawedAmount,
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        soldByUser: { select: userSelect },
      },
    })

    return toDealFIProductResponse(item)
  }
}
