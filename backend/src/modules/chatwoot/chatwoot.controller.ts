/**
 * Chatwoot Controller
 *
 * Handles HTTP requests for Chatwoot connection management.
 * Provides endpoints for CRUD operations on connections and inboxes.
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { chatwootConnectionService } from './chatwoot.connection.service.js'
import { chatwootApiService } from './chatwoot.api.service.js'
import {
  createConnectionSchema,
  updateConnectionSchema,
  connectionParamsSchema,
  listConnectionsQuerySchema,
  updateInboxSchema,
  inboxParamsSchema,
  listInboxesQuerySchema,
  testConnectionSchema,
  type CreateConnectionInput,
  type UpdateConnectionInput,
  type UpdateInboxInput,
  type ConnectionParams,
  type InboxParams,
} from './chatwoot.schema.js'
import { success, created, badRequest, notFound } from '../../utils/response.js'

export class ChatwootController {
  // ============================================
  // Connection Endpoints
  // ============================================

  /**
   * GET /chatwoot/connections
   * List all Chatwoot connections for the tenant
   */
  async listConnections(request: FastifyRequest<{ Querystring: Record<string, string> }>, reply: FastifyReply) {
    const parseResult = listConnectionsQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const connections = await chatwootConnectionService.listConnections(tenantId, parseResult.data)

    return success(reply, { connections })
  }

  /**
   * GET /chatwoot/connections/:id
   * Get a single connection by ID
   */
  async getConnection(request: FastifyRequest<{ Params: ConnectionParams }>, reply: FastifyReply) {
    const paramsResult = connectionParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid connection ID')
    }

    const tenantId = request.tenantId!
    const connection = await chatwootConnectionService.getConnection(tenantId, request.params.id)

    if (!connection) {
      return notFound(reply, 'Connection not found')
    }

    return success(reply, { connection })
  }

  /**
   * POST /chatwoot/connections
   * Create a new Chatwoot connection
   */
  async createConnection(request: FastifyRequest<{ Body: CreateConnectionInput }>, reply: FastifyReply) {
    const parseResult = createConnectionSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const userId = request.userId!

    const result = await chatwootConnectionService.createConnection(tenantId, userId, parseResult.data)

    if (result.error) {
      return badRequest(reply, result.error)
    }

    return created(reply, { connection: result.connection })
  }

  /**
   * PATCH /chatwoot/connections/:id
   * Update a Chatwoot connection
   */
  async updateConnection(
    request: FastifyRequest<{ Params: ConnectionParams; Body: UpdateConnectionInput }>,
    reply: FastifyReply
  ) {
    const paramsResult = connectionParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid connection ID')
    }

    const parseResult = updateConnectionSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const result = await chatwootConnectionService.updateConnection(tenantId, request.params.id, parseResult.data)

    if (result.error) {
      if (result.connection === null) {
        return notFound(reply, result.error)
      }
      return badRequest(reply, result.error)
    }

    return success(reply, { connection: result.connection })
  }

  /**
   * DELETE /chatwoot/connections/:id
   * Delete a Chatwoot connection
   */
  async deleteConnection(request: FastifyRequest<{ Params: ConnectionParams }>, reply: FastifyReply) {
    const paramsResult = connectionParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid connection ID')
    }

    const tenantId = request.tenantId!
    const result = await chatwootConnectionService.deleteConnection(tenantId, request.params.id)

    if (!result.success) {
      if (result.error?.includes('not found')) {
        return notFound(reply, result.error)
      }
      return badRequest(reply, result.error || 'Failed to delete connection')
    }

    return success(reply, { message: 'Connection deleted successfully' })
  }

  /**
   * POST /chatwoot/connections/:id/sync
   * Sync inboxes for a connection
   */
  async syncConnection(request: FastifyRequest<{ Params: ConnectionParams }>, reply: FastifyReply) {
    const paramsResult = connectionParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid connection ID')
    }

    const tenantId = request.tenantId!

    // Verify connection belongs to tenant
    const connection = await chatwootConnectionService.getConnection(tenantId, request.params.id)

    if (!connection) {
      return notFound(reply, 'Connection not found')
    }

    const result = await chatwootConnectionService.syncConnectionInboxes(request.params.id)

    if (!result.success) {
      return badRequest(reply, result.error || 'Failed to sync inboxes')
    }

    return success(reply, {
      message: `Synced ${result.synced} inboxes`,
      synced: result.synced,
    })
  }

  /**
   * POST /chatwoot/connections/:id/reconnect
   * Reconnect a disconnected/errored connection
   */
  async reconnectConnection(request: FastifyRequest<{ Params: ConnectionParams }>, reply: FastifyReply) {
    const paramsResult = connectionParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid connection ID')
    }

    const tenantId = request.tenantId!
    const result = await chatwootConnectionService.reconnectConnection(tenantId, request.params.id)

    if (!result.success) {
      return badRequest(reply, result.error || 'Failed to reconnect')
    }

    return success(reply, { message: 'Connection reconnected successfully' })
  }

  /**
   * POST /chatwoot/connections/test
   * Test connection credentials before creating
   */
  async testConnection(
    request: FastifyRequest<{ Body: { baseUrl: string; accountId: number; apiAccessToken: string } }>,
    reply: FastifyReply
  ) {
    const parseResult = testConnectionSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await chatwootApiService.validateConnection(
      parseResult.data.baseUrl,
      parseResult.data.accountId,
      parseResult.data.apiAccessToken
    )

    return success(reply, {
      valid: result.valid,
      accountName: result.accountName,
      inboxCount: result.inboxCount,
      error: result.error,
    })
  }

  // ============================================
  // Inbox Endpoints
  // ============================================

  /**
   * GET /chatwoot/connections/:id/inboxes
   * List all inboxes for a connection
   */
  async listInboxes(
    request: FastifyRequest<{
      Params: { id: string }
      Querystring: Record<string, string>
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = connectionParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid connection ID')
    }

    const queryResult = listInboxesQuerySchema.safeParse(request.query)
    if (!queryResult.success) {
      return badRequest(reply, 'Validation failed', queryResult.error.format())
    }

    const tenantId = request.tenantId!
    const inboxes = await chatwootConnectionService.listInboxes(tenantId, request.params.id, queryResult.data)

    return success(reply, { inboxes })
  }

  /**
   * PATCH /chatwoot/connections/:connectionId/inboxes/:inboxId
   * Update inbox settings
   */
  async updateInbox(
    request: FastifyRequest<{
      Params: InboxParams
      Body: UpdateInboxInput
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = inboxParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const parseResult = updateInboxSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const result = await chatwootConnectionService.updateInbox(
      tenantId,
      request.params.connectionId,
      request.params.inboxId,
      parseResult.data
    )

    if (result.error) {
      if (result.inbox === null) {
        return notFound(reply, result.error)
      }
      return badRequest(reply, result.error)
    }

    return success(reply, { inbox: result.inbox })
  }

  /**
   * GET /chatwoot/inboxes
   * Get all available inboxes across all connections for the tenant
   */
  async getAvailableInboxes(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenantId!
    const inboxes = await chatwootConnectionService.getAvailableInboxes(tenantId)

    return success(reply, { inboxes })
  }
}

export const chatwootController = new ChatwootController()
