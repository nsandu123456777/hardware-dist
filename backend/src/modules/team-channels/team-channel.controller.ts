/**
 * Team Channel Controller
 *
 * HTTP handlers for team channel operations.
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { teamChannelService } from './team-channel.service.js'
import {
  createChannelSchema,
  updateChannelSchema,
  channelIdParamsSchema,
  memberIdParamsSchema,
  messageIdParamsSchema,
  addMembersSchema,
  updateMemberRoleSchema,
  updateNotificationPrefSchema,
  sendMessageSchema,
  getMessagesQuerySchema,
} from './team-channel.schema.js'
import { success, created, badRequest, notFound, forbidden } from '../../utils/response.js'

export class TeamChannelController {
  // ============ Channel CRUD ============

  async createChannel(request: FastifyRequest<{ Body: Record<string, unknown> }>, reply: FastifyReply) {
    const parseResult = createChannelSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    try {
      const channel = await teamChannelService.createChannel(request.tenantId!, request.userId!, parseResult.data)
      return created(reply, { channel })
    } catch (error: any) {
      return badRequest(reply, error.message)
    }
  }

  async listChannels(request: FastifyRequest, reply: FastifyReply) {
    const channels = await teamChannelService.listChannels(request.tenantId!, request.userId!)
    return success(reply, { channels })
  }

  async getChannel(request: FastifyRequest<{ Params: { channelId: string } }>, reply: FastifyReply) {
    const parseResult = channelIdParamsSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid channel ID')
    }

    try {
      const channel = await teamChannelService.getChannel(request.tenantId!, request.userId!, request.params.channelId)
      return success(reply, { channel })
    } catch (error: any) {
      if (error.message.includes('Access denied')) {
        return forbidden(reply, error.message)
      }
      return notFound(reply, error.message)
    }
  }

  async updateChannel(
    request: FastifyRequest<{ Params: { channelId: string }; Body: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const paramsResult = channelIdParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid channel ID')
    }

    const bodyResult = updateChannelSchema.safeParse(request.body)
    if (!bodyResult.success) {
      return badRequest(reply, 'Validation failed', bodyResult.error.format())
    }

    try {
      const channel = await teamChannelService.updateChannel(
        request.tenantId!,
        request.userId!,
        request.params.channelId,
        bodyResult.data
      )
      return success(reply, { channel })
    } catch (error: any) {
      if (error.message.includes('permission')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async deleteChannel(request: FastifyRequest<{ Params: { channelId: string } }>, reply: FastifyReply) {
    try {
      await teamChannelService.deleteChannel(request.tenantId!, request.userId!, request.params.channelId)
      return success(reply, { message: 'Channel deleted' })
    } catch (error: any) {
      if (error.message.includes('permission')) {
        return forbidden(reply, error.message)
      }
      return notFound(reply, error.message)
    }
  }

  // ============ Membership ============

  async addMembers(
    request: FastifyRequest<{ Params: { channelId: string }; Body: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const bodyResult = addMembersSchema.safeParse(request.body)
    if (!bodyResult.success) {
      return badRequest(reply, 'Validation failed', bodyResult.error.format())
    }

    try {
      const channel = await teamChannelService.addMembers(
        request.tenantId!,
        request.userId!,
        request.params.channelId,
        bodyResult.data.userIds
      )
      return success(reply, { channel })
    } catch (error: any) {
      if (error.message.includes('permission')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async removeMember(request: FastifyRequest<{ Params: { channelId: string; userId: string } }>, reply: FastifyReply) {
    const paramsResult = memberIdParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    try {
      await teamChannelService.removeMember(
        request.tenantId!,
        request.userId!,
        request.params.channelId,
        request.params.userId
      )
      return success(reply, { message: 'Member removed' })
    } catch (error: any) {
      if (error.message.includes('permission') || error.message.includes('Cannot remove')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async joinChannel(request: FastifyRequest<{ Params: { channelId: string } }>, reply: FastifyReply) {
    try {
      const channel = await teamChannelService.joinPublicChannel(
        request.tenantId!,
        request.userId!,
        request.params.channelId
      )
      return success(reply, { channel })
    } catch (error: any) {
      return badRequest(reply, error.message)
    }
  }

  async leaveChannel(request: FastifyRequest<{ Params: { channelId: string } }>, reply: FastifyReply) {
    try {
      await teamChannelService.leaveChannel(request.tenantId!, request.userId!, request.params.channelId)
      return success(reply, { message: 'Left channel' })
    } catch (error: any) {
      return badRequest(reply, error.message)
    }
  }

  async updateMemberRole(
    request: FastifyRequest<{ Params: { channelId: string; userId: string }; Body: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const paramsResult = memberIdParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const bodyResult = updateMemberRoleSchema.safeParse(request.body)
    if (!bodyResult.success) {
      return badRequest(reply, 'Validation failed', bodyResult.error.format())
    }

    try {
      await teamChannelService.updateMemberRole(
        request.tenantId!,
        request.userId!,
        request.params.channelId,
        request.params.userId,
        bodyResult.data.role
      )
      return success(reply, { message: 'Role updated' })
    } catch (error: any) {
      if (error.message.includes('permission')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async updateNotificationPref(
    request: FastifyRequest<{ Params: { channelId: string }; Body: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const bodyResult = updateNotificationPrefSchema.safeParse(request.body)
    if (!bodyResult.success) {
      return badRequest(reply, 'Validation failed', bodyResult.error.format())
    }

    try {
      await teamChannelService.updateNotificationPref(
        request.tenantId!,
        request.userId!,
        request.params.channelId,
        bodyResult.data.notificationPref
      )
      return success(reply, { message: 'Notification preference updated' })
    } catch (error: any) {
      return badRequest(reply, error.message)
    }
  }

  async markAsRead(request: FastifyRequest<{ Params: { channelId: string } }>, reply: FastifyReply) {
    try {
      await teamChannelService.markAsRead(request.tenantId!, request.userId!, request.params.channelId)
      return success(reply, { message: 'Marked as read' })
    } catch (error: any) {
      return badRequest(reply, error.message)
    }
  }

  // ============ Messages ============

  async getMessages(
    request: FastifyRequest<{ Params: { channelId: string }; Querystring: Record<string, string> }>,
    reply: FastifyReply
  ) {
    const queryResult = getMessagesQuerySchema.safeParse(request.query)

    try {
      const messages = await teamChannelService.getMessages(
        request.tenantId!,
        request.userId!,
        request.params.channelId,
        queryResult.success ? queryResult.data : {}
      )
      return success(reply, { messages })
    } catch (error: any) {
      if (error.message.includes('Access denied')) {
        return forbidden(reply, error.message)
      }
      return notFound(reply, error.message)
    }
  }

  async sendMessage(
    request: FastifyRequest<{ Params: { channelId: string }; Body: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const bodyResult = sendMessageSchema.safeParse(request.body)
    if (!bodyResult.success) {
      return badRequest(reply, 'Validation failed', bodyResult.error.format())
    }

    try {
      const message = await teamChannelService.sendMessage(
        request.tenantId!,
        request.userId!,
        request.params.channelId,
        bodyResult.data
      )
      return created(reply, { message })
    } catch (error: any) {
      return badRequest(reply, error.message)
    }
  }

  async deleteMessage(
    request: FastifyRequest<{ Params: { channelId: string; messageId: string } }>,
    reply: FastifyReply
  ) {
    const paramsResult = messageIdParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    try {
      await teamChannelService.deleteMessage(request.tenantId!, request.userId!, request.params.messageId)
      return success(reply, { message: 'Message deleted' })
    } catch (error: any) {
      if (error.message.includes('Cannot delete')) {
        return forbidden(reply, error.message)
      }
      return notFound(reply, error.message)
    }
  }

  /**
   * PUT /team-channels/:channelId/messages/:messageId
   * Edit a message in a channel
   */
  async editMessage(
    request: FastifyRequest<{
      Params: { channelId: string; messageId: string }
      Body: { content: string }
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = messageIdParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const { content } = request.body

    if (!content?.trim()) {
      return badRequest(reply, 'Content is required')
    }

    try {
      const message = await teamChannelService.editMessage(
        request.tenantId!,
        request.userId!,
        request.params.messageId,
        content
      )
      return success(reply, { message })
    } catch (error: any) {
      if (error.message === 'Edit window expired (15 minutes)') {
        return badRequest(reply, error.message)
      }
      if (error.message === 'Only the sender can edit this message') {
        return forbidden(reply, error.message)
      }
      if (error.message === 'Cannot edit deleted message') {
        return badRequest(reply, error.message)
      }
      return notFound(reply, 'Message not found')
    }
  }
}

export const teamChannelController = new TeamChannelController()
