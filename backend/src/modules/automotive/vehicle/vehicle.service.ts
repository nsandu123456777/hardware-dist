import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, ConflictError, BadRequestError, ForbiddenError } from '../../../utils/errors.js'
import { generateStockNumber, validateVin } from '../utils/stock-number.js'
import { getBranchFilter, canAccessBranch } from '../../../utils/branchAccess.js'
import { getFileUrl, isStorageConfigured } from '../../../services/storage.service.js'
import type {
  CreateVehicleInput,
  UpdateVehicleInput,
  UpdateVehicleStatusInput,
  ListVehicleQuery,
} from './vehicle.schema.js'
import type { VehicleResponse } from './vehicle.types.js'
import type { Prisma } from '../../../generated/prisma/client.js'

async function toVehicleResponse(vehicle: any): Promise<VehicleResponse> {
  // Convert storage key to signed URL for primary image
  let primaryImage = null
  const mediaItem = vehicle.mediaItems?.[0]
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
      console.error('Failed to generate signed URL for vehicle media:', error)
    }
  }

  return {
    id: vehicle.id,
    tenantId: vehicle.tenantId,
    branchId: vehicle.branchId,
    vin: vehicle.vin,
    stockNumber: vehicle.stockNumber,
    registrationNo: vehicle.registrationNo,
    make: vehicle.make,
    model: vehicle.model,
    variant: vehicle.variant,
    year: vehicle.year,
    bodyType: vehicle.bodyType,
    engineSize: vehicle.engineSize,
    engineCode: vehicle.engineCode,
    fuelType: vehicle.fuelType,
    transmission: vehicle.transmission,
    drivetrain: vehicle.drivetrain,
    seats: vehicle.seats,
    doors: vehicle.doors,
    mileage: vehicle.mileage,
    mileageUnit: vehicle.mileageUnit,
    exteriorColor: vehicle.exteriorColor,
    interiorColor: vehicle.interiorColor,
    costPrice: vehicle.costPrice ? Number(vehicle.costPrice) : null,
    listPrice: vehicle.listPrice ? Number(vehicle.listPrice) : null,
    salePrice: vehicle.salePrice ? Number(vehicle.salePrice) : null,
    currency: vehicle.currency,
    status: vehicle.status,
    condition: vehicle.condition,
    features: vehicle.features,
    accessories: vehicle.accessories ?? { exterior: [], interior: [] },
    description: vehicle.description,
    hasServiceHistory: vehicle.hasServiceHistory ?? false,
    purchaseDate: vehicle.purchaseDate?.toISOString() ?? null,
    soldDate: vehicle.soldDate?.toISOString() ?? null,
    arrivalDate: vehicle.arrivalDate?.toISOString() ?? null,
    source: vehicle.source,
    sourceId: vehicle.sourceId,
    branch: vehicle.branch
      ? {
          id: vehicle.branch.id,
          name: vehicle.branch.name,
          code: vehicle.branch.code,
        }
      : undefined,
    sourceTradeIn: vehicle.sourceTradeIn
      ? {
          id: vehicle.sourceTradeIn.id,
          make: vehicle.sourceTradeIn.make,
          model: vehicle.sourceTradeIn.model,
          year: vehicle.sourceTradeIn.year,
          acceptedValue: vehicle.sourceTradeIn.acceptedValue ? Number(vehicle.sourceTradeIn.acceptedValue) : null,
        }
      : undefined,
    primaryImage,
    createdAt: vehicle.createdAt.toISOString(),
    updatedAt: vehicle.updatedAt.toISOString(),
  }
}

export class VehicleService {
  async list(request: FastifyRequest, query: ListVehicleQuery) {
    const tenantId = (request as any).tenant!.id
    const {
      page,
      limit,
      search,
      branchId,
      status,
      make,
      model,
      year,
      minYear,
      maxYear,
      minPrice,
      maxPrice,
      condition,
      fuelType,
      transmission,
      sortBy,
      sortOrder,
    } = query

    // Build base filter with branch access control
    const branchFilter = getBranchFilter(request)

    const where: Prisma.VehicleWhereInput = {
      tenantId,
      deletedAt: null,
      ...branchFilter,
    }

    // Allow further filtering by branchId only if user has access
    if (branchId) {
      if (!canAccessBranch(request, branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = branchId
    }

    if (status) {
      where.status = Array.isArray(status) ? { in: status } : status
    }

    if (make) where.make = { equals: make, mode: 'insensitive' }
    if (model) where.model = { contains: model, mode: 'insensitive' }
    if (year) where.year = year
    if (minYear || maxYear) {
      where.year = {
        ...(minYear ? { gte: minYear } : {}),
        ...(maxYear ? { lte: maxYear } : {}),
      }
    }

    if (minPrice || maxPrice) {
      where.listPrice = {
        ...(minPrice ? { gte: minPrice } : {}),
        ...(maxPrice ? { lte: maxPrice } : {}),
      }
    }

    if (condition) where.condition = condition
    if (fuelType) where.fuelType = fuelType
    if (transmission) where.transmission = transmission

    if (search) {
      where.OR = [
        { stockNumber: { contains: search, mode: 'insensitive' } },
        { vin: { contains: search, mode: 'insensitive' } },
        { make: { contains: search, mode: 'insensitive' } },
        { model: { contains: search, mode: 'insensitive' } },
        { registrationNo: { contains: search, mode: 'insensitive' } },
      ]
    }

    const [vehicles, total] = await Promise.all([
      prisma.vehicle.findMany({
        where,
        include: {
          branch: { select: { id: true, name: true, code: true } },
          mediaItems: {
            where: { deletedAt: null },
            select: { id: true, url: true, thumbnailUrl: true, isPrimary: true },
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
            take: 1,
          },
        },
        take: limit,
        skip: (page - 1) * limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      prisma.vehicle.count({ where }),
    ])

    return {
      items: await Promise.all(vehicles.map(toVehicleResponse)),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  async getById(request: FastifyRequest, id: string): Promise<VehicleResponse> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const vehicle = await prisma.vehicle.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        mediaItems: {
          where: { deletedAt: null },
          orderBy: { sortOrder: 'asc' },
        },
        sourceTradeIn: {
          select: {
            id: true,
            make: true,
            model: true,
            year: true,
            acceptedValue: true,
          },
        },
      },
    })

    if (!vehicle) {
      throw new NotFoundError('Vehicle', id)
    }

    return toVehicleResponse(vehicle)
  }

  async create(request: FastifyRequest, data: CreateVehicleInput): Promise<VehicleResponse> {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId!

    // Verify user has access to the target branch
    if (!canAccessBranch(request, data.branchId)) {
      throw new ForbiddenError('You do not have access to create vehicles in this branch')
    }

    // Validate VIN if provided
    if (data.vin) {
      const vinResult = validateVin(data.vin)
      if (!vinResult.valid) {
        throw new BadRequestError(vinResult.error!)
      }

      // Check VIN uniqueness
      const existingVin = await prisma.vehicle.findFirst({
        where: { tenantId, vin: data.vin.toUpperCase(), deletedAt: null },
      })
      if (existingVin) {
        throw new ConflictError(`Vehicle with VIN "${data.vin}" already exists`)
      }
    }

    // Verify branch belongs to tenant
    const branch = await prisma.branch.findFirst({
      where: { id: data.branchId, tenantId, deletedAt: null },
    })
    if (!branch) {
      throw new NotFoundError('Branch', data.branchId)
    }

    // Generate stock number if not provided
    const stockNumber = data.stockNumber || (await generateStockNumber(tenantId))

    // Check stock number uniqueness
    const existingStock = await prisma.vehicle.findFirst({
      where: { tenantId, stockNumber, deletedAt: null },
    })
    if (existingStock) {
      throw new ConflictError(`Vehicle with stock number "${stockNumber}" already exists`)
    }

    const vehicle = await prisma.vehicle.create({
      data: {
        ...data,
        tenantId,
        stockNumber,
        vin: data.vin?.toUpperCase() ?? null,
        purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
        arrivalDate: data.arrivalDate ? new Date(data.arrivalDate) : null,
        createdBy: userId,
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    })

    return toVehicleResponse(vehicle)
  }

  async update(request: FastifyRequest, id: string, data: UpdateVehicleInput): Promise<VehicleResponse> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const existing = await prisma.vehicle.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!existing) {
      throw new NotFoundError('Vehicle', id)
    }

    // Validate VIN if changing
    if (data.vin && data.vin !== existing.vin) {
      const vinResult = validateVin(data.vin)
      if (!vinResult.valid) {
        throw new BadRequestError(vinResult.error!)
      }

      const existingVin = await prisma.vehicle.findFirst({
        where: { tenantId, vin: data.vin.toUpperCase(), deletedAt: null, id: { not: id } },
      })
      if (existingVin) {
        throw new ConflictError(`Vehicle with VIN "${data.vin}" already exists`)
      }
    }

    // Verify branch if changing - must have access to both source and target
    if (data.branchId && data.branchId !== existing.branchId) {
      if (!canAccessBranch(request, data.branchId)) {
        throw new ForbiddenError('You do not have access to move vehicles to this branch')
      }
      const branch = await prisma.branch.findFirst({
        where: { id: data.branchId, tenantId, deletedAt: null },
      })
      if (!branch) {
        throw new NotFoundError('Branch', data.branchId)
      }
    }

    const vehicle = await prisma.vehicle.update({
      where: { id },
      data: {
        ...data,
        vin: data.vin?.toUpperCase() ?? undefined,
        purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : undefined,
        arrivalDate: data.arrivalDate ? new Date(data.arrivalDate) : undefined,
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    })

    return toVehicleResponse(vehicle)
  }

  async updateStatus(request: FastifyRequest, id: string, data: UpdateVehicleStatusInput): Promise<VehicleResponse> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const existing = await prisma.vehicle.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!existing) {
      throw new NotFoundError('Vehicle', id)
    }

    // Update soldDate if status is SOLD
    const updateData: any = { status: data.status }
    if (data.status === 'SOLD' && !existing.soldDate) {
      updateData.soldDate = new Date()
    }

    // Add note if provided
    if (data.notes) {
      updateData.notes = existing.notes
        ? `${existing.notes}\n\n[Status: ${data.status}] ${data.notes}`
        : `[Status: ${data.status}] ${data.notes}`
    }

    const vehicle = await prisma.vehicle.update({
      where: { id },
      data: updateData,
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    })

    return toVehicleResponse(vehicle)
  }

  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const vehicle = await prisma.vehicle.findFirst({
      where: { id, tenantId, deletedAt: null, ...branchFilter },
    })

    if (!vehicle) {
      throw new NotFoundError('Vehicle', id)
    }

    // Soft delete
    await prisma.vehicle.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  // Get distinct makes for filters (respects branch access)
  async getMakes(request: FastifyRequest): Promise<string[]> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const makes = await prisma.vehicle.findMany({
      where: { tenantId, deletedAt: null, ...branchFilter },
      select: { make: true },
      distinct: ['make'],
      orderBy: { make: 'asc' },
    })

    return makes.map((v) => v.make)
  }

  // Get distinct models for a make (respects branch access)
  async getModels(request: FastifyRequest, make: string): Promise<string[]> {
    const tenantId = (request as any).tenant!.id
    const branchFilter = getBranchFilter(request)

    const models = await prisma.vehicle.findMany({
      where: { tenantId, make, deletedAt: null, ...branchFilter },
      select: { model: true },
      distinct: ['model'],
      orderBy: { model: 'asc' },
    })

    return models.map((v) => v.model)
  }
}
