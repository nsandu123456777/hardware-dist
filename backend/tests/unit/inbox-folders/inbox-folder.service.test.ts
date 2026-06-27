import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'
import { PrismaClient } from '../../../src/generated/prisma/client.js'
import { InboxFolderService } from '../../../src/modules/inbox-folders/inbox-folder.service'

vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

import { prisma } from '../../../src/config/index.js'

const prismaMock = prisma as unknown as DeepMockProxy<PrismaClient>

describe('InboxFolderService', () => {
  let service: InboxFolderService
  let mockRequest: any

  beforeEach(() => {
    mockReset(prismaMock)
    service = new InboxFolderService()
    mockRequest = {
      tenant: { id: 'tenant-1' },
      user: { userId: 'user-1' },
    }
  })

  describe('list', () => {
    it('should return folders for tenant with counts', async () => {
      prismaMock.inboxFolder.findMany.mockResolvedValue([
        {
          id: 'folder-1',
          name: 'Follow Up',
          color: '#ef4444',
          order: 0,
          tenantId: 'tenant-1',
          createdBy: 'user-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          _count: { conversations: 5 },
        } as any,
      ])

      const result = await service.list(mockRequest, { includeCount: true })

      expect(prismaMock.inboxFolder.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId: 'tenant-1', deletedAt: null },
        })
      )
      expect(result.folders).toHaveLength(1)
      expect(result.folders[0].conversationCount).toBe(5)
    })

    it('should respect tenant isolation', async () => {
      prismaMock.inboxFolder.findMany.mockResolvedValue([])

      await service.list(mockRequest, { includeCount: true })

      expect(prismaMock.inboxFolder.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenantId: 'tenant-1' }),
        })
      )
    })
  })

  describe('create', () => {
    it('should create folder with next order value', async () => {
      prismaMock.inboxFolder.findFirst.mockResolvedValue(null) // no duplicate
      prismaMock.inboxFolder.aggregate.mockResolvedValue({
        _max: { order: 2 },
        _count: null,
        _avg: null,
        _sum: null,
        _min: null,
      } as any)
      prismaMock.inboxFolder.create.mockResolvedValue({
        id: 'folder-1',
        name: 'New Folder',
        color: '#6b7280',
        order: 3,
        tenantId: 'tenant-1',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        _count: { conversations: 0 },
      } as any)

      const result = await service.create(mockRequest, { name: 'New Folder' })

      expect(prismaMock.inboxFolder.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'New Folder',
            order: 3,
            tenantId: 'tenant-1',
          }),
        })
      )
      expect(result.name).toBe('New Folder')
    })

    it('should throw ConflictError for duplicate name', async () => {
      prismaMock.inboxFolder.findFirst.mockResolvedValue({
        id: 'existing',
        name: 'Duplicate',
        color: '#6b7280',
        order: 0,
        tenantId: 'tenant-1',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      } as any)

      await expect(service.create(mockRequest, { name: 'Duplicate' })).rejects.toThrow('already exists')
    })
  })

  describe('delete', () => {
    it('should soft delete folder', async () => {
      prismaMock.inboxFolder.findFirst.mockResolvedValue({
        id: 'folder-1',
        name: 'Test',
        color: '#6b7280',
        order: 0,
        tenantId: 'tenant-1',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      } as any)
      prismaMock.inboxFolder.update.mockResolvedValue({} as any)

      await service.delete(mockRequest, 'folder-1')

      expect(prismaMock.inboxFolder.update).toHaveBeenCalledWith({
        where: { id: 'folder-1' },
        data: { deletedAt: expect.any(Date) },
      })
    })

    it('should throw NotFoundError for missing folder', async () => {
      prismaMock.inboxFolder.findFirst.mockResolvedValue(null)

      await expect(service.delete(mockRequest, 'missing')).rejects.toThrow('not found')
    })
  })

  describe('addConversations', () => {
    it('should add conversations to folder', async () => {
      prismaMock.inboxFolder.findFirst.mockResolvedValue({
        id: 'folder-1',
        name: 'Test',
        color: '#6b7280',
        order: 0,
        tenantId: 'tenant-1',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      } as any)
      prismaMock.conversation.findMany.mockResolvedValue([{ id: 'conv-1' } as any, { id: 'conv-2' } as any])
      prismaMock.conversationFolder.findMany.mockResolvedValue([
        { conversationId: 'conv-1', folderId: 'folder-1', addedBy: 'user-1', addedAt: new Date() } as any, // already in folder
      ])
      prismaMock.conversationFolder.createMany.mockResolvedValue({ count: 1 })

      const result = await service.addConversations(mockRequest, 'folder-1', ['conv-1', 'conv-2'])

      expect(result.added).toBe(1)
      expect(result.alreadyInFolder).toBe(1)
    })
  })

  describe('reorder', () => {
    it('should update order for all folders', async () => {
      prismaMock.inboxFolder.findMany
        .mockResolvedValueOnce([{ id: 'folder-1' } as any, { id: 'folder-2' } as any])
        .mockResolvedValueOnce([
          {
            id: 'folder-2',
            name: 'Folder 2',
            color: '#6b7280',
            order: 0,
            tenantId: 'tenant-1',
            createdBy: 'user-1',
            createdAt: new Date(),
            updatedAt: new Date(),
            deletedAt: null,
            _count: { conversations: 0 },
          } as any,
          {
            id: 'folder-1',
            name: 'Folder 1',
            color: '#6b7280',
            order: 1,
            tenantId: 'tenant-1',
            createdBy: 'user-1',
            createdAt: new Date(),
            updatedAt: new Date(),
            deletedAt: null,
            _count: { conversations: 0 },
          } as any,
        ])
      prismaMock.$transaction.mockResolvedValue([{} as any, {} as any])

      await service.reorder(mockRequest, ['folder-2', 'folder-1'])

      expect(prismaMock.$transaction).toHaveBeenCalled()
    })
  })

  describe('Smart Folders', () => {
    describe('create', () => {
      it('should create smart folder with filter criteria', async () => {
        prismaMock.inboxFolder.findFirst.mockResolvedValue(null) // no duplicate
        prismaMock.inboxFolder.aggregate.mockResolvedValue({
          _max: { order: 0 },
          _count: null,
          _avg: null,
          _sum: null,
          _min: null,
        } as any)

        const filterCriteria = {
          combinator: 'and' as const,
          rules: [{ field: 'status', operator: '=', value: 'open' }],
        }

        prismaMock.inboxFolder.create.mockResolvedValue({
          id: 'folder-1',
          name: 'Open Conversations',
          color: '#6b7280',
          order: 1,
          type: 'smart',
          filterCriteria: filterCriteria as any,
          contactGroupId: null,
          tenantId: 'tenant-1',
          createdBy: 'user-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          _count: { conversations: 0 },
        } as any)

        const result = await service.create(mockRequest, {
          name: 'Open Conversations',
          type: 'smart',
          filterCriteria,
        })

        expect(result.type).toBe('smart')
        expect(result.filterCriteria).toEqual(filterCriteria)
        expect(prismaMock.inboxFolder.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              type: 'smart',
              filterCriteria: filterCriteria,
            }),
          })
        )
      })

      it('should create smart folder with contactGroupId', async () => {
        prismaMock.inboxFolder.findFirst.mockResolvedValue(null) // no duplicate
        prismaMock.inboxFolder.aggregate.mockResolvedValue({
          _max: { order: 0 },
          _count: null,
          _avg: null,
          _sum: null,
          _min: null,
        } as any)

        prismaMock.inboxFolder.create.mockResolvedValue({
          id: 'folder-1',
          name: 'VIP Customers',
          color: '#6b7280',
          order: 1,
          type: 'smart',
          filterCriteria: null,
          contactGroupId: 'group-1',
          tenantId: 'tenant-1',
          createdBy: 'user-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          _count: { conversations: 0 },
        } as any)

        const result = await service.create(mockRequest, {
          name: 'VIP Customers',
          type: 'smart',
          contactGroupId: 'group-1',
        })

        expect(result.type).toBe('smart')
        expect(result.contactGroupId).toBe('group-1')
      })

      it('should throw BadRequestError for smart folder without filterCriteria or contactGroupId', async () => {
        prismaMock.inboxFolder.findFirst.mockResolvedValue(null)

        await expect(
          service.create(mockRequest, {
            name: 'Invalid Smart Folder',
            type: 'smart',
          })
        ).rejects.toThrow('Smart folders require either filterCriteria or contactGroupId')
      })

      it('should default type to manual when not specified', async () => {
        prismaMock.inboxFolder.findFirst.mockResolvedValue(null)
        prismaMock.inboxFolder.aggregate.mockResolvedValue({
          _max: { order: 0 },
          _count: null,
          _avg: null,
          _sum: null,
          _min: null,
        } as any)

        prismaMock.inboxFolder.create.mockResolvedValue({
          id: 'folder-1',
          name: 'Regular Folder',
          color: '#6b7280',
          order: 1,
          type: 'manual',
          filterCriteria: null,
          contactGroupId: null,
          tenantId: 'tenant-1',
          createdBy: 'user-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          _count: { conversations: 0 },
        } as any)

        const result = await service.create(mockRequest, {
          name: 'Regular Folder',
        })

        expect(result.type).toBe('manual')
        expect(prismaMock.inboxFolder.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              type: 'manual',
            }),
          })
        )
      })
    })

    describe('update', () => {
      it('should allow updating filter criteria on smart folder', async () => {
        const existingFolder = {
          id: 'folder-1',
          type: 'smart',
          filterCriteria: { combinator: 'and', rules: [] },
          name: 'Smart Folder',
          color: '#6b7280',
          order: 0,
          contactGroupId: null,
          tenantId: 'tenant-1',
          createdBy: 'user-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        }

        prismaMock.inboxFolder.findFirst.mockResolvedValue(existingFolder as any)

        const newCriteria = {
          combinator: 'and' as const,
          rules: [{ field: 'status', operator: '=', value: 'closed' }],
        }

        prismaMock.inboxFolder.update.mockResolvedValue({
          ...existingFolder,
          filterCriteria: newCriteria as any,
          _count: { conversations: 0 },
        } as any)

        const result = await service.update(mockRequest, 'folder-1', {
          filterCriteria: newCriteria,
        })

        expect(prismaMock.inboxFolder.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              filterCriteria: newCriteria,
            }),
          })
        )
      })

      it('should allow updating name and color on smart folder', async () => {
        const existingFolder = {
          id: 'folder-1',
          type: 'smart',
          filterCriteria: { combinator: 'and', rules: [{ field: 'status', operator: '=', value: 'open' }] },
          name: 'Old Name',
          color: '#6b7280',
          order: 0,
          contactGroupId: null,
          tenantId: 'tenant-1',
          createdBy: 'user-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        }

        // First call: fetch existing folder
        // Second call: check for duplicate name (should return null - no duplicate)
        prismaMock.inboxFolder.findFirst.mockResolvedValueOnce(existingFolder as any).mockResolvedValueOnce(null)

        prismaMock.inboxFolder.update.mockResolvedValue({
          ...existingFolder,
          name: 'New Name',
          color: '#ef4444',
          _count: { conversations: 0 },
        } as any)

        const result = await service.update(mockRequest, 'folder-1', {
          name: 'New Name',
          color: '#ef4444',
        })

        expect(prismaMock.inboxFolder.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              name: 'New Name',
              color: '#ef4444',
            }),
          })
        )
      })
    })

    describe('getTemplates', () => {
      it('should return array of templates', () => {
        const templates = service.getTemplates()

        expect(Array.isArray(templates)).toBe(true)
        expect(templates.length).toBeGreaterThan(0)

        templates.forEach((template) => {
          expect(template).toHaveProperty('id')
          expect(template).toHaveProperty('name')
          expect(template).toHaveProperty('description')
          expect(template).toHaveProperty('category')
          expect(template).toHaveProperty('icon')
          expect(template).toHaveProperty('filterCriteria')
          expect(template.filterCriteria).toHaveProperty('combinator')
          expect(template.filterCriteria).toHaveProperty('rules')
        })
      })

      it('should include "unassigned-open" template', () => {
        const templates = service.getTemplates()
        const unassignedOpen = templates.find((t) => t.id === 'unassigned-open')

        expect(unassignedOpen).toBeDefined()
        expect(unassignedOpen?.name).toBe('Unassigned & Open')
        expect(unassignedOpen?.filterCriteria.rules).toHaveLength(2)
      })

      it('should include "needs-response" template', () => {
        const templates = service.getTemplates()
        const needsResponse = templates.find((t) => t.id === 'needs-response')

        expect(needsResponse).toBeDefined()
        expect(needsResponse?.name).toBe('Needs Response')
        expect(needsResponse?.filterCriteria.combinator).toBe('and')
      })

      it('should include templates requiring configuration', () => {
        const templates = service.getTemplates()
        const fromContactGroup = templates.find((t) => t.id === 'from-contact-group')

        expect(fromContactGroup).toBeDefined()
        expect(fromContactGroup?.requiresConfiguration).toBeDefined()
        expect(fromContactGroup?.requiresConfiguration).toHaveLength(1)
        expect(fromContactGroup?.requiresConfiguration![0].field).toBe('contact.groupMemberships.groupId')
      })
    })
  })
})
