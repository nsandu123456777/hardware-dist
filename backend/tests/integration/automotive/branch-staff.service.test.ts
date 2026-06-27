/**
 * BranchStaff Service Unit Tests
 *
 * Tests the BranchStaffService methods with mocked Prisma calls.
 * Validates tenant isolation, primary branch enforcement, and assignment logic.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { FastifyRequest } from 'fastify'
import { BranchStaffService } from '../../../src/modules/automotive/branch-staff/branch-staff.service.js'
import { prisma } from '../../../src/config/index.js'
import { NotFoundError, ConflictError, BadRequestError } from '../../../src/utils/errors.js'

// Mock Prisma
vi.mock('../../../src/config/index.js', () => ({
  prisma: {
    branch: {
      findFirst: vi.fn(),
    },
    tenantUser: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    automotivePosition: {
      findUnique: vi.fn(),
    },
    branchStaff: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      createMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
    },
  },
}))

const mockPosition = {
  id: 'position-1',
  code: 'SALES_CONSULTANT_NEW',
  name: 'Sales Consultant (New)',
  level: 0,
  departmentId: 'dept-1',
  department: {
    id: 'dept-1',
    code: 'SALES_NEW',
    name: 'New Vehicle Sales',
  },
}

describe('BranchStaffService', () => {
  let service: BranchStaffService
  let mockRequest: Partial<FastifyRequest>

  const mockBranch = {
    id: 'branch-1',
    tenantId: 'tenant-123',
    name: 'Main Branch',
    code: 'MAIN',
    deletedAt: null,
  }

  const mockUser = {
    id: 'user-1',
    firstName: 'John',
    lastName: 'Doe',
    email: 'john@example.com',
    avatar: null,
  }

  const mockTenantUser = {
    id: 'tenant-user-1',
    tenantId: 'tenant-123',
    userId: 'user-1',
    roleId: 'role-1',
    isCorporate: true,
  }

  beforeEach(() => {
    service = new BranchStaffService()
    mockRequest = {
      tenant: { id: 'tenant-123' } as any,
      userId: 'assigner-123',
    }
    vi.clearAllMocks()
  })

  describe('listByBranch', () => {
    it('returns staff for branch only', async () => {
      const mockStaff = [
        {
          id: 'staff-1',
          branchId: 'branch-1',
          userId: 'user-1',
          isPrimary: true,
          positionId: 'position-1',
          position: mockPosition,
          startDate: new Date('2024-01-01'),
          endDate: null,
          assignedBy: 'assigner-123',
          createdAt: new Date(),
          updatedAt: new Date(),
          user: mockUser,
          assignedByUser: {
            id: 'assigner-123',
            firstName: 'Admin',
            lastName: 'User',
          },
        },
      ]

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.branchStaff.findMany).mockResolvedValue(mockStaff as any)
      vi.mocked(prisma.branchStaff.count).mockResolvedValue(1)

      const result = await service.listByBranch(mockRequest as FastifyRequest, 'branch-1', {
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      })

      expect(result.items).toHaveLength(1)
      expect(result.items[0].userId).toBe('user-1')
      expect(result.items[0].isPrimary).toBe(true)
      expect(result.pagination.total).toBe(1)
    })

    it('throws NotFoundError for non-existent branch', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      await expect(
        service.listByBranch(mockRequest as FastifyRequest, 'invalid-branch', {
          page: 1,
          limit: 20,
          sortBy: 'createdAt',
          sortOrder: 'desc',
        })
      ).rejects.toThrow(NotFoundError)
    })

    it('respects pagination and filters', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.branchStaff.findMany).mockResolvedValue([])
      vi.mocked(prisma.branchStaff.count).mockResolvedValue(0)

      await service.listByBranch(mockRequest as FastifyRequest, 'branch-1', {
        page: 2,
        limit: 10,
        isPrimary: true,
        search: 'john',
        sortBy: 'userName',
        sortOrder: 'asc',
      })

      expect(prisma.branchStaff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            branchId: 'branch-1',
            isPrimary: true,
            user: {
              OR: [
                { firstName: { contains: 'john', mode: 'insensitive' } },
                { lastName: { contains: 'john', mode: 'insensitive' } },
                { email: { contains: 'john', mode: 'insensitive' } },
              ],
            },
          }),
          take: 10,
          skip: 10,
        })
      )
    })
  })

  describe('listByUser', () => {
    it("returns user's branch assignments", async () => {
      const mockAssignments = [
        {
          id: 'staff-1',
          branchId: 'branch-1',
          userId: 'user-1',
          isPrimary: true,
          positionId: 'position-1',
          position: mockPosition,
          branch: {
            id: 'branch-1',
            name: 'Main Branch',
            code: 'MAIN',
            city: 'Johannesburg',
            isActive: true,
          },
        },
        {
          id: 'staff-2',
          branchId: 'branch-2',
          userId: 'user-1',
          isPrimary: false,
          positionId: 'position-1',
          position: mockPosition,
          branch: {
            id: 'branch-2',
            name: 'Secondary Branch',
            code: 'SEC',
            city: 'Cape Town',
            isActive: true,
          },
        },
      ]

      vi.mocked(prisma.tenantUser.findFirst).mockResolvedValue(mockTenantUser as any)
      vi.mocked(prisma.branchStaff.findMany).mockResolvedValue(mockAssignments as any)

      const result = await service.listByUser(mockRequest as FastifyRequest, 'user-1')

      expect(result).toHaveLength(2)
      expect(result[0].isPrimary).toBe(true)
      expect(result[0].branch.name).toBe('Main Branch')
      expect(result[1].isPrimary).toBe(false)
    })

    it('throws NotFoundError for user not in tenant', async () => {
      vi.mocked(prisma.tenantUser.findFirst).mockResolvedValue(null)

      await expect(service.listByUser(mockRequest as FastifyRequest, 'invalid-user')).rejects.toThrow(NotFoundError)
    })
  })

  describe('assign', () => {
    it('creates new assignment', async () => {
      const mockCreated = {
        id: 'staff-1',
        branchId: 'branch-1',
        userId: 'user-1',
        isPrimary: false,
        positionId: 'position-1',
        position: mockPosition,
        startDate: new Date(),
        endDate: null,
        assignedBy: 'assigner-123',
        createdAt: new Date(),
        updatedAt: new Date(),
        user: mockUser,
        branch: { id: 'branch-1', name: 'Main Branch', code: 'MAIN' },
        assignedByUser: { id: 'assigner-123', firstName: 'Admin', lastName: 'User' },
      }

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.automotivePosition.findUnique).mockResolvedValue(mockPosition as any)
      vi.mocked(prisma.tenantUser.findFirst).mockResolvedValue(mockTenantUser as any)
      vi.mocked(prisma.branchStaff.findFirst).mockResolvedValue(null)
      vi.mocked(prisma.branchStaff.create).mockResolvedValue(mockCreated as any)

      const result = await service.assign(mockRequest as FastifyRequest, 'branch-1', {
        userId: 'user-1',
        positionId: 'position-1',
        isPrimary: false,
      })

      expect(result.userId).toBe('user-1')
      expect(result.isPrimary).toBe(false)
      expect(prisma.branchStaff.create).toHaveBeenCalled()
    })

    it('throws NotFoundError for non-existent branch', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      await expect(
        service.assign(mockRequest as FastifyRequest, 'invalid-branch', {
          userId: 'user-1',
          positionId: 'position-1',
          isPrimary: false,
        })
      ).rejects.toThrow(NotFoundError)
    })

    it('throws NotFoundError for non-existent position', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.automotivePosition.findUnique).mockResolvedValue(null)

      await expect(
        service.assign(mockRequest as FastifyRequest, 'branch-1', {
          userId: 'user-1',
          positionId: 'invalid-position',
          isPrimary: false,
        })
      ).rejects.toThrow(NotFoundError)
    })

    it('throws NotFoundError for user not in tenant', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.automotivePosition.findUnique).mockResolvedValue(mockPosition as any)
      vi.mocked(prisma.tenantUser.findFirst).mockResolvedValue(null)

      await expect(
        service.assign(mockRequest as FastifyRequest, 'branch-1', {
          userId: 'invalid-user',
          positionId: 'position-1',
          isPrimary: false,
        })
      ).rejects.toThrow(NotFoundError)
    })

    it('throws ConflictError for duplicate assignment', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.automotivePosition.findUnique).mockResolvedValue(mockPosition as any)
      vi.mocked(prisma.tenantUser.findFirst).mockResolvedValue(mockTenantUser as any)
      vi.mocked(prisma.branchStaff.findFirst).mockResolvedValue({ id: 'existing' } as any)

      await expect(
        service.assign(mockRequest as FastifyRequest, 'branch-1', {
          userId: 'user-1',
          positionId: 'position-1',
          isPrimary: false,
        })
      ).rejects.toThrow(ConflictError)
    })

    it('handles primary flag correctly for corporate users', async () => {
      const mockCreated = {
        id: 'staff-1',
        branchId: 'branch-1',
        userId: 'user-1',
        isPrimary: true,
        positionId: 'position-1',
        position: mockPosition,
        startDate: new Date(),
        endDate: null,
        assignedBy: 'assigner-123',
        createdAt: new Date(),
        updatedAt: new Date(),
        user: mockUser,
        branch: { id: 'branch-1', name: 'Main Branch', code: 'MAIN' },
        assignedByUser: { id: 'assigner-123', firstName: 'Admin', lastName: 'User' },
      }

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.automotivePosition.findUnique).mockResolvedValue(mockPosition as any)
      vi.mocked(prisma.tenantUser.findFirst).mockResolvedValue(mockTenantUser as any)
      vi.mocked(prisma.branchStaff.findFirst).mockResolvedValue(null)
      vi.mocked(prisma.branchStaff.updateMany).mockResolvedValue({ count: 1 } as any)
      vi.mocked(prisma.branchStaff.create).mockResolvedValue(mockCreated as any)

      const result = await service.assign(mockRequest as FastifyRequest, 'branch-1', {
        userId: 'user-1',
        positionId: 'position-1',
        isPrimary: true,
      })

      expect(result.isPrimary).toBe(true)
      expect(prisma.branchStaff.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user-1',
            isPrimary: true,
          }),
          data: { isPrimary: false },
        })
      )
    })
  })

  describe('bulkAssign', () => {
    it('creates multiple assignments', async () => {
      const userIds = ['user-1', 'user-2']
      const mockTenantUsers = [
        { userId: 'user-1', tenantId: 'tenant-123', isCorporate: true },
        { userId: 'user-2', tenantId: 'tenant-123', isCorporate: true },
      ]
      const mockCreated = [
        {
          id: 'staff-1',
          branchId: 'branch-1',
          userId: 'user-1',
          isPrimary: false,
          positionId: 'position-1',
          position: mockPosition,
          startDate: new Date(),
          endDate: null,
          assignedBy: 'assigner-123',
          createdAt: new Date(),
          updatedAt: new Date(),
          user: mockUser,
          branch: { id: 'branch-1', name: 'Main Branch', code: 'MAIN' },
          assignedByUser: { id: 'assigner-123', firstName: 'Admin', lastName: 'User' },
        },
      ]

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.automotivePosition.findUnique).mockResolvedValue(mockPosition as any)
      vi.mocked(prisma.tenantUser.findMany).mockResolvedValue(mockTenantUsers as any)
      vi.mocked(prisma.branchStaff.findMany)
        .mockResolvedValueOnce([]) // existingThisBranch
        .mockResolvedValueOnce(mockCreated as any) // created
      vi.mocked(prisma.branchStaff.createMany).mockResolvedValue({ count: 2 } as any)

      const result = await service.bulkAssign(mockRequest as FastifyRequest, 'branch-1', {
        userIds,
        positionId: 'position-1',
        isPrimary: false,
      })

      expect(result).toHaveLength(1)
      expect(prisma.branchStaff.createMany).toHaveBeenCalled()
    })

    it('skips already assigned users', async () => {
      const userIds = ['user-1', 'user-2']
      const mockTenantUsers = [
        { userId: 'user-1', tenantId: 'tenant-123', isCorporate: true },
        { userId: 'user-2', tenantId: 'tenant-123', isCorporate: true },
      ]
      const mockExisting = [{ userId: 'user-1', branchId: 'branch-1' }]

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.automotivePosition.findUnique).mockResolvedValue(mockPosition as any)
      vi.mocked(prisma.tenantUser.findMany).mockResolvedValue(mockTenantUsers as any)
      vi.mocked(prisma.branchStaff.findMany)
        .mockResolvedValueOnce(mockExisting as any) // existingThisBranch
        .mockResolvedValueOnce([] as any) // created

      const result = await service.bulkAssign(mockRequest as FastifyRequest, 'branch-1', {
        userIds,
        positionId: 'position-1',
        isPrimary: false,
      })

      expect(prisma.branchStaff.createMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([expect.objectContaining({ userId: 'user-2' })]),
        })
      )
    })

    it('throws BadRequestError for invalid users', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.automotivePosition.findUnique).mockResolvedValue(mockPosition as any)
      vi.mocked(prisma.tenantUser.findMany).mockResolvedValue([])

      await expect(
        service.bulkAssign(mockRequest as FastifyRequest, 'branch-1', {
          userIds: ['invalid-user'],
          positionId: 'position-1',
          isPrimary: false,
        })
      ).rejects.toThrow(BadRequestError)
    })
  })

  describe('update', () => {
    it('modifies assignment', async () => {
      const mockExisting = {
        id: 'staff-1',
        branchId: 'branch-1',
        userId: 'user-1',
        isPrimary: false,
        positionId: 'position-1',
      }
      const mockUpdated = {
        ...mockExisting,
        isPrimary: true,
        positionId: 'position-2',
        position: { ...mockPosition, id: 'position-2', name: 'Sales Manager' },
        startDate: new Date(),
        endDate: null,
        assignedBy: 'assigner-123',
        createdAt: new Date(),
        updatedAt: new Date(),
        user: mockUser,
        branch: { id: 'branch-1', name: 'Main Branch', code: 'MAIN' },
        assignedByUser: { id: 'assigner-123', firstName: 'Admin', lastName: 'User' },
      }

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.branchStaff.findFirst).mockResolvedValue(mockExisting as any)
      vi.mocked(prisma.automotivePosition.findUnique).mockResolvedValue(mockPosition as any)
      vi.mocked(prisma.branchStaff.updateMany).mockResolvedValue({ count: 0 } as any)
      vi.mocked(prisma.branchStaff.update).mockResolvedValue(mockUpdated as any)

      const result = await service.update(mockRequest as FastifyRequest, 'branch-1', 'user-1', {
        isPrimary: true,
        positionId: 'position-2',
      })

      expect(result.isPrimary).toBe(true)
      expect(result.position.name).toBe('Sales Manager')
    })

    it('throws NotFoundError for non-existent assignment', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.branchStaff.findFirst).mockResolvedValue(null)

      await expect(
        service.update(mockRequest as FastifyRequest, 'branch-1', 'user-1', {
          isPrimary: true,
        })
      ).rejects.toThrow(NotFoundError)
    })
  })

  describe('setPrimaryBranch', () => {
    it('updates primary flag', async () => {
      const mockAssignment = {
        id: 'staff-1',
        branchId: 'branch-1',
        userId: 'user-1',
        isPrimary: false,
        branch: mockBranch,
      }

      vi.mocked(prisma.branchStaff.findFirst).mockResolvedValue(mockAssignment as any)
      vi.mocked(prisma.branchStaff.updateMany).mockResolvedValue({ count: 1 } as any)
      vi.mocked(prisma.branchStaff.update).mockResolvedValue({ ...mockAssignment, isPrimary: true } as any)

      await service.setPrimaryBranch(mockRequest as FastifyRequest, 'user-1', 'branch-1')

      expect(prisma.branchStaff.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { isPrimary: false },
        })
      )
      expect(prisma.branchStaff.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'staff-1' },
          data: { isPrimary: true },
        })
      )
    })

    it('throws NotFoundError for non-existent assignment', async () => {
      vi.mocked(prisma.branchStaff.findFirst).mockResolvedValue(null)

      await expect(service.setPrimaryBranch(mockRequest as FastifyRequest, 'user-1', 'invalid-branch')).rejects.toThrow(
        NotFoundError
      )
    })
  })

  describe('remove', () => {
    it('deletes assignment', async () => {
      const mockAssignment = {
        id: 'staff-1',
        branchId: 'branch-1',
        userId: 'user-1',
      }

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.branchStaff.findFirst).mockResolvedValue(mockAssignment as any)
      vi.mocked(prisma.branchStaff.delete).mockResolvedValue(mockAssignment as any)

      await service.remove(mockRequest as FastifyRequest, 'branch-1', 'user-1')

      expect(prisma.branchStaff.delete).toHaveBeenCalledWith({
        where: { id: 'staff-1' },
      })
    })

    it('throws NotFoundError for non-existent assignment', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.branchStaff.findFirst).mockResolvedValue(null)

      await expect(service.remove(mockRequest as FastifyRequest, 'branch-1', 'user-1')).rejects.toThrow(NotFoundError)
    })
  })
})
