import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, ConflictError } from '../../../utils/errors.js'
import type { CreateFIProviderInput, UpdateFIProviderInput, ListFIProviderQuery } from './fi-provider.schema.js'
import type { FIProviderResponse } from './fi-provider.types.js'
import type { Prisma } from '../../../generated/prisma/client.js'

function getUserName(user: { firstName: string; lastName: string } | null | undefined): string {
  if (!user) return 'Unknown'
  return `${user.firstName} ${user.lastName}`.trim()
}

function toFIProviderResponse(provider: any): FIProviderResponse {
  return {
    id: provider.id,
    tenantId: provider.tenantId,
    name: provider.name,
    code: provider.code,
    contactName: provider.contactName,
    contactEmail: provider.contactEmail,
    contactPhone: provider.contactPhone,
    website: provider.website,
    apiEndpoint: provider.apiEndpoint,
    apiConfig: provider.apiConfig as Record<string, unknown>,
    chargebackWindowDays: provider.chargebackWindowDays,
    isActive: provider.isActive,
    createdBy: provider.createdBy,
    createdAt: provider.createdAt.toISOString(),
    updatedAt: provider.updatedAt.toISOString(),
    createdByUser: provider.createdByUser
      ? {
          id: provider.createdByUser.id,
          name: getUserName(provider.createdByUser),
        }
      : undefined,
    _count: provider._count,
  }
}

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
}

export class FIProviderService {
  async list(request: FastifyRequest, query: ListFIProviderQuery) {
    const tenantId = (request as any).tenant!.id
    const { page, limit, search, isActive, sortBy, sortOrder } = query

    const where: Prisma.FIProviderWhereInput = {
      tenantId,
      deletedAt: null,
    }

    if (isActive !== undefined) {
      where.isActive = isActive
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { contactName: { contains: search, mode: 'insensitive' } },
        { contactEmail: { contains: search, mode: 'insensitive' } },
      ]
    }

    const [items, total] = await Promise.all([
      prisma.fIProvider.findMany({
        where,
        include: {
          createdByUser: {
            select: userSelect,
          },
          _count: {
            select: { products: true },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.fIProvider.count({ where }),
    ])

    return {
      items: items.map(toFIProviderResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  async getById(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id

    const provider = await prisma.fIProvider.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        createdByUser: {
          select: userSelect,
        },
        _count: {
          select: { products: true },
        },
      },
    })

    if (!provider) {
      throw new NotFoundError('F&I Provider not found')
    }

    return toFIProviderResponse(provider)
  }

  async create(request: FastifyRequest, data: CreateFIProviderInput) {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).user!.id

    // Check for duplicate name
    const existingName = await prisma.fIProvider.findFirst({
      where: { tenantId, name: data.name, deletedAt: null },
    })
    if (existingName) {
      throw new ConflictError('A provider with this name already exists')
    }

    // Check for duplicate code if provided
    if (data.code) {
      const existingCode = await prisma.fIProvider.findFirst({
        where: { tenantId, code: data.code, deletedAt: null },
      })
      if (existingCode) {
        throw new ConflictError('A provider with this code already exists')
      }
    }

    const provider = await prisma.fIProvider.create({
      data: {
        tenant: { connect: { id: tenantId } },
        createdByUser: { connect: { id: userId } },
        name: data.name,
        code: data.code,
        contactName: data.contactName,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone,
        website: data.website,
        apiEndpoint: data.apiEndpoint,
        apiConfig: data.apiConfig as Prisma.InputJsonValue,
        chargebackWindowDays: data.chargebackWindowDays,
        isActive: data.isActive,
      },
      include: {
        createdByUser: {
          select: userSelect,
        },
        _count: {
          select: { products: true },
        },
      },
    })

    return toFIProviderResponse(provider)
  }

  async update(request: FastifyRequest, id: string, data: UpdateFIProviderInput) {
    const tenantId = (request as any).tenant!.id

    // Verify exists
    const existing = await prisma.fIProvider.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('F&I Provider not found')
    }

    // Check for duplicate name if changing
    if (data.name && data.name !== existing.name) {
      const existingName = await prisma.fIProvider.findFirst({
        where: { tenantId, name: data.name, deletedAt: null, id: { not: id } },
      })
      if (existingName) {
        throw new ConflictError('A provider with this name already exists')
      }
    }

    // Check for duplicate code if changing
    if (data.code && data.code !== existing.code) {
      const existingCode = await prisma.fIProvider.findFirst({
        where: { tenantId, code: data.code, deletedAt: null, id: { not: id } },
      })
      if (existingCode) {
        throw new ConflictError('A provider with this code already exists')
      }
    }

    const provider = await prisma.fIProvider.update({
      where: { id },
      data: {
        name: data.name,
        code: data.code,
        contactName: data.contactName,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone,
        website: data.website,
        apiEndpoint: data.apiEndpoint,
        apiConfig: data.apiConfig as Prisma.InputJsonValue,
        chargebackWindowDays: data.chargebackWindowDays,
        isActive: data.isActive,
      },
      include: {
        createdByUser: {
          select: userSelect,
        },
        _count: {
          select: { products: true },
        },
      },
    })

    return toFIProviderResponse(provider)
  }

  async delete(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.fIProvider.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        _count: {
          select: { products: true },
        },
      },
    })

    if (!existing) {
      throw new NotFoundError('F&I Provider not found')
    }

    // Check if provider has products
    if (existing._count.products > 0) {
      throw new ConflictError(
        `Cannot delete provider with ${existing._count.products} associated product(s). Deactivate instead.`
      )
    }

    // Soft delete
    await prisma.fIProvider.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  async getAll(request: FastifyRequest) {
    const tenantId = (request as any).tenant!.id

    const providers = await prisma.fIProvider.findMany({
      where: { tenantId, deletedAt: null, isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
        chargebackWindowDays: true,
      },
    })

    return providers
  }
}
