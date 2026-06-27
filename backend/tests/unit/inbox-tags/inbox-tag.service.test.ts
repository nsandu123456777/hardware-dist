import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'
import { PrismaClient } from '../../../src/generated/prisma/client.js'
import { InboxTagService } from '../../../src/modules/inbox-tags/inbox-tag.service'

vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

import { prisma } from '../../../src/config/index.js'

const prismaMock = prisma as unknown as DeepMockProxy<PrismaClient>

describe('InboxTagService', () => {
  let service: InboxTagService
  let mockRequest: any

  beforeEach(() => {
    mockReset(prismaMock)
    service = new InboxTagService()
    mockRequest = {
      tenant: { id: 'tenant-1' },
      user: { userId: 'user-1' },
    }
  })

  describe('list', () => {
    it('should return tags for tenant with counts', async () => {
      prismaMock.inboxTag.findMany.mockResolvedValue([
        {
          id: 'tag-1',
          name: 'Urgent',
          color: '#ef4444',
          order: 0,
          tenantId: 'tenant-1',
          createdBy: 'user-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          _count: { conversations: 3 },
        } as any,
      ])

      const result = await service.list(mockRequest, { includeCount: true })

      expect(prismaMock.inboxTag.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId: 'tenant-1', deletedAt: null },
        })
      )
      expect(result.tags).toHaveLength(1)
      expect(result.tags[0].conversationCount).toBe(3)
    })

    it('should respect tenant isolation', async () => {
      prismaMock.inboxTag.findMany.mockResolvedValue([])

      await service.list(mockRequest, { includeCount: true })

      expect(prismaMock.inboxTag.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenantId: 'tenant-1' }),
        })
      )
    })
  })

  describe('create', () => {
    it('should create tag with color', async () => {
      prismaMock.inboxTag.findFirst.mockResolvedValue(null)
      prismaMock.inboxTag.aggregate.mockResolvedValue({
        _max: { order: 0 },
        _count: null,
        _avg: null,
        _sum: null,
        _min: null,
      } as any)
      prismaMock.inboxTag.create.mockResolvedValue({
        id: 'tag-1',
        name: 'VIP',
        color: '#eab308',
        order: 1,
        tenantId: 'tenant-1',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        _count: { conversations: 0 },
      } as any)

      const result = await service.create(mockRequest, { name: 'VIP', color: '#eab308' })

      expect(prismaMock.inboxTag.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'VIP',
            color: '#eab308',
            order: 1,
            tenantId: 'tenant-1',
          }),
        })
      )
      expect(result.color).toBe('#eab308')
    })

    it('should throw ConflictError for duplicate name', async () => {
      prismaMock.inboxTag.findFirst.mockResolvedValue({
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
    it('should soft delete tag', async () => {
      prismaMock.inboxTag.findFirst.mockResolvedValue({
        id: 'tag-1',
        name: 'Test',
        color: '#6b7280',
        order: 0,
        tenantId: 'tenant-1',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      } as any)
      prismaMock.inboxTag.update.mockResolvedValue({} as any)

      await service.delete(mockRequest, 'tag-1')

      expect(prismaMock.inboxTag.update).toHaveBeenCalledWith({
        where: { id: 'tag-1' },
        data: { deletedAt: expect.any(Date) },
      })
    })

    it('should throw NotFoundError for missing tag', async () => {
      prismaMock.inboxTag.findFirst.mockResolvedValue(null)

      await expect(service.delete(mockRequest, 'missing')).rejects.toThrow('not found')
    })
  })

  describe('setConversationTags', () => {
    it('should replace all tags on conversation', async () => {
      prismaMock.conversation.findFirst.mockResolvedValue({
        id: 'conv-1',
        tenantId: 'tenant-1',
      } as any)
      prismaMock.inboxTag.findMany.mockResolvedValue([
        {
          id: 'tag-1',
          name: 'Tag 1',
          color: '#6b7280',
          order: 0,
          tenantId: 'tenant-1',
          createdBy: 'user-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        } as any,
        {
          id: 'tag-2',
          name: 'Tag 2',
          color: '#6b7280',
          order: 1,
          tenantId: 'tenant-1',
          createdBy: 'user-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        } as any,
      ])
      prismaMock.$transaction.mockImplementation(async (callback: any) => {
        return await callback(prismaMock)
      })
      prismaMock.conversationTag.deleteMany.mockResolvedValue({ count: 0 })
      prismaMock.conversationTag.createMany.mockResolvedValue({ count: 2 })
      prismaMock.conversationTag.findMany.mockResolvedValue([])

      await service.setConversationTags(mockRequest, 'conv-1', ['tag-1', 'tag-2'])

      expect(prismaMock.$transaction).toHaveBeenCalled()
    })

    it('should enforce max 10 tags per conversation', async () => {
      const tooManyTags = Array.from({ length: 11 }, (_, i) => `tag-${i}`)

      await expect(service.setConversationTags(mockRequest, 'conv-1', tooManyTags)).rejects.toThrow('Maximum 10 tags')
    })

    it('should allow empty tag array (remove all tags)', async () => {
      prismaMock.conversation.findFirst.mockResolvedValue({
        id: 'conv-1',
        tenantId: 'tenant-1',
      } as any)
      prismaMock.$transaction.mockImplementation(async (callback: any) => {
        return await callback(prismaMock)
      })
      prismaMock.conversationTag.deleteMany.mockResolvedValue({ count: 2 })
      prismaMock.conversationTag.findMany.mockResolvedValue([])

      await service.setConversationTags(mockRequest, 'conv-1', [])

      expect(prismaMock.conversationTag.deleteMany).toHaveBeenCalledWith({
        where: { conversationId: 'conv-1' },
      })
    })
  })

  describe('reorder', () => {
    it('should update order for all tags', async () => {
      prismaMock.inboxTag.findMany
        .mockResolvedValueOnce([{ id: 'tag-1' } as any, { id: 'tag-2' } as any])
        .mockResolvedValueOnce([
          {
            id: 'tag-2',
            name: 'Tag 2',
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
            id: 'tag-1',
            name: 'Tag 1',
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

      await service.reorder(mockRequest, ['tag-2', 'tag-1'])

      expect(prismaMock.$transaction).toHaveBeenCalled()
    })
  })
})
