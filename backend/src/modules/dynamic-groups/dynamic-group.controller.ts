/**
 * Dynamic Group Controller
 *
 * HTTP request handlers for dynamic groups (corporate-only feature).
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { dynamicGroupService } from './dynamic-group.service.js'
import {
  CreateGroupSchema,
  UpdateGroupSchema,
  SendMessageSchema,
  PreviewFilterSchema,
  GetMessagesQuerySchema,
  GroupIdParamSchema,
  MessageIdParamSchema,
} from './dynamic-group.schema.js'
import { success, created, badRequest, notFound, forbidden } from '../../utils/response.js'

export class DynamicGroupController {
  // ============ Group Handlers ============

  async listGroups(request: FastifyRequest, reply: FastifyReply) {
    try {
      const groups = await dynamicGroupService.listGroups(request.tenantId!, request.userId!)
      return success(reply, { groups })
    } catch (error: any) {
      if (error.message.includes('Corporate')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async getGroup(request: FastifyRequest<{ Params: { groupId: string } }>, reply: FastifyReply) {
    const parseResult = GroupIdParamSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid group ID')
    }

    try {
      const group = await dynamicGroupService.getGroup(request.tenantId!, request.userId!, request.params.groupId)
      return success(reply, { group })
    } catch (error: any) {
      if (error.message.includes('not found')) {
        return notFound(reply, error.message)
      }
      if (error.message.includes('Access denied') || error.message.includes('Corporate')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async createGroup(request: FastifyRequest<{ Body: Record<string, unknown> }>, reply: FastifyReply) {
    const parseResult = CreateGroupSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    try {
      const group = await dynamicGroupService.createGroup(request.tenantId!, request.userId!, parseResult.data)
      return created(reply, { group })
    } catch (error: any) {
      if (error.message.includes('Corporate')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async updateGroup(
    request: FastifyRequest<{ Params: { groupId: string }; Body: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const paramResult = GroupIdParamSchema.safeParse(request.params)
    if (!paramResult.success) {
      return badRequest(reply, 'Invalid group ID')
    }

    const bodyResult = UpdateGroupSchema.safeParse(request.body)
    if (!bodyResult.success) {
      return badRequest(reply, 'Validation failed', bodyResult.error.format())
    }

    try {
      const group = await dynamicGroupService.updateGroup(
        request.tenantId!,
        request.userId!,
        request.params.groupId,
        bodyResult.data
      )
      return success(reply, { group })
    } catch (error: any) {
      if (error.message.includes('not found')) {
        return notFound(reply, error.message)
      }
      if (error.message.includes('Access denied') || error.message.includes('Corporate')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async deleteGroup(request: FastifyRequest<{ Params: { groupId: string } }>, reply: FastifyReply) {
    const parseResult = GroupIdParamSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid group ID')
    }

    try {
      await dynamicGroupService.deleteGroup(request.tenantId!, request.userId!, request.params.groupId)
      return success(reply, { message: 'Group deleted' })
    } catch (error: any) {
      if (error.message.includes('not found')) {
        return notFound(reply, error.message)
      }
      if (error.message.includes('Access denied') || error.message.includes('Corporate')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async syncMembers(request: FastifyRequest<{ Params: { groupId: string } }>, reply: FastifyReply) {
    const parseResult = GroupIdParamSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid group ID')
    }

    try {
      const group = await dynamicGroupService.syncMembers(request.tenantId!, request.userId!, request.params.groupId)
      return success(reply, { group })
    } catch (error: any) {
      if (error.message.includes('not found')) {
        return notFound(reply, error.message)
      }
      if (error.message.includes('Access denied') || error.message.includes('Corporate')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async previewFilter(request: FastifyRequest<{ Body: Record<string, unknown> }>, reply: FastifyReply) {
    const parseResult = PreviewFilterSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    try {
      const result = await dynamicGroupService.previewFilter(
        request.tenantId!,
        request.userId!,
        parseResult.data.filterRules
      )
      return success(reply, result)
    } catch (error: any) {
      if (error.message.includes('Corporate')) {
        return forbidden(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async markAsRead(request: FastifyRequest<{ Params: { groupId: string } }>, reply: FastifyReply) {
    const parseResult = GroupIdParamSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid group ID')
    }

    try {
      await dynamicGroupService.markAsRead(request.tenantId!, request.userId!, request.params.groupId)
      return success(reply, { message: 'Marked as read' })
    } catch (error: any) {
      return badRequest(reply, error.message)
    }
  }

  // ============ Message Handlers ============

  async getMessages(
    request: FastifyRequest<{ Params: { groupId: string }; Querystring: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const paramResult = GroupIdParamSchema.safeParse(request.params)
    if (!paramResult.success) {
      return badRequest(reply, 'Invalid group ID')
    }

    const queryResult = GetMessagesQuerySchema.safeParse(request.query)
    if (!queryResult.success) {
      return badRequest(reply, 'Invalid query parameters', queryResult.error.format())
    }

    try {
      const messages = await dynamicGroupService.getMessages(
        request.tenantId!,
        request.userId!,
        request.params.groupId,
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
    request: FastifyRequest<{ Params: { groupId: string }; Body: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const paramResult = GroupIdParamSchema.safeParse(request.params)
    if (!paramResult.success) {
      return badRequest(reply, 'Invalid group ID')
    }

    const bodyResult = SendMessageSchema.safeParse(request.body)
    if (!bodyResult.success) {
      return badRequest(reply, 'Validation failed', bodyResult.error.format())
    }

    try {
      const message = await dynamicGroupService.sendMessage(
        request.tenantId!,
        request.userId!,
        request.params.groupId,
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

  async deleteMessage(
    request: FastifyRequest<{ Params: { groupId: string; messageId: string } }>,
    reply: FastifyReply
  ) {
    const parseResult = MessageIdParamSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    try {
      await dynamicGroupService.deleteMessage(request.tenantId!, request.userId!, request.params.messageId)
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
export const dynamicGroupController = new DynamicGroupController()
