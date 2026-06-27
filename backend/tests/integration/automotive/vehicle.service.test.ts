/**
 * Vehicle Service Unit Tests
 *
 * Tests the VehicleService methods with mocked Prisma calls.
 * Validates tenant isolation, VIN validation, stock number generation,
 * and filtering behavior.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { FastifyRequest } from 'fastify'
import { VehicleService } from '../../../src/modules/automotive/vehicle/vehicle.service.js'
import { prisma } from '../../../src/config/index.js'
import { NotFoundError, ConflictError, BadRequestError } from '../../../src/utils/errors.js'
import * as stockNumberUtils from '../../../src/modules/automotive/utils/stock-number.js'

// Mock Prisma
vi.mock('../../../src/config/index.js', () => ({
  prisma: {
    vehicle: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    branch: {
      findFirst: vi.fn(),
    },
    $queryRaw: vi.fn(),
  },
}))

// Mock stock number utilities
vi.mock('../../../src/modules/automotive/utils/stock-number.js', () => ({
  generateStockNumber: vi.fn(),
  validateVin: vi.fn(),
}))

// Mock branch access utilities - allow all branch access in tests
vi.mock('../../../src/utils/branchAccess.js', () => ({
  canAccessBranch: vi.fn(() => true),
  getBranchFilter: vi.fn(() => ({})),
  buildBranchAccessFilter: vi.fn((request: any, additionalFilters: any) => ({
    tenantId: request.tenant?.id,
    ...additionalFilters,
  })),
  isCorporateUser: vi.fn(() => true),
}))

describe('VehicleService', () => {
  let service: VehicleService
  let mockRequest: Partial<FastifyRequest>

  const mockVehicle = {
    id: 'vehicle-1',
    tenantId: 'tenant-123',
    branchId: 'branch-1',
    vin: 'WBADT43452G296706',
    stockNumber: 'V-2601-00001',
    registrationNo: 'ABC123GP',
    make: 'Toyota',
    model: 'Corolla',
    variant: '1.8 XS',
    year: 2024,
    bodyType: 'Sedan',
    engineSize: '1.8L',
    engineCode: '2ZR-FE',
    fuelType: 'PETROL',
    transmission: 'AUTOMATIC',
    drivetrain: 'FWD',
    seats: 5,
    doors: 4,
    mileage: 5000,
    mileageUnit: 'km',
    exteriorColor: 'White',
    interiorColor: 'Black',
    costPrice: 250000.0,
    listPrice: 350000.0,
    salePrice: 340000.0,
    currency: 'ZAR',
    status: 'IN_STOCK',
    condition: 'Used',
    features: ['ABS', 'Airbags', 'Air Conditioning'],
    accessories: { exterior: [], interior: [] },
    hasServiceHistory: true,
    description: 'Well maintained',
    purchaseDate: new Date('2024-01-15'),
    soldDate: null,
    arrivalDate: new Date('2024-01-20'),
    source: 'Trade-in',
    notes: null,
    createdBy: 'user-123',
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    branch: {
      id: 'branch-1',
      name: 'Main Branch',
      code: 'MAIN',
    },
    mediaItems: [],
  }

  beforeEach(() => {
    service = new VehicleService()
    mockRequest = {
      tenant: { id: 'tenant-123' } as any,
      userId: 'user-123',
    }
    vi.clearAllMocks()
  })

  describe('list', () => {
    it('returns paginated vehicles for tenant only', async () => {
      vi.mocked(prisma.vehicle.findMany).mockResolvedValue([mockVehicle] as any)
      vi.mocked(prisma.vehicle.count).mockResolvedValue(1)

      const result = await service.list(mockRequest as FastifyRequest, {
        page: 1,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      })

      expect(result.items).toHaveLength(1)
      expect(result.items[0].make).toBe('Toyota')
      expect(result.pagination.total).toBe(1)
      expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            deletedAt: null,
          }),
        })
      )
    })

    it('filters by branchId', async () => {
      vi.mocked(prisma.vehicle.findMany).mockResolvedValue([])
      vi.mocked(prisma.vehicle.count).mockResolvedValue(0)

      await service.list(mockRequest as FastifyRequest, {
        page: 1,
        limit: 20,
        branchId: 'branch-1',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      })

      expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            branchId: 'branch-1',
          }),
        })
      )
    })

    it('filters by status (single)', async () => {
      vi.mocked(prisma.vehicle.findMany).mockResolvedValue([])
      vi.mocked(prisma.vehicle.count).mockResolvedValue(0)

      await service.list(mockRequest as FastifyRequest, {
        page: 1,
        limit: 20,
        status: 'IN_STOCK',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      })

      expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'IN_STOCK',
          }),
        })
      )
    })

    it('filters by status (array)', async () => {
      vi.mocked(prisma.vehicle.findMany).mockResolvedValue([])
      vi.mocked(prisma.vehicle.count).mockResolvedValue(0)

      await service.list(mockRequest as FastifyRequest, {
        page: 1,
        limit: 20,
        status: ['IN_STOCK', 'RESERVED'],
        sortBy: 'createdAt',
        sortOrder: 'desc',
      })

      expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['IN_STOCK', 'RESERVED'] },
          }),
        })
      )
    })

    it('filters by make and model', async () => {
      vi.mocked(prisma.vehicle.findMany).mockResolvedValue([])
      vi.mocked(prisma.vehicle.count).mockResolvedValue(0)

      await service.list(mockRequest as FastifyRequest, {
        page: 1,
        limit: 20,
        make: 'Toyota',
        model: 'Corolla',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      })

      expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            make: { equals: 'Toyota', mode: 'insensitive' },
            model: { contains: 'Corolla', mode: 'insensitive' },
          }),
        })
      )
    })

    it('filters by year range', async () => {
      vi.mocked(prisma.vehicle.findMany).mockResolvedValue([])
      vi.mocked(prisma.vehicle.count).mockResolvedValue(0)

      await service.list(mockRequest as FastifyRequest, {
        page: 1,
        limit: 20,
        minYear: 2020,
        maxYear: 2024,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      })

      expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            year: { gte: 2020, lte: 2024 },
          }),
        })
      )
    })

    it('filters by price range', async () => {
      vi.mocked(prisma.vehicle.findMany).mockResolvedValue([])
      vi.mocked(prisma.vehicle.count).mockResolvedValue(0)

      await service.list(mockRequest as FastifyRequest, {
        page: 1,
        limit: 20,
        minPrice: 100000,
        maxPrice: 500000,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      })

      expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            listPrice: { gte: 100000, lte: 500000 },
          }),
        })
      )
    })

    it('searches across multiple fields', async () => {
      vi.mocked(prisma.vehicle.findMany).mockResolvedValue([])
      vi.mocked(prisma.vehicle.count).mockResolvedValue(0)

      await service.list(mockRequest as FastifyRequest, {
        page: 1,
        limit: 20,
        search: 'ABC123',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      })

      expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              { stockNumber: { contains: 'ABC123', mode: 'insensitive' } },
              { vin: { contains: 'ABC123', mode: 'insensitive' } },
              { make: { contains: 'ABC123', mode: 'insensitive' } },
              { model: { contains: 'ABC123', mode: 'insensitive' } },
              { registrationNo: { contains: 'ABC123', mode: 'insensitive' } },
            ]),
          }),
        })
      )
    })
  })

  describe('getById', () => {
    it('returns vehicle with branch and media', async () => {
      vi.mocked(prisma.vehicle.findFirst).mockResolvedValue(mockVehicle as any)

      const result = await service.getById(mockRequest as FastifyRequest, 'vehicle-1')

      expect(result.id).toBe('vehicle-1')
      expect(result.make).toBe('Toyota')
      expect(result.branch?.name).toBe('Main Branch')
      expect(prisma.vehicle.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'vehicle-1', tenantId: 'tenant-123', deletedAt: null },
        })
      )
    })

    it('throws NotFoundError for missing vehicle', async () => {
      vi.mocked(prisma.vehicle.findFirst).mockResolvedValue(null)

      await expect(service.getById(mockRequest as FastifyRequest, 'vehicle-999')).rejects.toThrow(NotFoundError)
    })
  })

  describe('create', () => {
    const createData = {
      branchId: 'branch-1',
      make: 'Toyota',
      model: 'Corolla',
      year: 2024,
      mileage: 0,
      mileageUnit: 'km' as const,
      currency: 'ZAR',
      status: 'IN_STOCK' as const,
      features: [],
      accessories: { exterior: [], interior: [] },
      hasServiceHistory: false,
    }

    it('generates stock number when not provided', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue({ id: 'branch-1' } as any)
      vi.mocked(prisma.vehicle.findFirst).mockResolvedValue(null)
      vi.mocked(stockNumberUtils.generateStockNumber).mockResolvedValue('V-2601-00001')
      vi.mocked(prisma.vehicle.create).mockResolvedValue(mockVehicle as any)

      await service.create(mockRequest as FastifyRequest, createData)

      expect(stockNumberUtils.generateStockNumber).toHaveBeenCalledWith('tenant-123')
      expect(prisma.vehicle.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            stockNumber: 'V-2601-00001',
          }),
        })
      )
    })

    it('validates VIN format', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue({ id: 'branch-1' } as any)
      vi.mocked(stockNumberUtils.validateVin).mockReturnValue({
        valid: false,
        error: 'VIN must be exactly 17 characters',
      })

      await expect(
        service.create(mockRequest as FastifyRequest, {
          ...createData,
          vin: 'INVALID',
        })
      ).rejects.toThrow(BadRequestError)
    })

    it('throws ConflictError for duplicate VIN', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue({ id: 'branch-1' } as any)
      vi.mocked(stockNumberUtils.validateVin).mockReturnValue({ valid: true })
      vi.mocked(prisma.vehicle.findFirst).mockResolvedValueOnce({ id: 'existing' } as any)

      await expect(
        service.create(mockRequest as FastifyRequest, {
          ...createData,
          vin: 'WBADT43452G296706',
        })
      ).rejects.toThrow(ConflictError)
    })

    it('throws ConflictError for duplicate stock number', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue({ id: 'branch-1' } as any)
      vi.mocked(prisma.vehicle.findFirst).mockResolvedValue({ id: 'existing' } as any) // Stock number exists

      await expect(
        service.create(mockRequest as FastifyRequest, {
          ...createData,
          stockNumber: 'V-2601-00001',
        })
      ).rejects.toThrow(ConflictError)
    })

    it('validates branch belongs to tenant', async () => {
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      await expect(service.create(mockRequest as FastifyRequest, createData)).rejects.toThrow(NotFoundError)

      expect(prisma.branch.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'branch-1',
            tenantId: 'tenant-123',
          }),
        })
      )
    })
  })

  describe('update', () => {
    it('validates VIN if changing', async () => {
      vi.mocked(prisma.vehicle.findFirst).mockResolvedValue(mockVehicle as any)
      vi.mocked(stockNumberUtils.validateVin).mockReturnValue({
        valid: false,
        error: 'VIN must be exactly 17 characters',
      })

      await expect(
        service.update(mockRequest as FastifyRequest, 'vehicle-1', {
          vin: 'INVALID',
        })
      ).rejects.toThrow(BadRequestError)
    })

    it('throws ConflictError for duplicate VIN on update', async () => {
      vi.mocked(prisma.vehicle.findFirst)
        .mockResolvedValueOnce(mockVehicle as any) // Existing vehicle
        .mockResolvedValueOnce({ id: 'other-vehicle' } as any) // Duplicate VIN
      vi.mocked(stockNumberUtils.validateVin).mockReturnValue({ valid: true })

      await expect(
        service.update(mockRequest as FastifyRequest, 'vehicle-1', {
          vin: 'WBADT43452G296707',
        })
      ).rejects.toThrow(ConflictError)
    })

    it('validates branch if changing', async () => {
      vi.mocked(prisma.vehicle.findFirst).mockResolvedValue(mockVehicle as any)
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      await expect(
        service.update(mockRequest as FastifyRequest, 'vehicle-1', {
          branchId: 'branch-2',
        })
      ).rejects.toThrow(NotFoundError)
    })

    it('updates vehicle successfully', async () => {
      vi.mocked(prisma.vehicle.findFirst).mockResolvedValue(mockVehicle as any)
      vi.mocked(prisma.vehicle.update).mockResolvedValue({
        ...mockVehicle,
        mileage: 10000,
      } as any)

      const result = await service.update(mockRequest as FastifyRequest, 'vehicle-1', {
        mileage: 10000,
      })

      expect(result.mileage).toBe(10000)
      expect(prisma.vehicle.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'vehicle-1' },
          data: expect.objectContaining({
            mileage: 10000,
          }),
        })
      )
    })
  })

  describe('updateStatus', () => {
    it('sets soldDate when status is SOLD', async () => {
      vi.mocked(prisma.vehicle.findFirst).mockResolvedValue(mockVehicle as any)
      vi.mocked(prisma.vehicle.update).mockResolvedValue({
        ...mockVehicle,
        status: 'SOLD',
        soldDate: new Date(),
      } as any)

      await service.updateStatus(mockRequest as FastifyRequest, 'vehicle-1', {
        status: 'SOLD',
      })

      expect(prisma.vehicle.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'SOLD',
            soldDate: expect.any(Date),
          }),
        })
      )
    })

    it('appends notes to existing notes', async () => {
      vi.mocked(prisma.vehicle.findFirst).mockResolvedValue({
        ...mockVehicle,
        notes: 'Previous note',
      } as any)
      vi.mocked(prisma.vehicle.update).mockResolvedValue(mockVehicle as any)

      await service.updateStatus(mockRequest as FastifyRequest, 'vehicle-1', {
        status: 'RESERVED',
        notes: 'Reserved by customer',
      })

      expect(prisma.vehicle.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            notes: expect.stringContaining('Previous note'),
          }),
        })
      )
    })
  })

  describe('delete', () => {
    it('soft-deletes vehicle', async () => {
      vi.mocked(prisma.vehicle.findFirst).mockResolvedValue(mockVehicle as any)
      vi.mocked(prisma.vehicle.update).mockResolvedValue(mockVehicle as any)

      await service.delete(mockRequest as FastifyRequest, 'vehicle-1')

      expect(prisma.vehicle.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'vehicle-1' },
          data: { deletedAt: expect.any(Date) },
        })
      )
    })

    it('throws NotFoundError for missing vehicle', async () => {
      vi.mocked(prisma.vehicle.findFirst).mockResolvedValue(null)

      await expect(service.delete(mockRequest as FastifyRequest, 'vehicle-999')).rejects.toThrow(NotFoundError)
    })
  })

  describe('getMakes', () => {
    it('returns distinct makes', async () => {
      vi.mocked(prisma.vehicle.findMany).mockResolvedValue([{ make: 'Toyota' }, { make: 'Honda' }] as any)

      const result = await service.getMakes(mockRequest as FastifyRequest)

      expect(result).toEqual(['Toyota', 'Honda'])
      expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId: 'tenant-123', deletedAt: null },
          distinct: ['make'],
        })
      )
    })
  })

  describe('getModels', () => {
    it('returns models for a make', async () => {
      vi.mocked(prisma.vehicle.findMany).mockResolvedValue([{ model: 'Corolla' }, { model: 'Camry' }] as any)

      const result = await service.getModels(mockRequest as FastifyRequest, 'Toyota')

      expect(result).toEqual(['Corolla', 'Camry'])
      expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            make: 'Toyota',
            deletedAt: null,
          }),
          distinct: ['model'],
        })
      )
    })
  })
})
