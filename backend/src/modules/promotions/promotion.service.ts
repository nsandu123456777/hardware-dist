import type { FastifyRequest } from 'fastify'
import { prisma } from '../../config/index.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { NotFoundError, ConflictError, BadRequestError } from '../../utils/errors.js'
import type {
  CreatePromotionInput,
  UpdatePromotionInput,
  ListPromotionsQuery,
  ValidatePromotionCodeInput,
  ApplyPromotionInput,
  PromotionResponse,
  ListPromotionsResponse,
  ValidatePromotionResult,
  PromotionUsageResponse,
  PromotionType,
} from './promotion.schema.js'

// Transform Prisma model to response
function toPromotionResponse(item: any): PromotionResponse {
  return {
    id: item.id,
    tenantId: item.tenantId,
    code: item.code,
    name: item.name,
    description: item.description,
    type: item.type as PromotionType,
    value: Number(item.value),
    minPurchase: item.minPurchase ? Number(item.minPurchase) : null,
    maxDiscount: item.maxDiscount ? Number(item.maxDiscount) : null,
    startsAt: item.startsAt,
    endsAt: item.endsAt,
    usageLimit: item.usageLimit,
    usageCount: item.usageCount,
    perCustomerLimit: item.perCustomerLimit,
    productIds: item.productIds || [],
    isActive: item.isActive,
    createdBy: item.createdBy,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }
}

function toUsageResponse(usage: any): PromotionUsageResponse {
  return {
    id: usage.id,
    promotionId: usage.promotionId,
    contactId: usage.contactId,
    quoteId: usage.quoteId,
    invoiceId: usage.invoiceId,
    bookingId: usage.bookingId,
    discountAmount: Number(usage.discountAmount),
    usedAt: usage.usedAt,
  }
}

export class PromotionService {
  // ==========================================
  // Promotion CRUD
  // ==========================================

  /**
   * List promotions with filters and pagination
   */
  async list(request: FastifyRequest, query: ListPromotionsQuery): Promise<ListPromotionsResponse> {
    const tenantId = request.tenant!.id
    const { page, limit, search, isActive, type, sortBy, sortOrder } = query

    const where: any = { tenantId }

    if (search) {
      where.OR = [
        { code: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (isActive !== undefined) where.isActive = isActive
    if (type) where.type = type

    const [items, total] = await Promise.all([
      prisma.promotion.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.promotion.count({ where }),
    ])

    return {
      promotions: items.map(toPromotionResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  /**
   * Get a single promotion by ID
   */
  async getById(request: FastifyRequest, id: string): Promise<PromotionResponse> {
    const tenantId = request.tenant!.id

    const item = await prisma.promotion.findFirst({
      where: { id, tenantId },
    })

    if (!item) {
      throw new NotFoundError('Promotion', id)
    }

    return toPromotionResponse(item)
  }

  /**
   * Get a promotion by code
   */
  async getByCode(request: FastifyRequest, code: string): Promise<PromotionResponse | null> {
    const tenantId = request.tenant!.id

    const item = await prisma.promotion.findFirst({
      where: { tenantId, code: code.toUpperCase() },
    })

    return item ? toPromotionResponse(item) : null
  }

  /**
   * Create a new promotion
   */
  async create(request: FastifyRequest, data: CreatePromotionInput): Promise<PromotionResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Normalize code to uppercase
    const normalizedCode = data.code.toUpperCase()

    // Check for duplicate code
    const existing = await prisma.promotion.findFirst({
      where: { tenantId, code: normalizedCode },
    })

    if (existing) {
      throw new ConflictError(`Promotion with code "${normalizedCode}" already exists`)
    }

    // Validate dates
    if (data.endsAt && data.endsAt <= data.startsAt) {
      throw new BadRequestError('End date must be after start date')
    }

    // Validate percentage type (max 100%)
    if (data.type === 'percentage' && data.value > 100) {
      throw new BadRequestError('Percentage discount cannot exceed 100%')
    }

    const item = await prisma.promotion.create({
      data: {
        tenantId,
        code: normalizedCode,
        name: data.name,
        description: data.description,
        type: data.type,
        value: data.value,
        minPurchase: data.minPurchase,
        maxDiscount: data.maxDiscount,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        usageLimit: data.usageLimit,
        perCustomerLimit: data.perCustomerLimit,
        productIds: data.productIds,
        isActive: data.isActive,
        createdBy: userId,
      },
    })

    return toPromotionResponse(item)
  }

  /**
   * Update a promotion
   */
  async update(request: FastifyRequest, id: string, data: UpdatePromotionInput): Promise<PromotionResponse> {
    const tenantId = request.tenant!.id

    const existing = await prisma.promotion.findFirst({
      where: { id, tenantId },
    })

    if (!existing) {
      throw new NotFoundError('Promotion', id)
    }

    // Check for duplicate code if changing
    if (data.code) {
      const normalizedCode = data.code.toUpperCase()
      if (normalizedCode !== existing.code) {
        const duplicate = await prisma.promotion.findFirst({
          where: { tenantId, code: normalizedCode, id: { not: id } },
        })
        if (duplicate) {
          throw new ConflictError(`Promotion with code "${normalizedCode}" already exists`)
        }
      }
    }

    // Validate dates
    const startsAt = data.startsAt ?? existing.startsAt
    const endsAt = data.endsAt !== undefined ? data.endsAt : existing.endsAt
    if (endsAt && endsAt <= startsAt) {
      throw new BadRequestError('End date must be after start date')
    }

    // Validate percentage type
    const type = data.type ?? existing.type
    const value = data.value ?? Number(existing.value)
    if (type === 'percentage' && value > 100) {
      throw new BadRequestError('Percentage discount cannot exceed 100%')
    }

    const item = await prisma.promotion.update({
      where: { id },
      data: {
        code: data.code?.toUpperCase(),
        name: data.name,
        description: data.description,
        type: data.type,
        value: data.value,
        minPurchase: data.minPurchase,
        maxDiscount: data.maxDiscount,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        usageLimit: data.usageLimit,
        perCustomerLimit: data.perCustomerLimit,
        productIds: data.productIds,
        isActive: data.isActive,
      },
    })

    return toPromotionResponse(item)
  }

  /**
   * Delete a promotion
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const existing = await prisma.promotion.findFirst({
      where: { id, tenantId },
    })

    if (!existing) {
      throw new NotFoundError('Promotion', id)
    }

    // Also delete all usage records
    await prisma.$transaction([
      prisma.promotionUsage.deleteMany({ where: { promotionId: id } }),
      prisma.promotion.delete({ where: { id } }),
    ])
  }

  // ==========================================
  // Validation and Application
  // ==========================================

  /**
   * Validate a promotion code
   * Returns validation result with discount amount if valid
   */
  async validateCode(request: FastifyRequest, data: ValidatePromotionCodeInput): Promise<ValidatePromotionResult> {
    const tenantId = request.tenant!.id
    const now = new Date()

    // Find promotion by code
    const promotion = await prisma.promotion.findFirst({
      where: { tenantId, code: data.code.toUpperCase() },
    })

    if (!promotion) {
      return {
        valid: false,
        errorCode: 'NOT_FOUND',
        errorMessage: 'Promotion code not found',
      }
    }

    // Check if active
    if (!promotion.isActive) {
      return {
        valid: false,
        errorCode: 'INACTIVE',
        errorMessage: 'This promotion is no longer active',
      }
    }

    // Check if started
    if (promotion.startsAt > now) {
      return {
        valid: false,
        errorCode: 'NOT_STARTED',
        errorMessage: 'This promotion has not started yet',
      }
    }

    // Check if expired
    if (promotion.endsAt && promotion.endsAt < now) {
      return {
        valid: false,
        errorCode: 'EXPIRED',
        errorMessage: 'This promotion has expired',
      }
    }

    // Check usage limit
    if (promotion.usageLimit && promotion.usageCount >= promotion.usageLimit) {
      return {
        valid: false,
        errorCode: 'USAGE_LIMIT',
        errorMessage: 'This promotion has reached its usage limit',
      }
    }

    // Check per-customer limit
    if (data.contactId && promotion.perCustomerLimit) {
      const customerUsages = await prisma.promotionUsage.count({
        where: { promotionId: promotion.id, contactId: data.contactId },
      })
      if (customerUsages >= promotion.perCustomerLimit) {
        return {
          valid: false,
          errorCode: 'CUSTOMER_LIMIT',
          errorMessage: 'You have already used this promotion the maximum number of times',
        }
      }
    }

    // Check minimum purchase
    const minPurchase = promotion.minPurchase ? Number(promotion.minPurchase) : null
    if (minPurchase && data.subtotal < minPurchase) {
      return {
        valid: false,
        errorCode: 'MIN_PURCHASE',
        errorMessage: `Minimum purchase of ${minPurchase} required for this promotion`,
      }
    }

    // Check product restrictions
    if (promotion.productIds.length > 0 && data.productIds && data.productIds.length > 0) {
      const hasEligibleProduct = data.productIds.some((pid) => promotion.productIds.includes(pid))
      if (!hasEligibleProduct) {
        return {
          valid: false,
          errorCode: 'PRODUCT_RESTRICTED',
          errorMessage: 'This promotion is not valid for the selected products',
        }
      }
    }

    // Calculate discount amount
    let discountAmount: number
    if (promotion.type === 'percentage') {
      discountAmount = data.subtotal * (Number(promotion.value) / 100)
    } else {
      discountAmount = Number(promotion.value)
    }

    // Apply max discount cap
    const maxDiscount = promotion.maxDiscount ? Number(promotion.maxDiscount) : null
    if (maxDiscount && discountAmount > maxDiscount) {
      discountAmount = maxDiscount
    }

    // Don't exceed subtotal
    discountAmount = Math.min(discountAmount, data.subtotal)

    return {
      valid: true,
      promotion: toPromotionResponse(promotion),
      discountAmount,
    }
  }

  /**
   * Apply a promotion (record usage and increment counter)
   */
  async applyPromotion(request: FastifyRequest, data: ApplyPromotionInput): Promise<PromotionUsageResponse> {
    const tenantId = request.tenant!.id

    // Find promotion by code
    const promotion = await prisma.promotion.findFirst({
      where: { tenantId, code: data.code.toUpperCase() },
    })

    if (!promotion) {
      throw new NotFoundError('Promotion', data.code)
    }

    // Record usage and increment counter in a transaction
    const [usage] = await prisma.$transaction([
      prisma.promotionUsage.create({
        data: {
          promotionId: promotion.id,
          tenantId,
          contactId: data.contactId,
          quoteId: data.quoteId,
          invoiceId: data.invoiceId,
          bookingId: data.bookingId,
          discountAmount: data.discountAmount,
        },
      }),
      prisma.promotion.update({
        where: { id: promotion.id },
        data: { usageCount: { increment: 1 } },
      }),
    ])

    return toUsageResponse(usage)
  }

  /**
   * Get usage history for a promotion
   */
  async getUsageHistory(request: FastifyRequest, promotionId: string): Promise<PromotionUsageResponse[]> {
    const tenantId = request.tenant!.id

    // Verify promotion exists and belongs to tenant
    const promotion = await prisma.promotion.findFirst({
      where: { id: promotionId, tenantId },
    })

    if (!promotion) {
      throw new NotFoundError('Promotion', promotionId)
    }

    const usages = await prisma.promotionUsage.findMany({
      where: { promotionId },
      orderBy: { usedAt: 'desc' },
      take: 100,
    })

    return usages.map(toUsageResponse)
  }
}

export const promotionService = new PromotionService()
