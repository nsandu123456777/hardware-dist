import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock dependencies - hoisted to top
vi.mock('../../../src/modules/team-channels/team-channel.service.js', () => ({
  teamChannelService: {
    editMessage: vi.fn(),
  },
}))

// Import after declaring mocks
import { TeamChannelController } from '../../../src/modules/team-channels/team-channel.controller.js'
import { teamChannelService } from '../../../src/modules/team-channels/team-channel.service.js'

// Valid UUIDs for testing
const CHANNEL_ID = '11111111-1111-1111-1111-111111111111'
const MESSAGE_ID = '22222222-2222-2222-2222-222222222222'

describe('TeamChannelController - Message Edit', () => {
  let controller: TeamChannelController

  beforeEach(() => {
    vi.clearAllMocks()
    controller = new TeamChannelController()
  })

  describe('editMessage', () => {
    it('should return 200 with edited message', async () => {
      const mockEditedMessage = {
        id: MESSAGE_ID,
        channelId: CHANNEL_ID,
        senderId: 'user-1',
        content: 'edited content',
        attachments: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        editedAt: new Date(),
        deletedAt: null,
        canEdit: true,
        isMine: true,
        sender: {
          id: 'user-1',
          name: 'John Doe',
          avatarUrl: null,
        },
      }

      vi.mocked(teamChannelService.editMessage).mockResolvedValue(mockEditedMessage)

      const mockRequest = {
        tenantId: 'tenant-1',
        userId: 'user-1',
        params: { channelId: CHANNEL_ID, messageId: MESSAGE_ID },
        body: { content: 'edited content' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.editMessage(mockRequest as any, mockReply as any)

      expect(teamChannelService.editMessage).toHaveBeenCalledWith('tenant-1', 'user-1', MESSAGE_ID, 'edited content')
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: { message: mockEditedMessage },
      })
    })

    it('should return 400 when edit window expired', async () => {
      vi.mocked(teamChannelService.editMessage).mockRejectedValue(new Error('Edit window expired (15 minutes)'))

      const mockRequest = {
        tenantId: 'tenant-1',
        userId: 'user-1',
        params: { channelId: CHANNEL_ID, messageId: MESSAGE_ID },
        body: { content: 'edited' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.editMessage(mockRequest as any, mockReply as any)

      expect(mockReply.status).toHaveBeenCalledWith(400)
    })

    it('should return 403 when not message sender', async () => {
      vi.mocked(teamChannelService.editMessage).mockRejectedValue(new Error('Only the sender can edit this message'))

      const mockRequest = {
        tenantId: 'tenant-1',
        userId: 'user-1',
        params: { channelId: CHANNEL_ID, messageId: MESSAGE_ID },
        body: { content: 'edited' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.editMessage(mockRequest as any, mockReply as any)

      expect(mockReply.status).toHaveBeenCalledWith(403)
    })

    it('should return 400 when trying to edit deleted message', async () => {
      vi.mocked(teamChannelService.editMessage).mockRejectedValue(new Error('Cannot edit deleted message'))

      const mockRequest = {
        tenantId: 'tenant-1',
        userId: 'user-1',
        params: { channelId: CHANNEL_ID, messageId: MESSAGE_ID },
        body: { content: 'edited' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.editMessage(mockRequest as any, mockReply as any)

      expect(mockReply.status).toHaveBeenCalledWith(400)
    })

    it('should return 404 when message not found', async () => {
      vi.mocked(teamChannelService.editMessage).mockRejectedValue(new Error('Message not found'))

      const mockRequest = {
        tenantId: 'tenant-1',
        userId: 'user-1',
        params: { channelId: CHANNEL_ID, messageId: MESSAGE_ID },
        body: { content: 'edited' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.editMessage(mockRequest as any, mockReply as any)

      expect(mockReply.status).toHaveBeenCalledWith(404)
    })

    it('should return 400 when content is empty', async () => {
      const mockRequest = {
        tenantId: 'tenant-1',
        userId: 'user-1',
        params: { channelId: CHANNEL_ID, messageId: MESSAGE_ID },
        body: { content: '  ' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.editMessage(mockRequest as any, mockReply as any)

      expect(mockReply.status).toHaveBeenCalledWith(400)
      expect(teamChannelService.editMessage).not.toHaveBeenCalled()
    })
  })
})
