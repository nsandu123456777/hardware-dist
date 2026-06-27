import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, ConflictError } from '../../../utils/errors.js'
import { GENERAL_MANAGER_POSITION_CODE } from '../constants.js'
import { teamChannelService } from '../../team-channels/index.js'
import type {
  CreateBranchInput,
  UpdateBranchInput,
  ListBranchQuery,
  BranchResponse,
  ListBranchResponse,
} from './branch.schema.js'

/** User info for manager display */
interface ManagerInfo {
  id: string
  firstName: string
  lastName: string
  email: string
}

/**
 * Extract the General Manager from branch staff assignments.
 * Returns the user assigned to the GM position, or null if none.
 */
function extractGeneralManager(
  staff: Array<{
    position: { code: string }
    user: { id: string; firstName: string; lastName: string; email: string }
  }>
): ManagerInfo | null {
  const gmStaff = staff.find((s) => s.position.code === GENERAL_MANAGER_POSITION_CODE)
  if (!gmStaff) return null

  return {
    id: gmStaff.user.id,
    firstName: gmStaff.user.firstName,
    lastName: gmStaff.user.lastName,
    email: gmStaff.user.email,
  }
}

/**
 * Transform branch entity to response, deriving manager from GM position.
 */
function toBranchResponse(branch: any): BranchResponse {
  // Derive manager from staff with General Manager position
  const manager = branch.staff ? extractGeneralManager(branch.staff) : null

  return {
    id: branch.id,
    tenantId: branch.tenantId,
    name: branch.name,
    code: branch.code,
    description: branch.description,
    address: branch.address,
    city: branch.city,
    province: branch.province,
    postalCode: branch.postalCode,
    country: branch.country,
    latitude: branch.latitude ? Number(branch.latitude) : null,
    longitude: branch.longitude ? Number(branch.longitude) : null,
    phone: branch.phone,
    email: branch.email,
    supportEmail: branch.supportEmail,
    billingEmail: branch.billingEmail,
    brands: branch.brands,
    businessHours: branch.businessHours as Record<string, unknown>,
    timezone: branch.timezone,
    managerId: manager?.id ?? null,
    manager,
    isActive: branch.isActive,
    settings: branch.settings as Record<string, unknown>,
    staffCount: branch._count?.staff,
    createdAt: branch.createdAt.toISOString(),
    updatedAt: branch.updatedAt.toISOString(),
  }
}

/** Include clause for fetching branch with GM staff member */
const branchInclude = {
  staff: {
    where: {
      position: { code: GENERAL_MANAGER_POSITION_CODE },
      endDate: null, // Only active assignments
    },
    take: 1, // Only need one GM
    select: {
      position: { select: { code: true } },
      user: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  },
  _count: { select: { staff: true } },
}

export class BranchService {
  async list(request: FastifyRequest, query: ListBranchQuery): Promise<ListBranchResponse> {
    const tenantId = (request as any).tenant!.id
    const { page, limit, search, isActive, city, sortBy, sortOrder } = query

    const where: any = {
      tenantId,
      deletedAt: null,
    }

    if (isActive !== undefined) {
      where.isActive = isActive
    }

    if (city) {
      where.city = { contains: city, mode: 'insensitive' }
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } },
      ]
    }

    const [branches, total] = await Promise.all([
      prisma.branch.findMany({
        where,
        include: branchInclude,
        take: limit,
        skip: (page - 1) * limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      prisma.branch.count({ where }),
    ])

    return {
      items: branches.map(toBranchResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  async getById(request: FastifyRequest, id: string): Promise<BranchResponse> {
    const tenantId = (request as any).tenant!.id

    const branch = await prisma.branch.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: branchInclude,
    })

    if (!branch) {
      throw new NotFoundError('Branch', id)
    }

    return toBranchResponse(branch)
  }

  async create(request: FastifyRequest, data: CreateBranchInput): Promise<BranchResponse> {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId!

    // Check for duplicate code
    const existing = await prisma.branch.findFirst({
      where: { tenantId, code: data.code, deletedAt: null },
    })

    if (existing) {
      throw new ConflictError(`Branch with code "${data.code}" already exists`)
    }

    // Remove managerId from input - manager is derived from GM position
    const { managerId: _, ...createData } = data

    const branch = await prisma.branch.create({
      data: {
        ...createData,
        tenantId,
        createdBy: userId,
      } as any,
      include: branchInclude,
    })

    // Auto-create branch channel for team communication
    await teamChannelService.createBranchChannel(tenantId, branch.id, userId)

    return toBranchResponse(branch)
  }

  async update(request: FastifyRequest, id: string, data: UpdateBranchInput): Promise<BranchResponse> {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.branch.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Branch', id)
    }

    // Check code uniqueness if changing
    if (data.code && data.code !== existing.code) {
      const duplicate = await prisma.branch.findFirst({
        where: { tenantId, code: data.code, deletedAt: null, id: { not: id } },
      })
      if (duplicate) {
        throw new ConflictError(`Branch with code "${data.code}" already exists`)
      }
    }

    // Remove managerId from input - manager is derived from GM position
    const { managerId: _, ...updateData } = data

    const branch = await prisma.branch.update({
      where: { id },
      data: updateData as any,
      include: branchInclude,
    })

    return toBranchResponse(branch)
  }

  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = (request as any).tenant!.id

    const branch = await prisma.branch.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!branch) {
      throw new NotFoundError('Branch', id)
    }

    // Soft delete
    await prisma.branch.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }
}
