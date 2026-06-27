import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, ConflictError } from '../../../utils/errors.js'
import type {
  CreateFIProductCategoryInput,
  UpdateFIProductCategoryInput,
  ListFIProductCategoryQuery,
} from './fi-product.schema.js'
import type { FIProductCategoryResponse } from './fi-product.types.js'
import type { Prisma } from '../../../generated/prisma/client.js'

function toFIProductCategoryResponse(category: any): FIProductCategoryResponse {
  return {
    id: category.id,
    tenantId: category.tenantId,
    name: category.name,
    code: category.code,
    description: category.description,
    type: category.type,
    sortOrder: category.sortOrder,
    icon: category.icon,
    color: category.color,
    isActive: category.isActive,
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
    _count: category._count,
  }
}

export class FIProductCategoryService {
  async list(request: FastifyRequest, query: ListFIProductCategoryQuery) {
    const tenantId = (request as any).tenant!.id
    const { page, limit, search, type, isActive, sortBy, sortOrder } = query

    const where: Prisma.FIProductCategoryWhereInput = {
      tenantId,
      deletedAt: null,
    }

    if (type) {
      where.type = type
    }

    if (isActive !== undefined) {
      where.isActive = isActive
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }

    const [items, total] = await Promise.all([
      prisma.fIProductCategory.findMany({
        where,
        include: {
          _count: {
            select: { products: true },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.fIProductCategory.count({ where }),
    ])

    return {
      items: items.map(toFIProductCategoryResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  async getById(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id

    const category = await prisma.fIProductCategory.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        _count: {
          select: { products: true },
        },
      },
    })

    if (!category) {
      throw new NotFoundError('F&I Product Category not found')
    }

    return toFIProductCategoryResponse(category)
  }

  async create(request: FastifyRequest, data: CreateFIProductCategoryInput) {
    const tenantId = (request as any).tenant!.id

    // Check for duplicate name
    const existingName = await prisma.fIProductCategory.findFirst({
      where: { tenantId, name: data.name, deletedAt: null },
    })
    if (existingName) {
      throw new ConflictError('A category with this name already exists')
    }

    // Check for duplicate code if provided
    if (data.code) {
      const existingCode = await prisma.fIProductCategory.findFirst({
        where: { tenantId, code: data.code, deletedAt: null },
      })
      if (existingCode) {
        throw new ConflictError('A category with this code already exists')
      }
    }

    const category = await prisma.fIProductCategory.create({
      data: {
        tenantId,
        ...data,
      },
      include: {
        _count: {
          select: { products: true },
        },
      },
    })

    return toFIProductCategoryResponse(category)
  }

  async update(request: FastifyRequest, id: string, data: UpdateFIProductCategoryInput) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.fIProductCategory.findFirst({
      where: { id, tenantId, deletedAt: null },
    })
    if (!existing) {
      throw new NotFoundError('F&I Product Category not found')
    }

    // Check for duplicate name if changing
    if (data.name && data.name !== existing.name) {
      const existingName = await prisma.fIProductCategory.findFirst({
        where: { tenantId, name: data.name, deletedAt: null, id: { not: id } },
      })
      if (existingName) {
        throw new ConflictError('A category with this name already exists')
      }
    }

    // Check for duplicate code if changing
    if (data.code && data.code !== existing.code) {
      const existingCode = await prisma.fIProductCategory.findFirst({
        where: { tenantId, code: data.code, deletedAt: null, id: { not: id } },
      })
      if (existingCode) {
        throw new ConflictError('A category with this code already exists')
      }
    }

    const category = await prisma.fIProductCategory.update({
      where: { id },
      data,
      include: {
        _count: {
          select: { products: true },
        },
      },
    })

    return toFIProductCategoryResponse(category)
  }

  async delete(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.fIProductCategory.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        _count: {
          select: { products: true },
        },
      },
    })

    if (!existing) {
      throw new NotFoundError('F&I Product Category not found')
    }

    if (existing._count.products > 0) {
      throw new ConflictError(
        `Cannot delete category with ${existing._count.products} associated product(s). Deactivate instead.`
      )
    }

    // Soft delete
    await prisma.fIProductCategory.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  async getAll(request: FastifyRequest) {
    const tenantId = (request as any).tenant!.id

    const categories = await prisma.fIProductCategory.findMany({
      where: { tenantId, deletedAt: null, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        code: true,
        type: true,
        icon: true,
        color: true,
      },
    })

    return categories
  }
}
