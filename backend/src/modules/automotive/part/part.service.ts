import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, ConflictError, BadRequestError, ForbiddenError } from '../../../utils/errors.js'
import { getBranchFilter, canAccessBranch } from '../../../utils/branchAccess.js'
import type {
  CreatePartInput,
  UpdatePartInput,
  UpdatePartStatusInput,
  AdjustStockInput,
  ListPartQuery,
} from './part.schema.js'
import type { PartResponse, PartListSummary } from './part.types.js'
import type { Prisma } from '../../../generated/prisma/client.js'

function toPartResponse(part: any): PartResponse {
  return {
    id: part.id,
    tenantId: part.tenantId,
    branchId: part.branchId,
    brand: part.brand,
    compatibleModels: part.compatibleModels,
    partName: part.partName,
    partNumber: part.partNumber,
    oemPartNumber: part.oemPartNumber,
    barcode: part.barcode,
    partType: part.partType,
    partClassification: part.partClassification,
    description: part.description,
    yearFrom: part.yearFrom,
    yearTo: part.yearTo,
    engineType: part.engineType,
    variants: part.variants,
    fitmentNotes: part.fitmentNotes,
    costPrice: part.costPrice ? Number(part.costPrice) : null,
    retailPrice: Number(part.retailPrice),
    tradePrice: part.tradePrice ? Number(part.tradePrice) : null,
    wholesalePrice: part.wholesalePrice ? Number(part.wholesalePrice) : null,
    coreCharge: part.coreCharge ? Number(part.coreCharge) : null,
    isCorePart: part.isCorePart,
    quantityOnHand: part.quantityOnHand,
    quantityReserved: part.quantityReserved,
    quantityOnOrder: part.quantityOnOrder,
    quantityAvailable: part.quantityOnHand - part.quantityReserved,
    minStockLevel: part.minStockLevel,
    maxStockLevel: part.maxStockLevel,
    reorderQuantity: part.reorderQuantity,
    autoReorder: part.autoReorder,
    binLocation: part.binLocation,
    weight: part.weight ? Number(part.weight) : null,
    length: part.length ? Number(part.length) : null,
    width: part.width ? Number(part.width) : null,
    height: part.height ? Number(part.height) : null,
    unitOfMeasure: part.unitOfMeasure,
    primarySupplierId: part.primarySupplierId,
    supplierPartNumber: part.supplierPartNumber,
    leadTimeDays: part.leadTimeDays,
    minOrderQuantity: part.minOrderQuantity,
    lastCostUpdate: part.lastCostUpdate?.toISOString() ?? null,
    supersedesPartId: part.supersedesPartId,
    supersededByPartId: part.supersededByPartId,
    images: part.images,
    status: part.status,
    branch: part.branch
      ? {
          id: part.branch.id,
          name: part.branch.name,
          code: part.branch.code,
        }
      : undefined,
    primarySupplier: part.primarySupplier
      ? {
          id: part.primarySupplier.id,
          name: part.primarySupplier.name,
          code: part.primarySupplier.code,
        }
      : undefined,
    supersedesPart: part.supersedesPart
      ? {
          id: part.supersedesPart.id,
          partNumber: part.supersedesPart.partNumber,
          partName: part.supersedesPart.partName,
        }
      : undefined,
    createdAt: part.createdAt.toISOString(),
    updatedAt: part.updatedAt.toISOString(),
  }
}

async function generatePartNumber(tenantId: string): Promise<string> {
  const prefix = 'PRT'
  const lastPart = await prisma.part.findFirst({
    where: { tenantId },
    orderBy: { createdAt: 'desc' },
    select: { partNumber: true },
  })

  let nextNumber = 1
  if (lastPart?.partNumber) {
    const match = lastPart.partNumber.match(/PRT-(\d+)/)
    if (match) {
      nextNumber = parseInt(match[1], 10) + 1
    }
  }

  return `${prefix}-${nextNumber.toString().padStart(6, '0')}`
}

export class PartService {
  async list(request: FastifyRequest, query: ListPartQuery) {
    const tenantId = (request as any).tenant!.id
    const {
      page,
      limit,
      search,
      branchId,
      brand,
      compatibleModel,
      partType,
      partClassification,
      status,
      supplierId,
      minPrice,
      maxPrice,
      stockStatus,
      binLocation,
      sortBy,
      sortOrder,
    } = query

    // Build base filter with branch access control
    const branchFilter = getBranchFilter(request)

    const where: Prisma.PartWhereInput = {
      tenantId,
      deletedAt: null,
      ...branchFilter,
    }

    // Filter by specific branch if provided (and user has access)
    if (branchId) {
      if (!canAccessBranch(request, branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = branchId
    }

    if (brand) where.brand = { equals: brand, mode: 'insensitive' }
    if (compatibleModel) where.compatibleModels = { has: compatibleModel }
    if (partType) where.partType = { equals: partType, mode: 'insensitive' }
    if (partClassification) where.partClassification = partClassification
    if (status) {
      where.status = Array.isArray(status) ? { in: status } : status
    }
    if (supplierId) where.primarySupplierId = supplierId
    if (binLocation) where.binLocation = { contains: binLocation, mode: 'insensitive' }

    if (minPrice || maxPrice) {
      where.retailPrice = {
        ...(minPrice ? { gte: minPrice } : {}),
        ...(maxPrice ? { lte: maxPrice } : {}),
      }
    }

    // Stock status filters
    // Note: low_stock requires post-filtering since Prisma can't compare two columns
    if (stockStatus === 'in_stock') {
      where.quantityOnHand = { gt: 0 }
    } else if (stockStatus === 'out_of_stock') {
      where.quantityOnHand = { lte: 0 }
    } else if (stockStatus === 'on_order') {
      where.quantityOnOrder = { gt: 0 }
    }
    // low_stock is handled via post-filtering below

    if (search) {
      where.OR = [
        { partNumber: { contains: search, mode: 'insensitive' } },
        { partName: { contains: search, mode: 'insensitive' } },
        { oemPartNumber: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }

    // For low_stock, we need special handling since Prisma can't compare columns
    if (stockStatus === 'low_stock') {
      // Get parts with quantity > 0 and filter by minStockLevel comparison
      const allParts = await prisma.part.findMany({
        where: {
          ...where,
          quantityOnHand: { gt: 0 },
          minStockLevel: { gt: 0 },
        },
        include: {
          branch: { select: { id: true, name: true, code: true } },
          primarySupplier: { select: { id: true, name: true, code: true } },
        },
        orderBy: { [sortBy]: sortOrder },
      })

      // Filter where quantityOnHand <= minStockLevel
      const lowStockParts = allParts.filter((p) => p.quantityOnHand <= p.minStockLevel)
      const total = lowStockParts.length
      const paginatedParts = lowStockParts.slice((page - 1) * limit, page * limit)

      return {
        items: paginatedParts.map(toPartResponse),
        pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
      }
    }

    const [parts, total] = await Promise.all([
      prisma.part.findMany({
        where,
        include: {
          branch: { select: { id: true, name: true, code: true } },
          primarySupplier: { select: { id: true, name: true, code: true } },
        },
        take: limit,
        skip: (page - 1) * limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      prisma.part.count({ where }),
    ])

    return {
      items: parts.map(toPartResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  async getById(request: FastifyRequest, id: string): Promise<PartResponse> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const part = await prisma.part.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        primarySupplier: { select: { id: true, name: true, code: true } },
        supersedesPart: { select: { id: true, partNumber: true, partName: true } },
      },
    })

    if (!part) {
      throw new NotFoundError('Part', id)
    }

    return toPartResponse(part)
  }

  async create(request: FastifyRequest, data: CreatePartInput): Promise<PartResponse> {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId!

    // Verify user has access to the target branch
    if (!canAccessBranch(request, data.branchId)) {
      throw new ForbiddenError('You do not have access to create parts in this branch')
    }

    // Verify branch belongs to tenant
    const branch = await prisma.branch.findFirst({
      where: { id: data.branchId, tenantId, deletedAt: null },
    })
    if (!branch) {
      throw new NotFoundError('Branch', data.branchId)
    }

    // Generate part number if not provided
    const partNumber = data.partNumber || (await generatePartNumber(tenantId))

    // Check part number uniqueness
    const existingPart = await prisma.part.findFirst({
      where: { tenantId, partNumber, deletedAt: null },
    })
    if (existingPart) {
      throw new ConflictError(`Part with number "${partNumber}" already exists`)
    }

    // Verify supplier if provided
    if (data.primarySupplierId) {
      const supplier = await prisma.supplier.findFirst({
        where: { id: data.primarySupplierId, tenantId, deletedAt: null },
      })
      if (!supplier) {
        throw new NotFoundError('Supplier', data.primarySupplierId)
      }
    }

    // Verify supersedes part if provided
    if (data.supersedesPartId) {
      const supersedesPart = await prisma.part.findFirst({
        where: { id: data.supersedesPartId, tenantId, deletedAt: null },
      })
      if (!supersedesPart) {
        throw new NotFoundError('Supersedes Part', data.supersedesPartId)
      }
    }

    const part = await prisma.part.create({
      data: {
        ...data,
        tenantId,
        partNumber,
        createdBy: userId,
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        primarySupplier: { select: { id: true, name: true, code: true } },
      },
    })

    return toPartResponse(part)
  }

  async update(request: FastifyRequest, id: string, data: UpdatePartInput): Promise<PartResponse> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const existing = await prisma.part.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!existing) {
      throw new NotFoundError('Part', id)
    }

    // Verify branch if changing
    if (data.branchId && data.branchId !== existing.branchId) {
      if (!canAccessBranch(request, data.branchId)) {
        throw new ForbiddenError('You do not have access to move parts to this branch')
      }
      const branch = await prisma.branch.findFirst({
        where: { id: data.branchId, tenantId, deletedAt: null },
      })
      if (!branch) {
        throw new NotFoundError('Branch', data.branchId)
      }
    }

    // Verify supplier if changing
    if (data.primarySupplierId && data.primarySupplierId !== existing.primarySupplierId) {
      const supplier = await prisma.supplier.findFirst({
        where: { id: data.primarySupplierId, tenantId, deletedAt: null },
      })
      if (!supplier) {
        throw new NotFoundError('Supplier', data.primarySupplierId)
      }
    }

    // Track cost price changes
    const updateData: any = { ...data }
    if (data.costPrice !== undefined && data.costPrice !== (existing.costPrice ? Number(existing.costPrice) : null)) {
      updateData.lastCostUpdate = new Date()
    }

    const part = await prisma.part.update({
      where: { id },
      data: updateData,
      include: {
        branch: { select: { id: true, name: true, code: true } },
        primarySupplier: { select: { id: true, name: true, code: true } },
      },
    })

    return toPartResponse(part)
  }

  async updateStatus(request: FastifyRequest, id: string, data: UpdatePartStatusInput): Promise<PartResponse> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const existing = await prisma.part.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!existing) {
      throw new NotFoundError('Part', id)
    }

    const part = await prisma.part.update({
      where: { id },
      data: { status: data.status },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        primarySupplier: { select: { id: true, name: true, code: true } },
      },
    })

    return toPartResponse(part)
  }

  async adjustStock(request: FastifyRequest, id: string, data: AdjustStockInput): Promise<PartResponse> {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId!
    const branchFilter = getBranchFilter(request)

    const existing = await prisma.part.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!existing) {
      throw new NotFoundError('Part', id)
    }

    const newQuantity = existing.quantityOnHand + data.quantity
    if (newQuantity < 0) {
      throw new BadRequestError(
        `Cannot adjust stock below zero. Current: ${existing.quantityOnHand}, Adjustment: ${data.quantity}`
      )
    }

    // Use transaction to update stock and create transaction record
    const [part] = await prisma.$transaction([
      prisma.part.update({
        where: { id },
        data: { quantityOnHand: newQuantity },
        include: {
          branch: { select: { id: true, name: true, code: true } },
          primarySupplier: { select: { id: true, name: true, code: true } },
        },
      }),
      prisma.partTransaction.create({
        data: {
          tenantId,
          partId: id,
          branchId: existing.branchId,
          transactionType: 'ADJUSTMENT',
          quantity: data.quantity,
          balanceAfter: newQuantity,
          referenceType: data.referenceType,
          referenceId: data.referenceId,
          notes: data.reason,
          createdBy: userId,
        },
      }),
    ])

    return toPartResponse(part)
  }

  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const part = await prisma.part.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!part) {
      throw new NotFoundError('Part', id)
    }

    // Soft delete
    await prisma.part.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  // Get distinct brands for filters
  async getBrands(request: FastifyRequest): Promise<string[]> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const brands = await prisma.part.findMany({
      where: { tenantId, deletedAt: null, ...branchFilter },
      select: { brand: true },
      distinct: ['brand'],
      orderBy: { brand: 'asc' },
    })

    return brands.map((p) => p.brand)
  }

  // Get distinct part types for filters
  async getPartTypes(request: FastifyRequest): Promise<string[]> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const types = await prisma.part.findMany({
      where: { tenantId, deletedAt: null, ...branchFilter },
      select: { partType: true },
      distinct: ['partType'],
      orderBy: { partType: 'asc' },
    })

    return types.map((p) => p.partType)
  }

  // Get models for a brand
  async getModelsForBrand(request: FastifyRequest, brand: string): Promise<string[]> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const parts = await prisma.part.findMany({
      where: { tenantId, brand, deletedAt: null, ...branchFilter },
      select: { compatibleModels: true },
    })

    // Flatten and dedupe models
    const models = new Set<string>()
    parts.forEach((p) => {
      p.compatibleModels.forEach((m) => models.add(m))
    })

    return Array.from(models).sort()
  }

  // Get parts below reorder point
  async getReorderList(request: FastifyRequest, branchId?: string) {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const where: Prisma.PartWhereInput = {
      tenantId,
      deletedAt: null,
      status: 'ACTIVE',
      ...branchFilter,
    }

    if (branchId) {
      if (!canAccessBranch(request, branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = branchId
    }

    // Parts where quantityOnHand <= minStockLevel
    const parts = await prisma.part.findMany({
      where: {
        ...where,
        OR: [
          { quantityOnHand: { lte: 0 } },
          {
            AND: [
              { minStockLevel: { gt: 0 } },
              // Use raw query for comparison
            ],
          },
        ],
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        primarySupplier: { select: { id: true, name: true, code: true } },
      },
      orderBy: { quantityOnHand: 'asc' },
    })

    // Filter for parts below reorder point
    const reorderParts = parts.filter((p) => p.quantityOnHand <= p.minStockLevel)

    return reorderParts.map(toPartResponse)
  }

  // Get inventory summary
  async getSummary(request: FastifyRequest, branchId?: string): Promise<PartListSummary> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const where: Prisma.PartWhereInput = {
      tenantId,
      deletedAt: null,
      status: 'ACTIVE',
      ...branchFilter,
    }

    if (branchId) {
      if (!canAccessBranch(request, branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = branchId
    }

    const [totalParts, parts, outOfStock] = await Promise.all([
      prisma.part.count({ where }),
      prisma.part.findMany({
        where,
        select: {
          quantityOnHand: true,
          minStockLevel: true,
          costPrice: true,
        },
      }),
      prisma.part.count({
        where: { ...where, quantityOnHand: { lte: 0 } },
      }),
    ])

    const totalValue = parts.reduce((sum, p) => {
      const cost = p.costPrice ? Number(p.costPrice) : 0
      return sum + cost * p.quantityOnHand
    }, 0)

    const belowReorderPoint = parts.filter((p) => p.quantityOnHand > 0 && p.quantityOnHand <= p.minStockLevel).length

    return {
      totalParts,
      totalValue,
      belowReorderPoint,
      outOfStock,
    }
  }
}
