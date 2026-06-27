import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PrismaClient } from '../../../src/generated/prisma/client.js'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'

// Mock prisma module - hoisted to top
vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

// Import after declaring mock
import { EmailService } from '../../../src/modules/email/email.service.js'
import { prisma } from '../../../src/config/index.js'

// Get reference to the mocked prisma
const mockPrisma = prisma as unknown as DeepMockProxy<PrismaClient>

describe('EmailService - Connection Filtering', () => {
  let emailService: EmailService
  const tenantId = 'tenant-1'
  const userId = 'user-1'
  const otherUserId = 'user-2'

  beforeEach(() => {
    mockReset(mockPrisma)
    vi.clearAllMocks()
    emailService = new EmailService()
  })

  describe('getConnections - User Filtering', () => {
    it('returns all active connections for tenant (no user filter)', async () => {
      const mockConnections = [
        {
          id: 'conn-shared',
          name: 'Support',
          emailAddress: 'support@company.com',
          provider: 'gmail',
          status: 'active',
          isDefault: false,
          lastSyncAt: null,
          lastError: null,
          createdAt: new Date(),
        },
        {
          id: 'conn-personal',
          name: 'My Email',
          emailAddress: 'john@gmail.com',
          provider: 'gmail',
          status: 'active',
          isDefault: false,
          lastSyncAt: null,
          lastError: null,
          createdAt: new Date(),
        },
      ]

      mockPrisma.emailConnection.findMany.mockResolvedValue(mockConnections as any)

      const connections = await emailService.getConnections(tenantId)

      expect(connections).toHaveLength(2)
      expect(mockPrisma.emailConnection.findMany).toHaveBeenCalledWith({
        where: { tenantId },
        select: {
          id: true,
          name: true,
          emailAddress: true,
          provider: true,
          status: true,
          isDefault: true,
          lastSyncAt: true,
          lastError: true,
          createdAt: true,
        },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      })
    })

    it('filters connections by tenant', async () => {
      mockPrisma.emailConnection.findMany.mockResolvedValue([])

      await emailService.getConnections(tenantId)

      expect(mockPrisma.emailConnection.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId },
        })
      )
    })

    it('sorts default connections first', async () => {
      const mockConnections = [
        {
          id: 'conn-default',
          name: 'Default',
          emailAddress: 'default@company.com',
          provider: 'gmail',
          status: 'active',
          isDefault: true,
          lastSyncAt: null,
          lastError: null,
          createdAt: new Date('2024-01-02'),
        },
        {
          id: 'conn-other',
          name: 'Other',
          emailAddress: 'other@company.com',
          provider: 'gmail',
          status: 'active',
          isDefault: false,
          lastSyncAt: null,
          lastError: null,
          createdAt: new Date('2024-01-01'),
        },
      ]

      mockPrisma.emailConnection.findMany.mockResolvedValue(mockConnections as any)

      await emailService.getConnections(tenantId)

      expect(mockPrisma.emailConnection.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
        })
      )
    })
  })

  describe('getConnection - Single Connection', () => {
    it('returns connection when found', async () => {
      const mockConnection = {
        id: 'conn-1',
        name: 'Test Connection',
        emailAddress: 'test@company.com',
        provider: 'gmail',
        status: 'active',
        isDefault: false,
        syncEnabled: true,
        syncFromDate: null,
        lastSyncAt: null,
        lastError: null,
        errorCount: 0,
        createdAt: new Date(),
      }

      mockPrisma.emailConnection.findFirst.mockResolvedValue(mockConnection as any)

      const connection = await emailService.getConnection('conn-1', tenantId)

      expect(connection).toEqual(mockConnection)
      expect(mockPrisma.emailConnection.findFirst).toHaveBeenCalledWith({
        where: { id: 'conn-1', tenantId },
        select: {
          id: true,
          name: true,
          emailAddress: true,
          provider: true,
          status: true,
          isDefault: true,
          syncEnabled: true,
          syncFromDate: true,
          lastSyncAt: true,
          lastError: true,
          errorCount: true,
          createdAt: true,
        },
      })
    })

    it('returns null when connection not found', async () => {
      mockPrisma.emailConnection.findFirst.mockResolvedValue(null)

      const connection = await emailService.getConnection('non-existent', tenantId)

      expect(connection).toBeNull()
    })

    it('verifies tenant ownership', async () => {
      mockPrisma.emailConnection.findFirst.mockResolvedValue(null)

      await emailService.getConnection('conn-1', 'other-tenant')

      expect(mockPrisma.emailConnection.findFirst).toHaveBeenCalledWith({
        where: { id: 'conn-1', tenantId: 'other-tenant' },
        select: expect.any(Object),
      })
    })
  })
})
