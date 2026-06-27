/**
 * Direct Message Controller
 *
 * HTTP request handlers for direct messages and group chats.
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { directMessageService } from './direct-message.service.js'
import {
  CreateConversationSchema,
  SendMessageSchema,
  EditMessageSchema,
  AddParticipantsSchema,
  GetMessagesQuerySchema,
  ConversationIdParamSchema,
  MessageIdParamSchema,
} from './direct-message.schema.js'
import { success, created, badRequest, notFound, forbidden } from '../../utils/response.js'

export class DirectMessageController {
  // ============ Conversation Handlers ============

  async listConversations(request: FastifyRequest, reply: FastifyReply) {
    const conversations = await directMessageService.listConversations(request.tenantId!, request.userId!)

    return success(reply, { conversations })
  }

  async getConversation(request: FastifyRequest<{ Params: { conversationId: string } }>, reply: FastifyReply) {
    const parseResult = ConversationIdParamSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid conversation ID')
    }

    try {
      const conversation = await directMessageService.getConversation(
        request.tenantId!,
        request.userId!,
        request.params.conversationId
      )

      return success(reply, { conversation })
    } catch (error: any) {
      if (error.message.includes('Access denied')) {
        return forbidden(reply, error.message)
      }
      return notFound(reply, error.message)
    }
  }

  async createConversation(request: FastifyRequest<{ Body: Record<string, unknown> }>, reply: FastifyReply) {
    const parseResult = CreateConversationSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    try {
      const conversation = await directMessageService.createConversation(
        request.tenantId!,
        request.userId!,
        parseResult.data
      )

      return created(reply, { conversation })
    } catch (error: any) {
      return badRequest(reply, error.message)
    }
  }

  async addParticipants(
    request: FastifyRequest<{ Params: { conversationId: string }; Body: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const paramResult = ConversationIdParamSchema.safeParse(request.params)
    if (!paramResult.success) {
      return badRequest(reply, 'Invalid conversation ID')
    }

    const bodyResult = AddParticipantsSchema.safeParse(request.body)
    if (!bodyResult.success) {
      return badRequest(reply, 'Validation failed', bodyResult.error.format())
    }

    try {
      const conversation = await directMessageService.addParticipants(
        request.tenantId!,
        request.userId!,
        request.params.conversationId,
        bodyResult.data.userIds
      )

      return success(reply, { conversation })
    } catch (error: any) {
      if (error.message.includes('Access denied')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async leaveConversation(request: FastifyRequest<{ Params: { conversationId: string } }>, reply: FastifyReply) {
    const parseResult = ConversationIdParamSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid conversation ID')
    }

    try {
      await directMessageService.leaveConversation(request.tenantId!, request.userId!, request.params.conversationId)

      return success(reply, { message: 'Left conversation' })
    } catch (error: any) {
      if (error.message.includes('Access denied')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async markAsRead(request: FastifyRequest<{ Params: { conversationId: string } }>, reply: FastifyReply) {
    const parseResult = ConversationIdParamSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid conversation ID')
    }

    try {
      await directMessageService.markAsRead(request.tenantId!, request.userId!, request.params.conversationId)

      return success(reply, { message: 'Marked as read' })
    } catch (error: any) {
      return badRequest(reply, error.message)
    }
  }

  // ============ Message Handlers ============

  async getMessages(
    request: FastifyRequest<{ Params: { conversationId: string }; Querystring: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const paramResult = ConversationIdParamSchema.safeParse(request.params)
    if (!paramResult.success) {
      return badRequest(reply, 'Invalid conversation ID')
    }

    const queryResult = GetMessagesQuerySchema.safeParse(request.query)
    if (!queryResult.success) {
      return badRequest(reply, 'Invalid query parameters', queryResult.error.format())
    }

    try {
      const messages = await directMessageService.getMessages(
        request.tenantId!,
        request.userId!,
        request.params.conversationId,
        { limit: queryResult.data.limit, before: queryResult.data.before }
      )

      return success(reply, { messages })
    } catch (error: any) {
      if (error.message.includes('Access denied')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async sendMessage(
    request: FastifyRequest<{ Params: { conversationId: string }; Body: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const paramResult = ConversationIdParamSchema.safeParse(request.params)
    if (!paramResult.success) {
      return badRequest(reply, 'Invalid conversation ID')
    }

    const bodyResult = SendMessageSchema.safeParse(request.body)
    if (!bodyResult.success) {
      return badRequest(reply, 'Validation failed', bodyResult.error.format())
    }

    try {
      const message = await directMessageService.sendMessage(
        request.tenantId!,
        request.userId!,
        request.params.conversationId,
        bodyResult.data
      )

      return created(reply, { message })
    } catch (error: any) {
      if (error.message.includes('Access denied')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async editMessage(
    request: FastifyRequest<{ Params: { conversationId: string; messageId: string }; Body: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const paramResult = MessageIdParamSchema.safeParse(request.params)
    if (!paramResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const bodyResult = EditMessageSchema.safeParse(request.body)
    if (!bodyResult.success) {
      return badRequest(reply, 'Validation failed', bodyResult.error.format())
    }

    try {
      const message = await directMessageService.editMessage(
        request.tenantId!,
        request.userId!,
        request.params.messageId,
        bodyResult.data.content
      )

      return success(reply, message)
    } catch (error: any) {
      if (error.message.includes('not found')) {
        return notFound(reply, error.message)
      }
      if (error.message.includes('Access denied') || error.message.includes('Cannot edit')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async deleteMessage(
    request: FastifyRequest<{ Params: { conversationId: string; messageId: string } }>,
    reply: FastifyReply
  ) {
    const parseResult = MessageIdParamSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    try {
      await directMessageService.deleteMessage(request.tenantId!, request.userId!, request.params.messageId)

      return success(reply, { message: 'Message deleted' })
    } catch (error: any) {
      if (error.message.includes('not found')) {
        return notFound(reply, error.message)
      }
      if (error.message.includes('Access denied')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }
}

// Singleton instance
export const directMessageController = new DirectMessageController()
