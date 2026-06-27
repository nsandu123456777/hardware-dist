import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, ConflictError, BadRequestError } from '../../../utils/errors.js'
import type {
  AssignBranchStaffInput,
  BulkAssignBranchStaffInput,
  UpdateBranchStaffInput,
  ListBranchStaffQuery,
  BranchStaffResponse,
  ListBranchStaffResponse,
  UserBranchesResponse,
} from './branch-staff.schema.js'

function toBranchStaffResponse(staff: any): BranchStaffResponse {
  return {
    id: staff.id,
    branchId: staff.branchId,
    userId: staff.userId,
    isPrimary: staff.isPrimary,
    positionId: staff.positionId,
    position: {
      id: staff.position.id,
      code: staff.position.code,
      name: staff.position.name,
      level: staff.position.level,
      department: {
        id: staff.position.department.id,
        code: staff.position.department.code,
        name: staff.position.department.name,
      },
    },
    startDate: staff.startDate.toISOString(),
    endDate: staff.endDate?.toISOString() ?? null,
    assignedBy: staff.assignedBy,
    createdAt: staff.createdAt.toISOString(),
    updatedAt: staff.updatedAt.toISOString(),
    user: {
      id: staff.user.id,
      firstName: staff.user.firstName,
      lastName: staff.user.lastName,
      email: staff.user.email,
      avatar: staff.user.avatar,
    },
    branch: staff.branch
      ? {
          id: staff.branch.id,
          name: staff.branch.name,
          code: staff.branch.code,
        }
      : undefined,
    assignedByUser: staff.assignedByUser
      ? {
          id: staff.assignedByUser.id,
          firstName: staff.assignedByUser.firstName,
          lastName: staff.assignedByUser.lastName,
        }
      : undefined,
  }
}

const staffInclude = {
  user: { select: { id: true, firstName: true, lastName: true, email: true, avatar: true } },
  position: {
    include: {
      department: { select: { id: true, code: true, name: true } },
    },
  },
  branch: { select: { id: true, name: true, code: true } },
  assignedByUser: { select: { id: true, firstName: true, lastName: true } },
}

export class BranchStaffService {
  /**
   * List staff for a specific branch
   */
  async listByBranch(
    request: FastifyRequest,
    branchId: string,
    query: ListBranchStaffQuery
  ): Promise<ListBranchStaffResponse> {
    const tenantId = request.tenant!.id
    const { page, limit, isPrimary, departmentId, search, sortBy, sortOrder } = query

    // Verify branch exists and belongs to tenant
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
    })
    if (!branch) {
      throw new NotFoundError('Branch', branchId)
    }

    const where: any = { branchId }

    if (isPrimary !== undefined) {
      where.isPrimary = isPrimary
    }

    if (departmentId) {
      where.position = { departmentId }
    }

    if (search) {
      where.user = {
        OR: [
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      }
    }

    let orderBy: any
    switch (sortBy) {
      case 'userName':
        orderBy = { user: { firstName: sortOrder } }
        break
      case 'position':
        orderBy = { position: { name: sortOrder } }
        break
      default:
        orderBy = { [sortBy]: sortOrder }
    }

    const [staff, total] = await Promise.all([
      prisma.branchStaff.findMany({
        where,
        include: staffInclude,
        take: limit,
        skip: (page - 1) * limit,
        orderBy,
      }),
      prisma.branchStaff.count({ where }),
    ])

    return {
      items: staff.map(toBranchStaffResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  /**
   * List all branches for a specific user
   */
  async listByUser(request: FastifyRequest, userId: string): Promise<UserBranchesResponse[]> {
    const tenantId = request.tenant!.id

    // Verify user belongs to tenant
    const tenantUser = await prisma.tenantUser.findFirst({
      where: { userId, tenantId },
    })
    if (!tenantUser) {
      throw new NotFoundError('User', userId)
    }

    const assignments = await prisma.branchStaff.findMany({
      where: {
        userId,
        branch: { tenantId, deletedAt: null },
      },
      include: {
        branch: {
          select: { id: true, name: true, code: true, city: true, isActive: true },
        },
        position: {
          include: {
            department: { select: { id: true, code: true, name: true } },
          },
        },
      },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    })

    return assignments.map((a) => ({
      id: a.id,
      branchId: a.branchId,
      isPrimary: a.isPrimary,
      positionId: a.positionId,
      position: {
        id: a.position.id,
        code: a.position.code,
        name: a.position.name,
        level: a.position.level,
        department: {
          id: a.position.department.id,
          code: a.position.department.code,
          name: a.position.department.name,
        },
      },
      branch: a.branch,
    }))
  }

  /**
   * Assign a user to a branch with a position
   */
  async assign(request: FastifyRequest, branchId: string, data: AssignBranchStaffInput): Promise<BranchStaffResponse> {
    const tenantId = request.tenant!.id
    const assignedBy = request.userId!

    // Verify branch exists
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
    })
    if (!branch) {
      throw new NotFoundError('Branch', branchId)
    }

    // Verify position exists
    const position = await prisma.automotivePosition.findUnique({
      where: { id: data.positionId },
    })
    if (!position) {
      throw new NotFoundError('Position', data.positionId)
    }

    // Verify user belongs to tenant
    const tenantUser = await prisma.tenantUser.findFirst({
      where: { userId: data.userId, tenantId },
    })
    if (!tenantUser) {
      throw new NotFoundError('User', data.userId)
    }

    // Check if already assigned to this specific branch
    const existingThisBranch = await prisma.branchStaff.findFirst({
      where: { branchId, userId: data.userId },
    })
    if (existingThisBranch) {
      throw new ConflictError('User is already assigned to this branch')
    }

    // Non-corporate users can only be assigned to ONE branch
    if (!tenantUser.isCorporate) {
      const existingAnyBranch = await prisma.branchStaff.findFirst({
        where: {
          userId: data.userId,
          branch: { tenantId, deletedAt: null },
        },
      })
      if (existingAnyBranch) {
        throw new ConflictError(
          'Non-corporate users can only be assigned to one branch. ' +
            'Remove the existing assignment first, or mark the user as corporate.'
        )
      }
    }

    // If setting as primary, remove primary from others
    if (data.isPrimary && tenantUser.isCorporate) {
      await prisma.branchStaff.updateMany({
        where: {
          userId: data.userId,
          isPrimary: true,
          branch: { tenantId },
        },
        data: { isPrimary: false },
      })
    }

    const staff = await prisma.branchStaff.create({
      data: {
        branchId,
        userId: data.userId,
        positionId: data.positionId,
        isPrimary: data.isPrimary,
        startDate: data.startDate ? new Date(data.startDate) : new Date(),
        endDate: data.endDate ? new Date(data.endDate) : null,
        assignedBy,
      },
      include: staffInclude,
    })

    return toBranchStaffResponse(staff)
  }

  /**
   * Bulk assign users to a branch
   */
  async bulkAssign(
    request: FastifyRequest,
    branchId: string,
    data: BulkAssignBranchStaffInput
  ): Promise<BranchStaffResponse[]> {
    const tenantId = request.tenant!.id
    const assignedBy = request.userId!

    // Verify branch exists
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
    })
    if (!branch) {
      throw new NotFoundError('Branch', branchId)
    }

    // Verify position exists
    const position = await prisma.automotivePosition.findUnique({
      where: { id: data.positionId },
    })
    if (!position) {
      throw new NotFoundError('Position', data.positionId)
    }

    // Verify all users belong to tenant
    const tenantUsers = await prisma.tenantUser.findMany({
      where: { userId: { in: data.userIds }, tenantId },
    })
    const validUserIds = new Set(tenantUsers.map((tu) => tu.userId))

    const invalidUsers = data.userIds.filter((id) => !validUserIds.has(id))
    if (invalidUsers.length > 0) {
      throw new BadRequestError(`Users not found in tenant: ${invalidUsers.join(', ')}`)
    }

    // Filter out already assigned to this branch
    const existingThisBranch = await prisma.branchStaff.findMany({
      where: { branchId, userId: { in: data.userIds } },
    })
    const alreadyAssignedThisBranch = new Set(existingThisBranch.map((a) => a.userId))

    // Build set of non-corporate user IDs for single-branch enforcement
    const nonCorporateUserIds = new Set(tenantUsers.filter((tu) => !tu.isCorporate).map((tu) => tu.userId))

    // For non-corporate users, check if they already have ANY branch assignment
    let alreadyAssignedAnyBranch = new Set<string>()
    if (nonCorporateUserIds.size > 0) {
      const existingAnyBranch = await prisma.branchStaff.findMany({
        where: {
          userId: { in: Array.from(nonCorporateUserIds) },
          branch: { tenantId, deletedAt: null },
        },
      })
      alreadyAssignedAnyBranch = new Set(existingAnyBranch.map((a) => a.userId))
    }

    // Build list of users that can be assigned
    const newUserIds = data.userIds.filter((id) => {
      if (alreadyAssignedThisBranch.has(id)) return false
      if (nonCorporateUserIds.has(id) && alreadyAssignedAnyBranch.has(id)) return false
      return true
    })

    if (newUserIds.length === 0) {
      return []
    }

    // Create assignments
    await prisma.branchStaff.createMany({
      data: newUserIds.map((userId) => ({
        branchId,
        userId,
        positionId: data.positionId,
        isPrimary: data.isPrimary,
        assignedBy,
      })),
    })

    // Fetch created assignments
    const created = await prisma.branchStaff.findMany({
      where: { branchId, userId: { in: newUserIds } },
      include: staffInclude,
    })

    return created.map(toBranchStaffResponse)
  }

  /**
   * Update a staff assignment
   */
  async update(
    request: FastifyRequest,
    branchId: string,
    userId: string,
    data: UpdateBranchStaffInput
  ): Promise<BranchStaffResponse> {
    const tenantId = request.tenant!.id

    // Verify branch belongs to tenant
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
    })
    if (!branch) {
      throw new NotFoundError('Branch', branchId)
    }

    const existing = await prisma.branchStaff.findFirst({
      where: { branchId, userId },
    })
    if (!existing) {
      throw new NotFoundError('BranchStaff', `${branchId}/${userId}`)
    }

    // If changing position, verify new position exists
    if (data.positionId) {
      const position = await prisma.automotivePosition.findUnique({
        where: { id: data.positionId },
      })
      if (!position) {
        throw new NotFoundError('Position', data.positionId)
      }
    }

    // If setting as primary, remove primary from other branches
    if (data.isPrimary && !existing.isPrimary) {
      await prisma.branchStaff.updateMany({
        where: {
          userId,
          isPrimary: true,
          branch: { tenantId },
          id: { not: existing.id },
        },
        data: { isPrimary: false },
      })
    }

    const staff = await prisma.branchStaff.update({
      where: { id: existing.id },
      data: {
        positionId: data.positionId ?? existing.positionId,
        isPrimary: data.isPrimary ?? existing.isPrimary,
        endDate: data.endDate ? new Date(data.endDate) : undefined,
      },
      include: staffInclude,
    })

    return toBranchStaffResponse(staff)
  }

  /**
   * Set user's primary branch
   */
  async setPrimaryBranch(request: FastifyRequest, userId: string, branchId: string): Promise<void> {
    const tenantId = request.tenant!.id

    const assignment = await prisma.branchStaff.findFirst({
      where: {
        userId,
        branchId,
        branch: { tenantId, deletedAt: null },
      },
    })
    if (!assignment) {
      throw new NotFoundError('BranchStaff', `${branchId}/${userId}`)
    }

    // Remove primary from all other branches
    await prisma.branchStaff.updateMany({
      where: {
        userId,
        branch: { tenantId },
      },
      data: { isPrimary: false },
    })

    // Set this as primary
    await prisma.branchStaff.update({
      where: { id: assignment.id },
      data: { isPrimary: true },
    })
  }

  /**
   * Remove a user from a branch
   */
  async remove(request: FastifyRequest, branchId: string, userId: string): Promise<void> {
    const tenantId = request.tenant!.id

    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
    })
    if (!branch) {
      throw new NotFoundError('Branch', branchId)
    }

    const assignment = await prisma.branchStaff.findFirst({
      where: { branchId, userId },
    })
    if (!assignment) {
      throw new NotFoundError('BranchStaff', `${branchId}/${userId}`)
    }

    await prisma.branchStaff.delete({
      where: { id: assignment.id },
    })
  }
}
