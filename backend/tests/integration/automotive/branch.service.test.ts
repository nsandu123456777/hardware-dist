/**
 * Branch Service Unit Tests
 *
 * Tests the BranchService methods with mocked Prisma calls.
 * Validates tenant isolation, code uniqueness, and soft delete behavior.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { FastifyRequest } from 'fastify'
import { BranchService } from '../../../src/modules/automotive/branch/branch.service.js'
import { prisma } from '../../../src/config/index.js'
import { NotFoundError, ConflictError } from '../../../src/utils/errors.js'

// Mock Prisma
vi.mock('../../../src/config/index.js', () => ({
  prisma: {
    branch: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}))

// Mock team channel service
vi.mock('../../../src/modules/team-channels/index.js', () => ({
  teamChannelService: {
    createBranchChannel: vi.fn().mockResolvedValue(undefined),
  },
}))

describe('BranchService', () => {
  let service: BranchService
  let mockRequest: Partial<FastifyRequest>

  beforeEach(() => {
    service = new BranchService()
    mockRequest = {
      tenant: { id: 'tenant-123' } as any,
      userId: 'user-123',
    }
    vi.clearAllMocks()
  })

  describe('list', () => {
    it('returns branches for tenant only', async () => {
      const mockBranches = [
        {
          id: 'branch-1',
          tenantId: 'tenant-123',
          name: 'Main Branch',
          code: 'MAIN',
          description: null,
          address: null,
          city: 'Johannesburg',
          province: null,
          postalCode: null,
          country: 'ZA',
          latitude: null,
          longitude: null,
          phone: null,
          email: null,
          supportEmail: null,
          billingEmail: null,
          brands: ['Toyota'],
          businessHours: {},
          timezone: 'Africa/Johannesburg',
          isActive: true,
          settings: {},
          staff: [],
          _count: { staff: 0 },
          createdBy: 'user-123',
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        },
      ]

      vi.mocked(prisma.branch.findMany).mockResolvedValue(mockBranches as any)
      vi.mocked(prisma.branch.count).mockResolvedValue(1)

      const result = await service.list(mockRequest as FastifyRequest, {
        page: 1,
        limit: 20,
        sortBy: 'name',
        sortOrder: 'asc',
      })

      expect(result.items).toHaveLength(1)
      expect(result.items[0].name).toBe('Main Branch')
      expect(result.pagination.total).toBe(1)
      expect(prisma.branch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            deletedAt: null,
          }),
        })
      )
    })

    it('filters by isActive', async () => {
      vi.mocked(prisma.branch.findMany).mockResolvedValue([])
      vi.mocked(prisma.branch.count).mockResolvedValue(0)

      await service.list(mockRequest as FastifyRequest, {
        page: 1,
        limit: 20,
        isActive: true,
        sortBy: 'name',
        sortOrder: 'asc',
      })

      expect(prisma.branch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
          }),
        })
      )
    })

    it('filters by city', async () => {
      vi.mocked(prisma.branch.findMany).mockResolvedValue([])
      vi.mocked(prisma.branch.count).mockResolvedValue(0)

      await service.list(mockRequest as FastifyRequest, {
        page: 1,
        limit: 20,
        city: 'Cape Town',
        sortBy: 'name',
        sortOrder: 'asc',
      })

      expect(prisma.branch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            city: { contains: 'Cape Town', mode: 'insensitive' },
          }),
        })
      )
    })

    it('searches by name, code, or city', async () => {
      vi.mocked(prisma.branch.findMany).mockResolvedValue([])
      vi.mocked(prisma.branch.count).mockResolvedValue(0)

      await service.list(mockRequest as FastifyRequest, {
        page: 1,
        limit: 20,
        search: 'north',
        sortBy: 'name',
        sortOrder: 'asc',
      })

      expect(prisma.branch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { name: { contains: 'north', mode: 'insensitive' } },
              { code: { contains: 'north', mode: 'insensitive' } },
              { city: { contains: 'north', mode: 'insensitive' } },
            ],
          }),
        })
      )
    })

    it('respects pagination', async () => {
      vi.mocked(prisma.branch.findMany).mockResolvedValue([])
      vi.mocked(prisma.branch.count).mockResolvedValue(50)

      await service.list(mockRequest as FastifyRequest, {
        page: 3,
        limit: 10,
        sortBy: 'name',
        sortOrder: 'asc',
      })

      expect(prisma.branch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 10,
          skip: 20, // (3 - 1) * 10
        })
      )
    })
  })

  describe('getById', () => {
    it('returns branch by ID', async () => {
      const mockBranch = {
        id: 'branch-1',
        tenantId: 'tenant-123',
        name: 'Main Branch',
        code: 'MAIN',
        description: null,
        address: null,
        city: null,
        province: null,
        postalCode: null,
        country: 'ZA',
        latitude: null,
        longitude: null,
        phone: null,
        email: null,
        supportEmail: null,
        billingEmail: null,
        brands: [],
        businessHours: {},
        timezone: 'Africa/Johannesburg',
        isActive: true,
        settings: {},
        staff: [],
        _count: { staff: 0 },
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)

      const result = await service.getById(mockRequest as FastifyRequest, 'branch-1')

      expect(result.id).toBe('branch-1')
      expect(result.name).toBe('Main Branch')
      expect(prisma.branch.findFirst).toHaveBeenCalledWith({
        where: { id: 'branch-1', tenantId: 'tenant-123', deletedAt: null },
        include: expect.any(Object),
      })
    })

    it('throws NotFoundError for missing branch', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      await expect(service.getById(mockRequest as FastifyRequest, 'nonexistent')).rejects.toThrow(NotFoundError)
    })
  })

  describe('create', () => {
    it('creates branch with code', async () => {
      const createData = {
        name: 'North Branch',
        code: 'NORTH',
        description: 'Northern location',
        city: 'Pretoria',
        country: 'ZA',
        brands: ['Ford'],
        timezone: 'Africa/Johannesburg',
        isActive: true,
      }

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null) // No duplicate
      vi.mocked(prisma.branch.create).mockResolvedValue({
        id: 'branch-new',
        tenantId: 'tenant-123',
        createdBy: 'user-123',
        ...createData,
        description: 'Northern location',
        address: null,
        province: null,
        postalCode: null,
        latitude: null,
        longitude: null,
        phone: null,
        email: null,
        supportEmail: null,
        billingEmail: null,
        businessHours: {},
        settings: {},
        staff: [],
        _count: { staff: 0 },
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      } as any)

      const result = await service.create(mockRequest as FastifyRequest, createData)

      expect(result.name).toBe('North Branch')
      expect(result.code).toBe('NORTH')
      expect(prisma.branch.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId: 'tenant-123',
            createdBy: 'user-123',
            name: 'North Branch',
            code: 'NORTH',
          }),
        })
      )
    })

    it('throws ConflictError for duplicate code', async () => {
      const createData = {
        name: 'New Branch',
        code: 'DUPLICATE',
        country: 'ZA',
        brands: [],
        timezone: 'Africa/Johannesburg',
        isActive: true,
      }

      // Mock existing branch with same code
      vi.mocked(prisma.branch.findFirst).mockResolvedValue({
        id: 'existing-branch',
        code: 'DUPLICATE',
      } as any)

      await expect(service.create(mockRequest as FastifyRequest, createData)).rejects.toThrow(ConflictError)
    })
  })

  describe('update', () => {
    it('updates branch', async () => {
      const existingBranch = {
        id: 'branch-1',
        tenantId: 'tenant-123',
        code: 'OLD',
      }

      const updateData = {
        name: 'Updated Branch',
        city: 'Durban',
      }

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(existingBranch as any)
      vi.mocked(prisma.branch.update).mockResolvedValue({
        ...existingBranch,
        ...updateData,
        name: 'Updated Branch',
        city: 'Durban',
        description: null,
        address: null,
        province: null,
        postalCode: null,
        country: 'ZA',
        latitude: null,
        longitude: null,
        phone: null,
        email: null,
        supportEmail: null,
        billingEmail: null,
        brands: [],
        businessHours: {},
        timezone: 'Africa/Johannesburg',
        isActive: true,
        settings: {},
        staff: [],
        _count: { staff: 0 },
        createdBy: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      } as any)

      const result = await service.update(mockRequest as FastifyRequest, 'branch-1', updateData)

      expect(result.name).toBe('Updated Branch')
      expect(result.city).toBe('Durban')
    })

    it('throws NotFoundError for missing branch', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      await expect(service.update(mockRequest as FastifyRequest, 'nonexistent', { name: 'Test' })).rejects.toThrow(
        NotFoundError
      )
    })

    it('validates code uniqueness when changing', async () => {
      const existingBranch = {
        id: 'branch-1',
        code: 'OLD',
      }

      vi.mocked(prisma.branch.findFirst)
        .mockResolvedValueOnce(existingBranch as any) // First call for existing check
        .mockResolvedValueOnce({ id: 'branch-2', code: 'NEW' } as any) // Second call for duplicate check

      await expect(service.update(mockRequest as FastifyRequest, 'branch-1', { code: 'NEW' })).rejects.toThrow(
        ConflictError
      )
    })
  })

  describe('delete', () => {
    it('soft deletes branch', async () => {
      const mockBranch = {
        id: 'branch-1',
        tenantId: 'tenant-123',
      }

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.branch.update).mockResolvedValue({} as any)

      await service.delete(mockRequest as FastifyRequest, 'branch-1')

      expect(prisma.branch.update).toHaveBeenCalledWith({
        where: { id: 'branch-1' },
        data: { deletedAt: expect.any(Date) },
      })
    })

    it('throws NotFoundError for missing branch', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      await expect(service.delete(mockRequest as FastifyRequest, 'nonexistent')).rejects.toThrow(NotFoundError)
    })
  })
})
