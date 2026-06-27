import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { RuleGroupType } from 'react-querybuilder'
import type { PrismaClient } from '../../../src/generated/prisma/client.js'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'

// Mock prisma module - hoisted to top
vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

// Import after declaring mock
import { SmartFilterService } from '../../../src/modules/smart-filters/filter.service.js'
import { prisma } from '../../../src/config/index.js'

// Get reference to the mocked prisma
const mockPrisma = prisma as unknown as DeepMockProxy<PrismaClient>

describe('SmartFilterService', () => {
  let service: SmartFilterService

  beforeEach(() => {
    mockReset(mockPrisma)
    vi.clearAllMocks()
    service = new SmartFilterService()
  })

  describe('buildConversationWhere', () => {
    const tenantId = 'tenant-1'

    it('should handle simple equality filter', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'status', operator: '=', value: 'open' }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ status: { equals: 'open' } }],
          },
        ],
      })
    })

    it('should handle not-equal operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'status', operator: '!=', value: 'spam' }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ status: { not: 'spam' } }],
          },
        ],
      })
    })

    it('should handle in operator with array', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'channel', operator: 'in', value: ['email', 'whatsapp'] }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ channel: { in: ['email', 'whatsapp'] } }],
          },
        ],
      })
    })

    it('should handle null operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'assignedTo', operator: 'null', value: null }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ assignedTo: { equals: null } }],
          },
        ],
      })
    })

    it('should handle notNull operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'assignedTo', operator: 'notNull', value: null }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ assignedTo: { not: null } }],
          },
        ],
      })
    })

    it('should handle OR combinator', () => {
      const filter: RuleGroupType = {
        combinator: 'or',
        rules: [
          { field: 'status', operator: '=', value: 'open' },
          { field: 'status', operator: '=', value: 'closed' },
        ],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            OR: [{ status: { equals: 'open' } }, { status: { equals: 'closed' } }],
          },
        ],
      })
    })

    it('should handle nested groups', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [
          { field: 'status', operator: '=', value: 'open' },
          {
            combinator: 'or',
            rules: [
              { field: 'channel', operator: '=', value: 'email' },
              { field: 'channel', operator: '=', value: 'whatsapp' },
            ],
          },
        ],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result.tenantId).toBe(tenantId)
      expect(result.AND).toHaveLength(1)
      expect((result.AND as any)[0]).toHaveProperty('AND')
      expect((result.AND as any)[0].AND).toHaveLength(2)
      expect((result.AND as any)[0].AND[0]).toEqual({ status: { equals: 'open' } })
      expect((result.AND as any)[0].AND[1]).toHaveProperty('OR')
    })

    it('should handle contact group relation filter', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'contact.groupMemberships.groupId', operator: 'in', value: ['group-1', 'group-2'] }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [
              {
                contact: {
                  groupMemberships: {
                    some: {
                      groupId: { in: ['group-1', 'group-2'] },
                    },
                  },
                },
              },
            ],
          },
        ],
      })
    })

    it('should always include tenant isolation', () => {
      const filter: RuleGroupType = {
        combinator: 'or',
        rules: [{ field: 'status', operator: '=', value: 'open' }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      // CRITICAL: tenantId MUST be at top level, not inside OR
      expect(result.tenantId).toBe(tenantId)
      expect(result).toHaveProperty('AND')
    })

    it('should handle greater than operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'unreadCount', operator: '>', value: 0 }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ unreadCount: { gt: 0 } }],
          },
        ],
      })
    })

    it('should handle less than operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'unreadCount', operator: '<', value: 5 }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ unreadCount: { lt: 5 } }],
          },
        ],
      })
    })

    it('should handle greater than or equal operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'unreadCount', operator: '>=', value: 1 }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ unreadCount: { gte: 1 } }],
          },
        ],
      })
    })

    it('should handle less than or equal operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'unreadCount', operator: '<=', value: 10 }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ unreadCount: { lte: 10 } }],
          },
        ],
      })
    })

    it('should handle contains operator for string fields', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'subject', operator: 'contains', value: 'urgent' }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ subject: { contains: 'urgent', mode: 'insensitive' } }],
          },
        ],
      })
    })

    it('should handle beginsWith operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'subject', operator: 'beginsWith', value: 'RE:' }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ subject: { startsWith: 'RE:', mode: 'insensitive' } }],
          },
        ],
      })
    })

    it('should handle endsWith operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'senderEmail', operator: 'endsWith', value: '@example.com' }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ senderEmail: { endsWith: '@example.com', mode: 'insensitive' } }],
          },
        ],
      })
    })

    it('should handle notIn operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'status', operator: 'notIn', value: ['spam', 'archived'] }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ status: { notIn: ['spam', 'archived'] } }],
          },
        ],
      })
    })

    it('should handle between operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'unreadCount', operator: 'between', value: [1, 10] }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ unreadCount: { gte: 1, lte: 10 } }],
          },
        ],
      })
    })

    it('should handle notBetween operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'unreadCount', operator: 'notBetween', value: [5, 15] }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [
              {
                unreadCount: {
                  OR: [{ lt: 5 }, { gt: 15 }],
                },
              },
            ],
          },
        ],
      })
    })

    it('should handle NOT modifier on groups', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [
          {
            combinator: 'or',
            not: true,
            rules: [
              { field: 'status', operator: '=', value: 'spam' },
              { field: 'status', operator: '=', value: 'archived' },
            ],
          },
        ],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result.tenantId).toBe(tenantId)
      expect(result.AND).toHaveLength(1)
      expect((result.AND as any)[0]).toHaveProperty('AND')
      expect((result.AND as any)[0].AND).toHaveLength(1)
      expect((result.AND as any)[0].AND[0]).toHaveProperty('NOT')
    })

    it('should handle complex nested filters with mixed combinators', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [
          { field: 'status', operator: '=', value: 'open' },
          {
            combinator: 'or',
            rules: [
              { field: 'unreadCount', operator: '>', value: 0 },
              { field: 'assignedTo', operator: 'null', value: null },
            ],
          },
          { field: 'channel', operator: 'in', value: ['email', 'whatsapp'] },
        ],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result.tenantId).toBe(tenantId)
      expect(result.AND).toHaveLength(1)
      expect((result.AND as any)[0]).toHaveProperty('AND')
      expect((result.AND as any)[0].AND).toHaveLength(3)
    })

    it('should enforce tenant isolation even with empty rules', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result.tenantId).toBe(tenantId)
      expect(result.AND).toHaveLength(1)
      expect((result.AND as any[])[0]).toEqual({ AND: [] })
    })

    it('should handle single-value in operator by converting to array', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'channel', operator: 'in', value: 'email' }],
      }

      const result = service.buildConversationWhere(filter as any, tenantId)

      expect(result).toEqual({
        tenantId,
        AND: [
          {
            AND: [{ channel: { in: ['email'] } }],
          },
        ],
      })
    })

    it('should throw error for unsupported operator', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'status', operator: 'unsupported', value: 'test' }],
      }

      expect(() => service.buildConversationWhere(filter as any, tenantId)).toThrow('Unsupported operator')
    })

    it('should throw error for between operator without array value', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'unreadCount', operator: 'between', value: 5 }],
      }

      expect(() => service.buildConversationWhere(filter as any, tenantId)).toThrow('between operator requires array')
    })

    it('should throw error for notBetween operator without array value', () => {
      const filter: RuleGroupType = {
        combinator: 'and',
        rules: [{ field: 'unreadCount', operator: 'notBetween', value: 'invalid' }],
      }

      expect(() => service.buildConversationWhere(filter as any, tenantId)).toThrow(
        'notBetween operator requires array'
      )
    })
  })

  describe('executeSmartFolderQuery', () => {
    it('should load folder and execute query', async () => {
      const folder = {
        id: 'folder-1',
        tenantId: 'tenant-1',
        type: 'smart',
        filterCriteria: {
          combinator: 'and',
          rules: [{ field: 'status', operator: '=', value: 'open' }],
        },
        name: 'Open Conversations',
        color: '#000000',
        order: 0,
        contactGroupId: null,
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }

      mockPrisma.inboxFolder.findFirst.mockResolvedValue(folder as any)
      mockPrisma.conversation.findMany.mockResolvedValue([])
      mockPrisma.conversation.count.mockResolvedValue(0)

      const result = await service.executeSmartFolderQuery('folder-1', 'tenant-1', {})

      expect(mockPrisma.inboxFolder.findFirst).toHaveBeenCalledWith({
        where: { id: 'folder-1', tenantId: 'tenant-1', deletedAt: null },
      })
      expect(mockPrisma.conversation.findMany).toHaveBeenCalled()
      expect(mockPrisma.conversation.count).toHaveBeenCalled()
      expect(result.conversations).toEqual([])
      expect(result.total).toBe(0)
    })

    it('should throw "Inbox folder not found" for non-existent folder', async () => {
      mockPrisma.inboxFolder.findFirst.mockResolvedValue(null)

      await expect(service.executeSmartFolderQuery('folder-1', 'tenant-1', {})).rejects.toThrow(
        "Inbox folder with id 'folder-1' not found"
      )
    })

    it('should throw error for non-smart folder', async () => {
      const folder = {
        id: 'folder-1',
        tenantId: 'tenant-1',
        type: 'manual',
        filterCriteria: null,
        name: 'Manual Folder',
        color: '#000000',
        order: 0,
        contactGroupId: null,
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }

      mockPrisma.inboxFolder.findFirst.mockResolvedValue(folder as any)

      await expect(service.executeSmartFolderQuery('folder-1', 'tenant-1', {})).rejects.toThrow(
        'Folder is not a smart folder'
      )
    })

    it('should throw error for smart folder without filter criteria', async () => {
      const folder = {
        id: 'folder-1',
        tenantId: 'tenant-1',
        type: 'smart',
        filterCriteria: null,
        name: 'Invalid Smart Folder',
        color: '#000000',
        order: 0,
        contactGroupId: null,
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }

      mockPrisma.inboxFolder.findFirst.mockResolvedValue(folder as any)

      await expect(service.executeSmartFolderQuery('folder-1', 'tenant-1', {})).rejects.toThrow(
        'Smart folder has no filter criteria'
      )
    })

    it('should enforce tenant isolation when loading folder', async () => {
      mockPrisma.inboxFolder.findFirst.mockResolvedValue(null)

      await expect(service.executeSmartFolderQuery('folder-1', 'tenant-1', {})).rejects.toThrow()

      expect(mockPrisma.inboxFolder.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'folder-1',
          tenantId: 'tenant-1',
          deletedAt: null,
        },
      })
    })

    it('should apply pagination options', async () => {
      const folder = {
        id: 'folder-1',
        tenantId: 'tenant-1',
        type: 'smart',
        filterCriteria: {
          combinator: 'and',
          rules: [{ field: 'status', operator: '=', value: 'open' }],
        },
        name: 'Open Conversations',
        color: '#000000',
        order: 0,
        contactGroupId: null,
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }

      mockPrisma.inboxFolder.findFirst.mockResolvedValue(folder as any)
      mockPrisma.conversation.findMany.mockResolvedValue([])
      mockPrisma.conversation.count.mockResolvedValue(0)

      await service.executeSmartFolderQuery('folder-1', 'tenant-1', {
        skip: 10,
        take: 20,
      })

      expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 20,
        })
      )
    })

    it('should apply custom orderBy', async () => {
      const folder = {
        id: 'folder-1',
        tenantId: 'tenant-1',
        type: 'smart',
        filterCriteria: {
          combinator: 'and',
          rules: [{ field: 'status', operator: '=', value: 'open' }],
        },
        name: 'Open Conversations',
        color: '#000000',
        order: 0,
        contactGroupId: null,
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }

      mockPrisma.inboxFolder.findFirst.mockResolvedValue(folder as any)
      mockPrisma.conversation.findMany.mockResolvedValue([])
      mockPrisma.conversation.count.mockResolvedValue(0)

      await service.executeSmartFolderQuery('folder-1', 'tenant-1', {
        orderBy: { createdAt: 'desc' },
      })

      expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { createdAt: 'desc' },
        })
      )
    })
  })
})
