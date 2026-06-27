/**
 * Automotive Provisioning Service Unit Tests
 *
 * Tests provisioning logic for setting up automotive infrastructure,
 * including branch creation, pipeline setup, and repair functionality.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { FastifyRequest } from 'fastify'
import { AutomotiveProvisioningService } from '../../../src/modules/automotive/provisioning/provisioning.service.js'
import { prisma } from '../../../src/config/index.js'

// Mock Prisma
vi.mock('../../../src/config/index.js', () => ({
  prisma: {
    $transaction: vi.fn(),
    branch: {
      findFirst: vi.fn(),
      count: vi.fn(),
    },
    pipeline: {
      findFirst: vi.fn(),
    },
    pipelineFieldDefinition: {
      findMany: vi.fn(),
    },
  },
}))

// Mock logger
vi.mock('../../../src/utils/logger.js', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
  },
}))

describe('AutomotiveProvisioningService', () => {
  let service: AutomotiveProvisioningService
  let mockRequest: Partial<FastifyRequest>

  beforeEach(() => {
    service = new AutomotiveProvisioningService()
    mockRequest = {
      tenant: {
        id: 'tenant-123',
        featureFlags: { automotive: { enabled: true } },
      } as any,
      userId: 'user-123',
    }
    vi.clearAllMocks()
  })

  describe('setupAutomotive', () => {
    it('creates default branch and pipeline for new tenant', async () => {
      const mockBranch = {
        id: 'branch-1',
        name: 'Main Branch',
        code: 'MAIN',
        tenantId: 'tenant-123',
      }

      const mockPipeline = {
        id: 'pipeline-1',
        name: 'Vehicle Sales',
        stages: [{ name: 'Lead', probability: 10, order: 1 }],
      }

      // No existing branch
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      // Mock transaction
      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        return callback({
          branch: {
            create: vi.fn().mockResolvedValue(mockBranch),
          },
          branchStaff: {
            create: vi.fn(),
          },
          pipeline: {
            updateMany: vi.fn(),
            create: vi.fn().mockResolvedValue(mockPipeline),
          },
          pipelineFieldDefinition: {
            create: vi.fn().mockResolvedValue({ id: 'field-1' }),
          },
        })
      })

      const result = await service.setupAutomotive(mockRequest as FastifyRequest)

      expect(result.branch).toBeDefined()
      expect(result.branch.name).toBe('Main Branch')
      expect(result.branch.code).toBe('MAIN')
      expect(result.pipeline).toBeDefined()
      expect(result.pipeline.name).toBe('Vehicle Sales')
      expect(result.alreadySetup).toBe(false)
    })

    it('returns existing infrastructure if already setup', async () => {
      const mockBranch = {
        id: 'branch-1',
        name: 'Main Branch',
        code: 'MAIN',
        tenantId: 'tenant-123',
      }

      const mockPipeline = {
        id: 'pipeline-1',
        name: 'Vehicle Sales',
        stages: [{ name: 'Lead' }],
      }

      const mockFieldDefs = [{ id: 'field-1', fieldKey: 'vehicleId' }]

      // Existing branch found
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.pipeline.findFirst).mockResolvedValue(mockPipeline as any)
      vi.mocked(prisma.pipelineFieldDefinition.findMany).mockResolvedValue(mockFieldDefs as any)

      const result = await service.setupAutomotive(mockRequest as FastifyRequest)

      expect(result.branch).toBeDefined()
      expect(result.branch.name).toBe('Main Branch')
      expect(result.pipeline).toBeDefined()
      expect(result.alreadySetup).toBe(true)
      // Transaction should not be called for existing setup
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it('skips pipeline creation when createPipeline is false', async () => {
      const mockBranch = { id: 'branch-1', name: 'Main Branch' }

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        return callback({
          branch: { create: vi.fn().mockResolvedValue(mockBranch) },
          branchStaff: { create: vi.fn() },
          pipeline: { updateMany: vi.fn(), create: vi.fn() },
          pipelineFieldDefinition: { create: vi.fn() },
        })
      })

      const result = await service.setupAutomotive(mockRequest as FastifyRequest, {
        createPipeline: false,
      })

      expect(result.pipeline).toBeNull()
      expect(result.fieldDefinitions).toHaveLength(0)
    })

    it('assigns user to branch with General Manager position', async () => {
      const mockBranch = { id: 'branch-1', name: 'Main Branch' }
      const mockPipeline = { id: 'pipeline-1', name: 'Vehicle Sales', stages: [] }
      const createBranchStaffMock = vi.fn()

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        return callback({
          branch: { create: vi.fn().mockResolvedValue(mockBranch) },
          branchStaff: { create: createBranchStaffMock },
          pipeline: {
            updateMany: vi.fn(),
            create: vi.fn().mockResolvedValue(mockPipeline),
          },
          pipelineFieldDefinition: {
            create: vi.fn().mockResolvedValue({ id: 'field-1' }),
          },
        })
      })

      await service.setupAutomotive(mockRequest as FastifyRequest)

      expect(createBranchStaffMock).toHaveBeenCalledWith({
        data: {
          branchId: 'branch-1',
          userId: 'user-123',
          positionId: '20000000-0007-4000-8000-000000000004',
          isPrimary: true,
          assignedBy: 'user-123',
        },
      })
    })

    it('respects custom branch name and code', async () => {
      const mockBranch = { id: 'branch-1', name: 'Head Office', code: 'HQ' }
      const mockPipeline = { id: 'pipeline-1', name: 'Vehicle Sales', stages: [] }
      const createBranchMock = vi.fn().mockResolvedValue(mockBranch)

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        return callback({
          branch: { create: createBranchMock },
          branchStaff: { create: vi.fn() },
          pipeline: {
            updateMany: vi.fn(),
            create: vi.fn().mockResolvedValue(mockPipeline),
          },
          pipelineFieldDefinition: {
            create: vi.fn().mockResolvedValue({ id: 'field-1' }),
          },
        })
      })

      const result = await service.setupAutomotive(mockRequest as FastifyRequest, {
        defaultBranchName: 'Head Office',
        defaultBranchCode: 'HQ',
      })

      expect(createBranchMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'Head Office',
          code: 'HQ',
        }),
      })
      expect(result.branch.name).toBe('Head Office')
      expect(result.branch.code).toBe('HQ')
    })

    it('unsets existing default pipeline before creating new one', async () => {
      const mockBranch = { id: 'branch-1', name: 'Main Branch' }
      const mockPipeline = { id: 'pipeline-1', name: 'Vehicle Sales', isDefault: true, stages: [] }
      const updateManyMock = vi.fn()

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        return callback({
          branch: { create: vi.fn().mockResolvedValue(mockBranch) },
          branchStaff: { create: vi.fn() },
          pipeline: {
            updateMany: updateManyMock,
            create: vi.fn().mockResolvedValue(mockPipeline),
          },
          pipelineFieldDefinition: {
            create: vi.fn().mockResolvedValue({ id: 'field-1' }),
          },
        })
      })

      await service.setupAutomotive(mockRequest as FastifyRequest)

      expect(updateManyMock).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-123', isDefault: true },
        data: { isDefault: false },
      })
    })

    it('creates pipeline with all default stages', async () => {
      const mockBranch = { id: 'branch-1', name: 'Main Branch' }
      const mockPipeline = {
        id: 'pipeline-1',
        name: 'Vehicle Sales',
        stages: [
          { name: 'Lead', probability: 10, order: 1, isWon: false, isLost: false },
          { name: 'Qualified', probability: 20, order: 2, isWon: false, isLost: false },
          { name: 'Test Drive', probability: 40, order: 3, isWon: false, isLost: false },
          { name: 'Negotiation', probability: 55, order: 4, isWon: false, isLost: false },
          { name: 'F&I Submission', probability: 70, order: 5, isWon: false, isLost: false },
          { name: 'Finance Approved', probability: 80, order: 6, isWon: false, isLost: false },
          { name: 'Documentation', probability: 90, order: 7, isWon: false, isLost: false },
          { name: 'Delivery Prep', probability: 95, order: 8, isWon: false, isLost: false },
          { name: 'Delivered', probability: 100, order: 9, isWon: true, isLost: false },
          { name: 'Lost', probability: 0, order: 10, isWon: false, isLost: true },
        ],
      }

      const createPipelineMock = vi.fn().mockResolvedValue(mockPipeline)

      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)

      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        return callback({
          branch: { create: vi.fn().mockResolvedValue(mockBranch) },
          branchStaff: { create: vi.fn() },
          pipeline: {
            updateMany: vi.fn(),
            create: createPipelineMock,
          },
          pipelineFieldDefinition: {
            create: vi.fn().mockResolvedValue({ id: 'field-1' }),
          },
        })
      })

      const result = await service.setupAutomotive(mockRequest as FastifyRequest)

      expect(result.pipeline.stages).toHaveLength(10)

      const wonStage = result.pipeline.stages.find((s: any) => s.isWon)
      const lostStage = result.pipeline.stages.find((s: any) => s.isLost)

      expect(wonStage).toBeDefined()
      expect(wonStage!.name).toBe('Delivered')
      expect(lostStage).toBeDefined()
      expect(lostStage!.name).toBe('Lost')
    })
  })

  describe('repairProvisioning', () => {
    it('creates missing pipeline if not found', async () => {
      const mockPipeline = {
        id: 'pipeline-1',
        name: 'Vehicle Sales',
        stages: [],
        fieldDefinitions: [],
      }

      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        return callback({
          pipeline: {
            findFirst: vi.fn().mockResolvedValue(null),
            updateMany: vi.fn(),
            create: vi.fn().mockResolvedValue(mockPipeline),
            update: vi.fn(),
          },
          pipelineStage: {
            create: vi.fn(),
          },
          pipelineFieldDefinition: {
            create: vi.fn(),
          },
        })
      })

      const result = await service.repairProvisioning(mockRequest as FastifyRequest)

      expect(result.pipelineCreated).toBe(true)
      expect(result.issues).toContain('Pipeline "Vehicle Sales" was missing - created')
    })

    it('creates missing stages for existing pipeline', async () => {
      const mockPipeline = {
        id: 'pipeline-1',
        name: 'Vehicle Sales',
        isDefault: true,
        stages: [],
        fieldDefinitions: [],
      }

      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        const stageCreateMock = vi.fn()
        return callback({
          pipeline: {
            findFirst: vi.fn().mockResolvedValue(mockPipeline),
            updateMany: vi.fn(),
            update: vi.fn(),
          },
          pipelineStage: {
            create: stageCreateMock,
          },
          pipelineFieldDefinition: {
            create: vi.fn(),
          },
        })
      })

      const result = await service.repairProvisioning(mockRequest as FastifyRequest)

      expect(result.pipelineCreated).toBe(false)
      expect(result.stagesCreated).toBeGreaterThan(0)
      expect(result.issues).toContain('Pipeline had no stages - created default stages')
    })

    it('creates missing field definitions', async () => {
      const mockPipeline = {
        id: 'pipeline-1',
        name: 'Vehicle Sales',
        isDefault: true,
        stages: [{ name: 'Lead' }],
        fieldDefinitions: [], // No field definitions
      }

      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        return callback({
          pipeline: {
            findFirst: vi.fn().mockResolvedValue(mockPipeline),
            updateMany: vi.fn(),
            update: vi.fn(),
          },
          pipelineStage: {
            create: vi.fn(),
          },
          pipelineFieldDefinition: {
            create: vi.fn(),
          },
        })
      })

      const result = await service.repairProvisioning(mockRequest as FastifyRequest)

      expect(result.pipelineFieldsCreated).toBeGreaterThan(0)
    })

    it('fixes pipeline not set as default', async () => {
      const mockPipeline = {
        id: 'pipeline-1',
        name: 'Vehicle Sales',
        isDefault: false, // Not default
        stages: [{ name: 'Lead' }],
        fieldDefinitions: [{ fieldKey: 'vehicleId' }],
      }

      const updateMock = vi.fn()
      const updateManyMock = vi.fn()

      vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => {
        return callback({
          pipeline: {
            findFirst: vi.fn().mockResolvedValue(mockPipeline),
            updateMany: updateManyMock,
            update: updateMock,
          },
          pipelineStage: {
            create: vi.fn(),
          },
          pipelineFieldDefinition: {
            create: vi.fn(),
          },
        })
      })

      const result = await service.repairProvisioning(mockRequest as FastifyRequest)

      expect(result.issues).toContain('Pipeline was not set as default - fixed')
      expect(updateMock).toHaveBeenCalledWith({
        where: { id: 'pipeline-1' },
        data: { isDefault: true },
      })
    })
  })

  describe('getProvisioningStatus', () => {
    it('returns correct status with branch and pipeline', async () => {
      const mockBranch = {
        id: 'branch-1',
        name: 'Main Branch',
        code: 'MAIN',
      }

      const mockPipeline = {
        id: 'pipeline-1',
        name: 'Vehicle Sales',
        isActive: true,
        isDefault: true,
        _count: {
          stages: 10,
          fieldDefinitions: 9,
        },
      }

      vi.mocked(prisma.branch.count).mockResolvedValue(2)
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(mockBranch as any)
      vi.mocked(prisma.pipeline.findFirst).mockResolvedValue(mockPipeline as any)

      const status = await service.getProvisioningStatus(mockRequest as FastifyRequest)

      expect(status.branchCount).toBe(2)
      expect(status.defaultBranch?.name).toBe('Main Branch')
      expect(status.automotivePipeline?.name).toBe('Vehicle Sales')
      expect(status.automotivePipeline?.stageCount).toBe(10)
      expect(status.automotivePipeline?.fieldDefinitionCount).toBe(9)
    })

    it('returns null for missing branch and pipeline', async () => {
      vi.mocked(prisma.branch.count).mockResolvedValue(0)
      vi.mocked(prisma.branch.findFirst).mockResolvedValue(null)
      vi.mocked(prisma.pipeline.findFirst).mockResolvedValue(null)

      const status = await service.getProvisioningStatus(mockRequest as FastifyRequest)

      expect(status.branchCount).toBe(0)
      expect(status.defaultBranch).toBeNull()
      expect(status.automotivePipeline).toBeNull()
    })
  })
})
