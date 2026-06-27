import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PrismaClient } from '../../../src/generated/prisma/client.js'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'

// Mock prisma module
vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

// Mock websocket service
vi.mock('../../../src/services/websocket.service.js', () => ({
  emitToChannel: vi.fn(),
  emitToUser: vi.fn(),
}))

// Mock logger
vi.mock('../../../src/utils/logger.js', () => ({
  logger: {
    info: vi.fn(),
    debug: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  },
}))

import { TeamChannelService } from '../../../src/modules/team-channels/team-channel.service.js'
import { prisma } from '../../../src/config/index.js'
import { emitToChannel, emitToUser } from '../../../src/services/websocket.service.js'

const mockPrisma = prisma as unknown as DeepMockProxy<PrismaClient>

describe('TeamChannelService', () => {
  let service: TeamChannelService

  const tenantId = 'tenant-1'
  const userId = 'user-1'
  const channelId = 'channel-1'

  beforeEach(() => {
    mockReset(mockPrisma)
    vi.clearAllMocks()
    service = new TeamChannelService()
  })

  describe('createChannel', () => {
    it('creates a public channel with owner as member', async () => {
      // Mock no existing channels (triggers #general auto-create)
      mockPrisma.teamChannel.count.mockResolvedValue(1)
      mockPrisma.teamChannel.findUnique.mockResolvedValue(null)

      const mockChannel = {
        id: channelId,
        tenantId,
        name: 'engineering',
        description: 'Engineering team',
        isPrivate: false,
        ownerId: userId,
        createdAt: new Date(),
        updatedAt: new Date(),
        members: [
          {
            id: 'member-1',
            channelId,
            userId,
            role: 'owner',
            notificationPref: 'all',
            joinedAt: new Date(),
            user: {
              id: userId,
              firstName: 'John',
              lastName: 'Doe',
              email: 'john@example.com',
              avatar: null,
            },
          },
        ],
        owner: {
          id: userId,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
        },
      }

      mockPrisma.teamChannel.create.mockResolvedValue(mockChannel as any)

      const result = await service.createChannel(tenantId, userId, {
        name: 'engineering',
        description: 'Engineering team',
      })

      expect(result.name).toBe('engineering')
      expect(result.isPrivate).toBe(false)
      expect(result.ownerId).toBe(userId)
      expect(result.members).toHaveLength(1)
      expect(result.members![0].role).toBe('owner')
    })

    it('normalizes channel name to lowercase with hyphens', async () => {
      mockPrisma.teamChannel.count.mockResolvedValue(1)
      mockPrisma.teamChannel.findUnique.mockResolvedValue(null)
      mockPrisma.teamChannel.create.mockResolvedValue({
        id: channelId,
        tenantId,
        name: 'my-channel',
        description: null,
        isPrivate: false,
        ownerId: userId,
        createdAt: new Date(),
        updatedAt: new Date(),
        members: [],
        owner: { id: userId, firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
      } as any)

      await service.createChannel(tenantId, userId, { name: 'My Channel' })

      expect(mockPrisma.teamChannel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'my-channel',
          }),
        })
      )
    })

    it('throws error when channel limit reached', async () => {
      mockPrisma.teamChannel.count.mockResolvedValue(25) // Max limit

      await expect(service.createChannel(tenantId, userId, { name: 'new-channel' })).rejects.toThrow(
        'Channel limit reached'
      )
    })

    it('throws error when channel name already exists', async () => {
      mockPrisma.teamChannel.count.mockResolvedValue(1)
      mockPrisma.teamChannel.findUnique.mockResolvedValue({ id: 'existing' } as any)

      await expect(service.createChannel(tenantId, userId, { name: 'existing' })).rejects.toThrow('already exists')
    })
  })

  describe('listChannels', () => {
    it('returns public channels and private channels user is member of', async () => {
      const mockChannels = [
        {
          id: 'channel-1',
          tenantId,
          name: 'general',
          description: null,
          channelType: 'public',
          ownerId: userId,
          createdAt: new Date(),
          updatedAt: new Date(),
          members: [],
          owner: { id: userId, firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
          _count: { messages: 10, members: 5 },
        },
        {
          id: 'channel-2',
          tenantId,
          name: 'private-team',
          description: null,
          channelType: 'private',
          ownerId: userId,
          createdAt: new Date(),
          updatedAt: new Date(),
          members: [{ userId, joinedAt: new Date() }],
          owner: { id: userId, firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
          _count: { messages: 5, members: 3 },
        },
      ]

      mockPrisma.teamChannel.findMany.mockResolvedValue(mockChannels as any)

      const result = await service.listChannels(tenantId, userId)

      expect(result).toHaveLength(2)
      expect(mockPrisma.teamChannel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId,
            OR: [{ channelType: 'public' }, { members: { some: { userId } } }],
          }),
        })
      )
    })
  })

  describe('getChannel', () => {
    it('returns channel with members for public channel', async () => {
      const mockChannel = {
        id: channelId,
        tenantId,
        name: 'general',
        isPrivate: false,
        ownerId: userId,
        createdAt: new Date(),
        updatedAt: new Date(),
        members: [{ userId: 'other-user', role: 'member', joinedAt: new Date() }],
        owner: { id: userId, firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
        _count: { messages: 10 },
      }

      mockPrisma.teamChannel.findFirst.mockResolvedValue(mockChannel as any)

      const result = await service.getChannel(tenantId, userId, channelId)

      expect(result.name).toBe('general')
      expect(result.isPrivate).toBe(false)
    })

    it('throws error for private channel user is not member of', async () => {
      mockPrisma.teamChannel.findFirst.mockResolvedValue({
        id: channelId,
        tenantId,
        name: 'private',
        isPrivate: true,
        ownerId: 'other-user',
        createdAt: new Date(),
        updatedAt: new Date(),
        members: [{ userId: 'other-user', joinedAt: new Date() }], // User not in list
        owner: { id: 'other-user', firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' },
        _count: { messages: 0 },
      } as any)

      await expect(service.getChannel(tenantId, userId, channelId)).rejects.toThrow('Access denied')
    })
  })

  describe('sendMessage', () => {
    it('creates message and emits to channel', async () => {
      const mockChannel = {
        id: channelId,
        tenantId,
        name: 'general',
        members: [
          { userId, notificationPref: 'all' },
          { userId: 'other-user', notificationPref: 'all' },
        ],
      }

      const mockMessage = {
        id: 'message-1',
        channelId,
        senderId: userId,
        content: 'Hello team!',
        attachments: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        sender: { id: userId, firstName: 'John', lastName: 'Doe', avatar: null },
      }

      mockPrisma.teamChannel.findFirst.mockResolvedValue(mockChannel as any)
      mockPrisma.teamChannelMessage.create.mockResolvedValue(mockMessage as any)
      mockPrisma.notification.createMany.mockResolvedValue({ count: 1 })

      const result = await service.sendMessage(tenantId, userId, channelId, {
        content: 'Hello team!',
      })

      expect(result.content).toBe('Hello team!')
      expect(emitToChannel).toHaveBeenCalledWith(
        channelId,
        'channel_message',
        expect.objectContaining({
          channelId,
          message: expect.objectContaining({ content: 'Hello team!' }),
        })
      )
    })

    it('throws error when user is not member', async () => {
      mockPrisma.teamChannel.findFirst.mockResolvedValue({
        id: channelId,
        tenantId,
        name: 'general',
        isPrivate: true, // Private channel so no auto-join
        members: [{ userId: 'other-user', notificationPref: 'all' }],
      } as any)

      await expect(service.sendMessage(tenantId, userId, channelId, { content: 'Hello' })).rejects.toThrow(
        'Not a member'
      )
    })
  })

  describe('joinPublicChannel', () => {
    it('adds user to public channel', async () => {
      // Mock for initial findFirst (checking public channel)
      mockPrisma.teamChannel.findFirst
        .mockResolvedValueOnce({
          id: channelId,
          tenantId,
          name: 'general',
          description: null,
          isPrivate: false,
          ownerId: 'owner',
          createdAt: new Date(),
          updatedAt: new Date(),
          members: [],
        } as any)
        // Mock for getChannel return after join
        .mockResolvedValueOnce({
          id: channelId,
          tenantId,
          name: 'general',
          description: null,
          isPrivate: false,
          ownerId: 'owner',
          createdAt: new Date(),
          updatedAt: new Date(),
          members: [{ userId, role: 'member', joinedAt: new Date() }],
          owner: { id: 'owner', firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' },
          _count: { messages: 0 },
        } as any)

      mockPrisma.teamChannelMember.create.mockResolvedValue({
        id: 'member-1',
        channelId,
        userId,
        role: 'member',
        joinedAt: new Date(),
      } as any)

      const result = await service.joinPublicChannel(tenantId, userId, channelId)

      expect(emitToChannel).toHaveBeenCalledWith(
        channelId,
        'channel_members_changed',
        expect.objectContaining({ action: 'joined' })
      )
    })

    it('throws error for private channel', async () => {
      mockPrisma.teamChannel.findFirst.mockResolvedValue(null)

      await expect(service.joinPublicChannel(tenantId, userId, channelId)).rejects.toThrow('Public channel not found')
    })

    it('throws error when channel is full', async () => {
      const members = Array(50)
        .fill(null)
        .map((_, i) => ({ userId: `user-${i}` }))

      mockPrisma.teamChannel.findFirst.mockResolvedValue({
        id: channelId,
        tenantId,
        name: 'general',
        isPrivate: false,
        members,
      } as any)

      await expect(service.joinPublicChannel(tenantId, userId, channelId)).rejects.toThrow('Channel is full')
    })
  })

  describe('leaveChannel', () => {
    it('removes user from channel', async () => {
      mockPrisma.teamChannel.findFirst.mockResolvedValue({
        id: channelId,
        tenantId,
        name: 'general',
        description: null,
        isPrivate: false,
        ownerId: 'other-user',
        createdAt: new Date(),
        updatedAt: new Date(),
        members: [{ userId, role: 'member', joinedAt: new Date() }],
        owner: { id: 'other-user', firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' },
        _count: { messages: 0 },
      } as any)

      mockPrisma.teamChannelMember.delete.mockResolvedValue({} as any)

      await service.leaveChannel(tenantId, userId, channelId)

      expect(mockPrisma.teamChannelMember.delete).toHaveBeenCalledWith({
        where: { channelId_userId: { channelId, userId } },
      })
      expect(emitToChannel).toHaveBeenCalledWith(
        channelId,
        'channel_members_changed',
        expect.objectContaining({ action: 'left' })
      )
    })

    it('throws error when owner tries to leave', async () => {
      mockPrisma.teamChannel.findFirst.mockResolvedValue({
        id: channelId,
        tenantId,
        name: 'general',
        description: null,
        isPrivate: false,
        ownerId: userId, // User is owner
        createdAt: new Date(),
        updatedAt: new Date(),
        members: [{ userId, role: 'owner', joinedAt: new Date() }],
        owner: { id: userId, firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
        _count: { messages: 0 },
      } as any)

      await expect(service.leaveChannel(tenantId, userId, channelId)).rejects.toThrow('Owner cannot leave')
    })
  })

  describe('deleteMessage', () => {
    it('soft deletes message by sender', async () => {
      const mockMessage = {
        id: 'message-1',
        channelId,
        senderId: userId,
        channel: { tenantId },
      }

      mockPrisma.teamChannelMessage.findUnique.mockResolvedValue(mockMessage as any)
      mockPrisma.teamChannelMessage.update.mockResolvedValue({} as any)

      await service.deleteMessage(tenantId, userId, 'message-1')

      expect(mockPrisma.teamChannelMessage.update).toHaveBeenCalledWith({
        where: { id: 'message-1' },
        data: { deletedAt: expect.any(Date) },
      })
      expect(emitToChannel).toHaveBeenCalledWith(
        channelId,
        'channel_message_deleted',
        expect.objectContaining({ messageId: 'message-1' })
      )
    })

    it('allows admin to delete any message', async () => {
      const mockMessage = {
        id: 'message-1',
        channelId,
        senderId: 'other-user', // Different user
        channel: { tenantId },
      }

      mockPrisma.teamChannelMessage.findUnique.mockResolvedValue(mockMessage as any)
      mockPrisma.teamChannelMember.findUnique.mockResolvedValue({
        userId,
        role: 'admin',
      } as any)
      mockPrisma.teamChannelMessage.update.mockResolvedValue({} as any)

      await service.deleteMessage(tenantId, userId, 'message-1')

      expect(mockPrisma.teamChannelMessage.update).toHaveBeenCalled()
    })

    it('throws error when non-sender/non-admin tries to delete', async () => {
      const mockMessage = {
        id: 'message-1',
        channelId,
        senderId: 'other-user',
        channel: { tenantId },
      }

      mockPrisma.teamChannelMessage.findUnique.mockResolvedValue(mockMessage as any)
      mockPrisma.teamChannelMember.findUnique.mockResolvedValue({
        userId,
        role: 'member', // Regular member
      } as any)

      await expect(service.deleteMessage(tenantId, userId, 'message-1')).rejects.toThrow('Cannot delete')
    })
  })

  describe('parseMentions (via sendMessage)', () => {
    it('detects @channel mention and creates notifications', async () => {
      const mockChannel = {
        id: channelId,
        tenantId,
        name: 'general',
        members: [
          { userId, notificationPref: 'mentions' },
          { userId: 'user-2', notificationPref: 'mentions' },
          { userId: 'user-3', notificationPref: 'none' },
        ],
      }

      const mockMessage = {
        id: 'message-1',
        channelId,
        senderId: userId,
        content: 'Hey @channel, important update!',
        attachments: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        sender: { id: userId, firstName: 'John', lastName: 'Doe', avatar: null },
      }

      mockPrisma.teamChannel.findFirst.mockResolvedValue(mockChannel as any)
      mockPrisma.teamChannelMessage.create.mockResolvedValue(mockMessage as any)
      mockPrisma.notification.createMany.mockResolvedValue({ count: 1 })

      await service.sendMessage(tenantId, userId, channelId, {
        content: 'Hey @channel, important update!',
      })

      // Wait for async notification creation
      await new Promise((resolve) => setTimeout(resolve, 100))

      expect(mockPrisma.notification.createMany).toHaveBeenCalled()
    })
  })

  describe('editMessage', () => {
    it('should edit own message within 15-minute window', async () => {
      const mockMessage = {
        id: 'message-1',
        channelId,
        senderId: userId,
        content: 'original content',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        editedAt: null,
        attachments: null,
        channel: {
          tenantId,
        },
        sender: {
          id: userId,
          firstName: 'John',
          lastName: 'Doe',
          avatar: null,
        },
      }

      mockPrisma.teamChannelMessage.findUnique.mockResolvedValue(mockMessage as any)
      mockPrisma.teamChannelMessage.update.mockResolvedValue({
        ...mockMessage,
        content: 'edited content',
        updatedAt: new Date(),
        editedAt: new Date(),
      } as any)

      const result = await service.editMessage(tenantId, userId, 'message-1', 'edited content')

      expect(result.content).toBe('edited content')
      expect(result.editedAt).toBeDefined()
      expect(mockPrisma.teamChannelMessage.update).toHaveBeenCalledWith({
        where: { id: 'message-1' },
        data: {
          content: 'edited content',
          editedAt: expect.any(Date),
        },
        include: {
          sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
        },
      })
    })

    it('should reject edit after 15-minute window', async () => {
      const mockMessage = {
        id: 'message-1',
        channelId,
        senderId: userId,
        content: 'old content',
        createdAt: new Date(Date.now() - 20 * 60 * 1000), // 20 minutes ago
        deletedAt: null,
        channel: {
          tenantId,
        },
      }

      mockPrisma.teamChannelMessage.findUnique.mockResolvedValue(mockMessage as any)

      await expect(service.editMessage(tenantId, userId, 'message-1', 'edited')).rejects.toThrow('Edit window expired')
    })

    it('should not allow editing other user message', async () => {
      const mockMessage = {
        id: 'message-1',
        channelId,
        senderId: 'other-user',
        content: 'content',
        createdAt: new Date(),
        deletedAt: null,
        channel: {
          tenantId,
        },
      }

      mockPrisma.teamChannelMessage.findUnique.mockResolvedValue(mockMessage as any)

      await expect(service.editMessage(tenantId, userId, 'message-1', 'edited')).rejects.toThrow(
        'Only the sender can edit'
      )
    })

    it('should not allow editing deleted message', async () => {
      const mockMessage = {
        id: 'message-1',
        channelId,
        senderId: userId,
        content: 'content',
        createdAt: new Date(),
        deletedAt: new Date(),
        channel: {
          tenantId,
        },
      }

      mockPrisma.teamChannelMessage.findUnique.mockResolvedValue(mockMessage as any)

      await expect(service.editMessage(tenantId, userId, 'message-1', 'edited')).rejects.toThrow(
        'Cannot edit deleted message'
      )
    })

    it('should emit WebSocket event on edit', async () => {
      const mockMessage = {
        id: 'message-1',
        channelId,
        senderId: userId,
        content: 'original',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        editedAt: null,
        attachments: null,
        channel: {
          tenantId,
        },
        sender: {
          id: userId,
          firstName: 'John',
          lastName: 'Doe',
          avatar: null,
        },
      }

      mockPrisma.teamChannelMessage.findUnique.mockResolvedValue(mockMessage as any)
      mockPrisma.teamChannelMessage.update.mockResolvedValue({
        ...mockMessage,
        content: 'edited',
        updatedAt: new Date(),
        editedAt: new Date(),
      } as any)

      await service.editMessage(tenantId, userId, 'message-1', 'edited')

      expect(emitToChannel).toHaveBeenCalledWith(
        channelId,
        'channel_message_edited',
        expect.objectContaining({
          channelId,
          message: expect.objectContaining({ content: 'edited' }),
        })
      )
    })

    it('should enforce tenant isolation', async () => {
      const mockMessage = {
        id: 'message-1',
        channelId,
        senderId: userId,
        content: 'content',
        createdAt: new Date(),
        deletedAt: null,
        channel: {
          tenantId: 'tenant-2', // Different tenant
        },
      }

      mockPrisma.teamChannelMessage.findUnique.mockResolvedValue(mockMessage as any)

      await expect(service.editMessage(tenantId, userId, 'message-1', 'edited')).rejects.toThrow('Message not found')
    })
  })
})
