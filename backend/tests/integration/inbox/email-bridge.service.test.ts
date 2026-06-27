import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PrismaClient } from '../../../src/generated/prisma/client.js'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'

// Mock prisma module - hoisted to top
vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

// Import after declaring mock
import { inboxEmailBridge } from '../../../src/modules/inbox/email-bridge.service.js'
import { prisma } from '../../../src/config/index.js'

// Get reference to the mocked prisma
const mockPrisma = prisma as unknown as DeepMockProxy<PrismaClient>

describe('InboxEmailBridge - Permission Validation', () => {
  const tenantId = 'tenant-1'
  const userId = 'user-1'
  const otherUserId = 'user-2'

  beforeEach(() => {
    mockReset(mockPrisma)
    vi.clearAllMocks()
  })

  describe('validateSendPermission', () => {
    it('allows sending from shared connection', async () => {
      mockPrisma.emailConnection.findUnique.mockResolvedValue({
        id: 'conn-shared',
        tenantId,
        userId: null,
        status: 'active',
      } as any)

      const result = await inboxEmailBridge.validateSendPermission(tenantId, userId, 'conn-shared')

      expect(result.allowed).toBe(true)
      expect(result.error).toBeUndefined()
    })

    it('allows sending from own personal connection', async () => {
      mockPrisma.emailConnection.findUnique.mockResolvedValue({
        id: 'conn-personal',
        tenantId,
        userId,
        status: 'active',
      } as any)

      const result = await inboxEmailBridge.validateSendPermission(tenantId, userId, 'conn-personal')

      expect(result.allowed).toBe(true)
      expect(result.error).toBeUndefined()
    })

    it('blocks sending from another user personal connection', async () => {
      mockPrisma.emailConnection.findUnique.mockResolvedValue({
        id: 'conn-other-personal',
        tenantId,
        userId: otherUserId,
        status: 'active',
      } as any)

      const result = await inboxEmailBridge.validateSendPermission(tenantId, userId, 'conn-other-personal')

      expect(result.allowed).toBe(false)
      expect(result.error).toContain('another user')
    })

    it('blocks sending from non-existent connection', async () => {
      mockPrisma.emailConnection.findUnique.mockResolvedValue(null)

      const result = await inboxEmailBridge.validateSendPermission(tenantId, userId, 'non-existent-id')

      expect(result.allowed).toBe(false)
      expect(result.error).toContain('not found')
    })

    it('blocks sending from other tenant connection', async () => {
      mockPrisma.emailConnection.findUnique.mockResolvedValue({
        id: 'conn-other-tenant',
        tenantId: 'other-tenant',
        userId: null,
        status: 'active',
      } as any)

      const result = await inboxEmailBridge.validateSendPermission(tenantId, userId, 'conn-other-tenant')

      expect(result.allowed).toBe(false)
      expect(result.error).toContain('tenant')
    })

    it('blocks sending from inactive connection', async () => {
      mockPrisma.emailConnection.findUnique.mockResolvedValue({
        id: 'conn-inactive',
        tenantId,
        userId: null,
        status: 'disconnected',
      } as any)

      const result = await inboxEmailBridge.validateSendPermission(tenantId, userId, 'conn-inactive')

      expect(result.allowed).toBe(false)
      expect(result.error).toContain('not active')
    })
  })

  describe('getAvailableConnections', () => {
    it('returns personal + shared connections for user', async () => {
      const mockConnections = [
        {
          id: 'conn-personal',
          emailAddress: 'john@gmail.com',
          name: 'My Email',
          provider: 'gmail',
          isDefault: false,
          userId,
        },
        {
          id: 'conn-shared',
          emailAddress: 'support@company.com',
          name: 'Support',
          provider: 'gmail',
          isDefault: true,
          userId: null,
        },
      ]

      mockPrisma.emailConnection.findMany.mockResolvedValue(mockConnections as any)

      const connections = await inboxEmailBridge.getAvailableConnections(tenantId, userId)

      expect(connections).toHaveLength(2)
      expect(connections.map((c) => c.id)).toContain('conn-personal')
      expect(connections.map((c) => c.id)).toContain('conn-shared')
    })

    it('excludes other user personal connections', async () => {
      const mockConnections = [
        {
          id: 'conn-shared',
          emailAddress: 'support@company.com',
          name: 'Support',
          provider: 'gmail',
          isDefault: true,
          userId: null,
        },
      ]

      mockPrisma.emailConnection.findMany.mockResolvedValue(mockConnections as any)

      const connections = await inboxEmailBridge.getAvailableConnections(tenantId, userId)

      expect(connections).toHaveLength(1)
      expect(connections[0].id).toBe('conn-shared')
      expect(mockPrisma.emailConnection.findMany).toHaveBeenCalledWith({
        where: {
          tenantId,
          status: 'active',
          OR: [{ userId: null }, { userId }],
        },
        select: {
          id: true,
          emailAddress: true,
          name: true,
          provider: true,
          isDefault: true,
          userId: true,
        },
        orderBy: [{ userId: 'desc' }, { isDefault: 'desc' }, { createdAt: 'asc' }],
      })
    })

    it('sorts personal connections first', async () => {
      const mockConnections = [
        {
          id: 'conn-personal',
          emailAddress: 'john@gmail.com',
          name: 'My Email',
          provider: 'gmail',
          isDefault: false,
          userId,
          createdAt: new Date('2024-01-02'),
        },
        {
          id: 'conn-shared',
          emailAddress: 'support@company.com',
          name: 'Support',
          provider: 'gmail',
          isDefault: true,
          userId: null,
          createdAt: new Date('2024-01-01'),
        },
      ]

      mockPrisma.emailConnection.findMany.mockResolvedValue(mockConnections as any)

      await inboxEmailBridge.getAvailableConnections(tenantId, userId)

      expect(mockPrisma.emailConnection.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ userId: 'desc' }, { isDefault: 'desc' }, { createdAt: 'asc' }],
        })
      )
    })

    it('returns all active connections when no userId provided', async () => {
      const mockConnections = [
        {
          id: 'conn-1',
          emailAddress: 'test1@company.com',
          name: 'Test 1',
          provider: 'gmail',
          isDefault: false,
          userId: null,
        },
        {
          id: 'conn-2',
          emailAddress: 'test2@company.com',
          name: 'Test 2',
          provider: 'gmail',
          isDefault: true,
          userId: null,
        },
      ]

      mockPrisma.emailConnection.findMany.mockResolvedValue(mockConnections as any)

      const connections = await inboxEmailBridge.getAvailableConnections(tenantId)

      expect(connections).toHaveLength(2)
      expect(mockPrisma.emailConnection.findMany).toHaveBeenCalledWith({
        where: {
          tenantId,
          status: 'active',
        },
        select: expect.any(Object),
        orderBy: expect.any(Array),
      })
    })

    it('returns empty array when no connections', async () => {
      mockPrisma.emailConnection.findMany.mockResolvedValue([])

      const connections = await inboxEmailBridge.getAvailableConnections(tenantId, userId)

      expect(connections).toEqual([])
    })
  })
})
