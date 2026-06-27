import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'
import { PrismaClient } from '../../../src/generated/prisma/client.js'
import { InboxService } from '../../../src/modules/inbox/inbox.service'

vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

vi.mock('../../../src/modules/inbox/email-bridge.service.js', () => ({
  inboxEmailBridge: {
    sendEmail: vi.fn(),
  },
}))

vi.mock('../../../src/modules/chatwoot/chatwoot.api.service.js', () => ({
  chatwootApiService: {
    sendReply: vi.fn(),
    syncConversationStatus: vi.fn(),
  },
}))

vi.mock('../../../src/services/websocket.service.js', () => ({
  emitToUser: vi.fn(),
  emitToConversation: vi.fn(),
  emitToTenant: vi.fn(),
}))

vi.mock('../../../src/modules/notifications/notifications.service.js', () => ({
  notificationsService: {
    notifyConversationAssigned: vi.fn(),
  },
}))

import { prisma } from '../../../src/config/index.js'

const prismaMock = prisma as unknown as DeepMockProxy<PrismaClient>

describe('InboxService - Filtering', () => {
  let service: InboxService
  const tenantId = 'tenant-1'
  const userId = 'user-1'

  beforeEach(() => {
    mockReset(prismaMock)
    service = new InboxService()
  })

  describe('listConversations with folderId', () => {
    it('should filter by folder membership', async () => {
      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await service.listConversations(tenantId, userId, { folderId: 'folder-1' })

      expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              expect.objectContaining({
                folders: { some: { folderId: 'folder-1' } },
              }),
            ]),
          }),
        })
      )
    })

    it('should combine folder filter with status filter', async () => {
      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await service.listConversations(tenantId, userId, {
        folderId: 'folder-1',
        status: 'open',
      })

      expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              expect.objectContaining({
                status: 'open',
                folders: { some: { folderId: 'folder-1' } },
              }),
            ]),
          }),
        })
      )
    })
  })

  describe('listConversations with tagId', () => {
    it('should filter by tag membership', async () => {
      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await service.listConversations(tenantId, userId, { tagId: 'tag-1' })

      expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              expect.objectContaining({
                tags: { some: { tagId: 'tag-1' } },
              }),
            ]),
          }),
        })
      )
    })

    it('should combine tag filter with assignment filter', async () => {
      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await service.listConversations(tenantId, userId, {
        tagId: 'tag-1',
        assignment: 'mine',
      })

      expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              expect.objectContaining({
                assignedTo: userId,
                tags: { some: { tagId: 'tag-1' } },
              }),
            ]),
          }),
        })
      )
    })
  })

  describe('listConversations with multiple tagIds', () => {
    it('should filter by all specified tags (AND logic)', async () => {
      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await service.listConversations(tenantId, userId, { tagIds: ['tag-1', 'tag-2'] })

      expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              expect.objectContaining({
                AND: expect.arrayContaining([
                  { tags: { some: { tagId: 'tag-1' } } },
                  { tags: { some: { tagId: 'tag-2' } } },
                ]),
              }),
            ]),
          }),
        })
      )
    })

    it('should enforce AND logic for 3+ tags', async () => {
      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await service.listConversations(tenantId, userId, {
        tagIds: ['tag-1', 'tag-2', 'tag-3'],
      })

      expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              expect.objectContaining({
                AND: expect.arrayContaining([
                  { tags: { some: { tagId: 'tag-1' } } },
                  { tags: { some: { tagId: 'tag-2' } } },
                  { tags: { some: { tagId: 'tag-3' } } },
                ]),
              }),
            ]),
          }),
        })
      )
    })
  })

  describe('listConversations with no filters', () => {
    it('should return all conversations for tenant', async () => {
      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await service.listConversations(tenantId, userId, {})

      expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              expect.objectContaining({
                tenantId,
              }),
            ]),
          }),
        })
      )
    })
  })
})
