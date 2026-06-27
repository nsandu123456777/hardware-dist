import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, ConflictError, BadRequestError, ForbiddenError } from '../../../utils/errors.js'
import { getBranchFilter, canAccessBranch } from '../../../utils/branchAccess.js'
import type {
  CreateFIProductInput,
  UpdateFIProductInput,
  ListFIProductQuery,
  CreateBranchOverrideInput,
  UpdateBranchOverrideInput,
} from './fi-product.schema.js'
import type { FIProductResponse, FIProductWithBranchPricing } from './fi-product.types.js'
import type { Prisma } from '../../../generated/prisma/client.js'

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
}

function getUserName(user: { firstName: string; lastName: string } | null | undefined): string {
  if (!user) return 'Unknown'
  return `${user.firstName} ${user.lastName}`.trim()
}

function toFIProductResponse(product: any): FIProductResponse {
  return {
    id: product.id,
    tenantId: product.tenantId,
    categoryId: product.categoryId,
    providerId: product.providerId,
    name: product.name,
    code: product.code,
    description: product.description,
    type: product.type,

    // Pricing
    pricingType: product.pricingType,
    retailPrice: product.retailPrice ? Number(product.retailPrice) : null,
    minPrice: product.minPrice ? Number(product.minPrice) : null,
    maxPrice: product.maxPrice ? Number(product.maxPrice) : null,
    costPrice: product.costPrice ? Number(product.costPrice) : null,
    rateTable: product.rateTable as unknown[],

    // Tax
    taxable: product.taxable,
    vatInclusive: product.vatInclusive,

    // Contract Terms
    termMonthsOptions: product.termMonthsOptions,
    coverageKmOptions: product.coverageKmOptions,
    maxVehicleAge: product.maxVehicleAge,
    maxVehicleMileage: product.maxVehicleMileage,

    // Eligibility
    newVehiclesOnly: product.newVehiclesOnly,
    usedVehiclesOnly: product.usedVehiclesOnly,
    eligibleMakes: product.eligibleMakes,
    excludedMakes: product.excludedMakes,
    eligibilityRules: product.eligibilityRules as Record<string, unknown>,

    // Commission
    commissionable: product.commissionable,
    commissionType: product.commissionType,
    commissionValue: product.commissionValue ? Number(product.commissionValue) : null,
    commissionRules: product.commissionRules as Record<string, unknown>,

    // Accounting
    glRevenueAccount: product.glRevenueAccount,
    glCostAccount: product.glCostAccount,

    // Display
    sortOrder: product.sortOrder,
    isActive: product.isActive,
    isFeatured: product.isFeatured,

    // Audit
    createdBy: product.createdBy,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),

    // Relations
    category: product.category
      ? {
          id: product.category.id,
          name: product.category.name,
          type: product.category.type,
        }
      : undefined,
    provider: product.provider
      ? {
          id: product.provider.id,
          name: product.provider.name,
          code: product.provider.code,
          chargebackWindowDays: product.provider.chargebackWindowDays,
        }
      : undefined,
    createdByUser: product.createdByUser
      ? {
          id: product.createdByUser.id,
          name: getUserName(product.createdByUser),
        }
      : undefined,
  }
}

function applyBranchOverride(product: FIProductResponse, override: any | null): FIProductWithBranchPricing {
  const branchOverride = override
    ? {
        isActive: override.isActive,
        retailPrice: override.retailPrice ? Number(override.retailPrice) : null,
        minPrice: override.minPrice ? Number(override.minPrice) : null,
        maxPrice: override.maxPrice ? Number(override.maxPrice) : null,
        costPrice: override.costPrice ? Number(override.costPrice) : null,
        commissionValue: override.commissionValue ? Number(override.commissionValue) : null,
      }
    : undefined

  return {
    ...product,
    branchOverride,
    effectiveRetailPrice: branchOverride?.retailPrice ?? product.retailPrice,
    effectiveMinPrice: branchOverride?.minPrice ?? product.minPrice,
    effectiveMaxPrice: branchOverride?.maxPrice ?? product.maxPrice,
    effectiveCostPrice: branchOverride?.costPrice ?? product.costPrice,
    effectiveCommissionValue: branchOverride?.commissionValue ?? product.commissionValue,
    effectiveIsActive: branchOverride?.isActive ?? product.isActive,
  }
}

export class FIProductService {
  async list(request: FastifyRequest, query: ListFIProductQuery) {
    const tenantId = (request as any).tenant!.id
    const {
      page,
      limit,
      search,
      categoryId,
      providerId,
      type,
      pricingType,
      isActive,
      isFeatured,
      commissionable,
      branchId,
      sortBy,
      sortOrder,
    } = query

    const where: Prisma.FIProductWhereInput = {
      tenantId,
      deletedAt: null,
    }

    if (categoryId) where.categoryId = categoryId
    if (providerId) where.providerId = providerId
    if (type) where.type = type
    if (pricingType) where.pricingType = pricingType
    if (isActive !== undefined) where.isActive = isActive
    if (isFeatured !== undefined) where.isFeatured = isFeatured
    if (commissionable !== undefined) where.commissionable = commissionable

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }

    const [items, total] = await Promise.all([
      prisma.fIProduct.findMany({
        where,
        include: {
          category: {
            select: { id: true, name: true, type: true },
          },
          provider: {
            select: { id: true, name: true, code: true, chargebackWindowDays: true },
          },
          createdByUser: {
            select: userSelect,
          },
          branchOverrides: branchId
            ? {
                where: { branchId },
                take: 1,
              }
            : false,
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.fIProduct.count({ where }),
    ])

    // If branchId provided, apply overrides
    const responseItems = items.map((item) => {
      const base = toFIProductResponse(item)
      if (branchId && (item as any).branchOverrides?.length > 0) {
        return applyBranchOverride(base, (item as any).branchOverrides[0])
      }
      return base
    })

    return {
      items: responseItems,
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  async getById(request: FastifyRequest, id: string, branchId?: string) {
    const tenantId = (request as any).tenant!.id

    const product = await prisma.fIProduct.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
        provider: {
          select: { id: true, name: true, code: true, chargebackWindowDays: true },
        },
        createdByUser: {
          select: userSelect,
        },
        branchOverrides: branchId
          ? {
              where: { branchId },
              take: 1,
            }
          : undefined,
      },
    })

    if (!product) {
      throw new NotFoundError('F&I Product not found')
    }

    const base = toFIProductResponse(product)
    if (branchId && (product as any).branchOverrides?.length > 0) {
      return applyBranchOverride(base, (product as any).branchOverrides[0])
    }
    return base
  }

  async create(request: FastifyRequest, data: CreateFIProductInput) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).user!.id

    // Verify category exists
    const category = await prisma.fIProductCategory.findFirst({
      where: { id: data.categoryId, tenantId, deletedAt: null },
    })
    if (!category) {
      throw new BadRequestError('Invalid category ID')
    }

    // Verify provider exists if provided
    if (data.providerId) {
      const provider = await prisma.fIProvider.findFirst({
        where: { id: data.providerId, tenantId, deletedAt: null },
      })
      if (!provider) {
        throw new BadRequestError('Invalid provider ID')
      }
    }

    // Check for duplicate code if provided
    if (data.code) {
      const existingCode = await prisma.fIProduct.findFirst({
        where: { tenantId, code: data.code, deletedAt: null },
      })
      if (existingCode) {
        throw new ConflictError('A product with this code already exists')
      }
    }

    const product = await prisma.fIProduct.create({
      data: {
        tenant: { connect: { id: tenantId } },
        createdByUser: { connect: { id: userId } },
        category: { connect: { id: data.categoryId } },
        provider: data.providerId ? { connect: { id: data.providerId } } : undefined,
        name: data.name,
        code: data.code,
        description: data.description,
        type: data.type,
        pricingType: data.pricingType,
        retailPrice: data.retailPrice,
        minPrice: data.minPrice,
        maxPrice: data.maxPrice,
        costPrice: data.costPrice,
        rateTable: data.rateTable as Prisma.InputJsonValue,
        taxable: data.taxable,
        vatInclusive: data.vatInclusive,
        termMonthsOptions: data.termMonthsOptions,
        coverageKmOptions: data.coverageKmOptions,
        maxVehicleAge: data.maxVehicleAge,
        maxVehicleMileage: data.maxVehicleMileage,
        newVehiclesOnly: data.newVehiclesOnly,
        usedVehiclesOnly: data.usedVehiclesOnly,
        eligibleMakes: data.eligibleMakes,
        excludedMakes: data.excludedMakes,
        eligibilityRules: data.eligibilityRules as Prisma.InputJsonValue,
        commissionable: data.commissionable,
        commissionType: data.commissionType,
        commissionValue: data.commissionValue,
        commissionRules: data.commissionRules as Prisma.InputJsonValue,
        glRevenueAccount: data.glRevenueAccount,
        glCostAccount: data.glCostAccount,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
        isFeatured: data.isFeatured,
      },
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
        provider: {
          select: { id: true, name: true, code: true, chargebackWindowDays: true },
        },
        createdByUser: {
          select: userSelect,
        },
      },
    })

    return toFIProductResponse(product)
  }

  async update(request: FastifyRequest, id: string, data: UpdateFIProductInput) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.fIProduct.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('F&I Product not found')
    }

    // Verify category if changing
    if (data.categoryId && data.categoryId !== existing.categoryId) {
      const category = await prisma.fIProductCategory.findFirst({
        where: { id: data.categoryId, tenantId, deletedAt: null },
      })
      if (!category) {
        throw new BadRequestError('Invalid category ID')
      }
    }

    // Verify provider if changing
    if (data.providerId && data.providerId !== existing.providerId) {
      const provider = await prisma.fIProvider.findFirst({
        where: { id: data.providerId, tenantId, deletedAt: null },
      })
      if (!provider) {
        throw new BadRequestError('Invalid provider ID')
      }
    }

    // Check for duplicate code if changing
    if (data.code && data.code !== existing.code) {
      const existingCode = await prisma.fIProduct.findFirst({
        where: { tenantId, code: data.code, deletedAt: null, id: { not: id } },
      })
      if (existingCode) {
        throw new ConflictError('A product with this code already exists')
      }
    }

    const product = await prisma.fIProduct.update({
      where: { id },
      data: {
        categoryId: data.categoryId,
        providerId: data.providerId,
        name: data.name,
        code: data.code,
        description: data.description,
        type: data.type,
        pricingType: data.pricingType,
        retailPrice: data.retailPrice,
        minPrice: data.minPrice,
        maxPrice: data.maxPrice,
        costPrice: data.costPrice,
        rateTable: data.rateTable !== undefined ? (data.rateTable as Prisma.InputJsonValue) : undefined,
        taxable: data.taxable,
        vatInclusive: data.vatInclusive,
        termMonthsOptions: data.termMonthsOptions,
        coverageKmOptions: data.coverageKmOptions,
        maxVehicleAge: data.maxVehicleAge,
        maxVehicleMileage: data.maxVehicleMileage,
        newVehiclesOnly: data.newVehiclesOnly,
        usedVehiclesOnly: data.usedVehiclesOnly,
        eligibleMakes: data.eligibleMakes,
        excludedMakes: data.excludedMakes,
        eligibilityRules:
          data.eligibilityRules !== undefined ? (data.eligibilityRules as Prisma.InputJsonValue) : undefined,
        commissionable: data.commissionable,
        commissionType: data.commissionType,
        commissionValue: data.commissionValue,
        commissionRules:
          data.commissionRules !== undefined ? (data.commissionRules as Prisma.InputJsonValue) : undefined,
        glRevenueAccount: data.glRevenueAccount,
        glCostAccount: data.glCostAccount,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
        isFeatured: data.isFeatured,
      },
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
        provider: {
          select: { id: true, name: true, code: true, chargebackWindowDays: true },
        },
        createdByUser: {
          select: userSelect,
        },
      },
    })

    return toFIProductResponse(product)
  }

  async delete(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.fIProduct.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        _count: {
          select: { dealItems: true },
        },
      },
    })

    if (!existing) {
      throw new NotFoundError('F&I Product not found')
    }

    if (existing._count.dealItems > 0) {
      throw new ConflictError(
        `Cannot delete product with ${existing._count.dealItems} sales record(s). Deactivate instead.`
      )
    }

    // Soft delete
    await prisma.fIProduct.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  // ============================================================================
  // Branch Overrides
  // ============================================================================

  async getBranchOverrides(request: FastifyRequest, productId: string) {
    const tenantId = (request as any).tenant!.id

    // Verify product exists
    const product = await prisma.fIProduct.findFirst({
      where: { id: productId, tenantId, deletedAt: null },
    })
    if (!product) {
      throw new NotFoundError('F&I Product not found')
    }

    const overrides = await prisma.fIProductBranchOverride.findMany({
      where: { tenantId, fiProductId: productId },
      include: {
        branch: {
          select: { id: true, name: true, code: true },
        },
      },
      orderBy: { branch: { name: 'asc' } },
    })

    return overrides.map((o) => ({
      id: o.id,
      branchId: o.branchId,
      branch: o.branch,
      isActive: o.isActive,
      retailPrice: o.retailPrice ? Number(o.retailPrice) : null,
      minPrice: o.minPrice ? Number(o.minPrice) : null,
      maxPrice: o.maxPrice ? Number(o.maxPrice) : null,
      costPrice: o.costPrice ? Number(o.costPrice) : null,
      commissionValue: o.commissionValue ? Number(o.commissionValue) : null,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    }))
  }

  async createBranchOverride(request: FastifyRequest, productId: string, data: CreateBranchOverrideInput) {
    const tenantId = (request as any).tenant!.id

    // Verify product exists
    const product = await prisma.fIProduct.findFirst({
      where: { id: productId, tenantId, deletedAt: null },
    })
    if (!product) {
      throw new NotFoundError('F&I Product not found')
    }

    // Verify branch access
    if (!canAccessBranch(request, data.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Check if override already exists
    const existing = await prisma.fIProductBranchOverride.findFirst({
      where: { tenantId, fiProductId: productId, branchId: data.branchId },
    })
    if (existing) {
      throw new ConflictError('An override for this branch already exists')
    }

    const override = await prisma.fIProductBranchOverride.create({
      data: {
        tenantId,
        fiProductId: productId,
        ...data,
      },
      include: {
        branch: {
          select: { id: true, name: true, code: true },
        },
      },
    })

    return {
      id: override.id,
      branchId: override.branchId,
      branch: override.branch,
      isActive: override.isActive,
      retailPrice: override.retailPrice ? Number(override.retailPrice) : null,
      minPrice: override.minPrice ? Number(override.minPrice) : null,
      maxPrice: override.maxPrice ? Number(override.maxPrice) : null,
      costPrice: override.costPrice ? Number(override.costPrice) : null,
      commissionValue: override.commissionValue ? Number(override.commissionValue) : null,
      createdAt: override.createdAt.toISOString(),
      updatedAt: override.updatedAt.toISOString(),
    }
  }

  async updateBranchOverride(
    request: FastifyRequest,
    productId: string,
    overrideId: string,
    data: UpdateBranchOverrideInput
  ) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.fIProductBranchOverride.findFirst({
      where: { id: overrideId, tenantId, fiProductId: productId },
    })
    if (!existing) {
      throw new NotFoundError('Branch override not found')
    }

    // Verify branch access
    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    const override = await prisma.fIProductBranchOverride.update({
      where: { id: overrideId },
      data,
      include: {
        branch: {
          select: { id: true, name: true, code: true },
        },
      },
    })

    return {
      id: override.id,
      branchId: override.branchId,
      branch: override.branch,
      isActive: override.isActive,
      retailPrice: override.retailPrice ? Number(override.retailPrice) : null,
      minPrice: override.minPrice ? Number(override.minPrice) : null,
      maxPrice: override.maxPrice ? Number(override.maxPrice) : null,
      costPrice: override.costPrice ? Number(override.costPrice) : null,
      commissionValue: override.commissionValue ? Number(override.commissionValue) : null,
      createdAt: override.createdAt.toISOString(),
      updatedAt: override.updatedAt.toISOString(),
    }
  }

  async deleteBranchOverride(request: FastifyRequest, productId: string, overrideId: string) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.fIProductBranchOverride.findFirst({
      where: { id: overrideId, tenantId, fiProductId: productId },
    })
    if (!existing) {
      throw new NotFoundError('Branch override not found')
    }

    // Verify branch access
    if (!canAccessBranch(request, existing.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    await prisma.fIProductBranchOverride.delete({
      where: { id: overrideId },
    })
  }

  // ============================================================================
  // Lookup Methods
  // ============================================================================

  async getForSale(request: FastifyRequest, branchId: string) {
    const tenantId = (request as any).tenant!.id

    // Verify branch access
    if (!canAccessBranch(request, branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    const products = await prisma.fIProduct.findMany({
      where: { tenantId, deletedAt: null, isActive: true },
      include: {
        category: {
          select: { id: true, name: true, type: true, icon: true, color: true },
        },
        provider: {
          select: { id: true, name: true, code: true, chargebackWindowDays: true },
        },
        branchOverrides: {
          where: { branchId },
          take: 1,
        },
      },
      orderBy: [{ category: { sortOrder: 'asc' } }, { sortOrder: 'asc' }, { name: 'asc' }],
    })

    // Apply branch overrides and filter out inactive products
    return products
      .map((item) => {
        const base = toFIProductResponse(item)
        if ((item as any).branchOverrides?.length > 0) {
          return applyBranchOverride(base, (item as any).branchOverrides[0])
        }
        return {
          ...base,
          effectiveRetailPrice: base.retailPrice,
          effectiveMinPrice: base.minPrice,
          effectiveMaxPrice: base.maxPrice,
          effectiveCostPrice: base.costPrice,
          effectiveCommissionValue: base.commissionValue,
          effectiveIsActive: base.isActive,
        } as FIProductWithBranchPricing
      })
      .filter((p) => p.effectiveIsActive)
  }
}
