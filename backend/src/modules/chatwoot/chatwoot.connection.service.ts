/**
 * Chatwoot Connection Service
 *
 * Manages Chatwoot connections for tenants.
 * Handles CRUD operations, validation, and inbox syncing.
 */

import { prisma } from '../../config/index.js'
import { env } from '../../config/env.js'
import { logger } from '../../utils/logger.js'
import { chatwootApiService } from './chatwoot.api.service.js'
import type {
  CreateConnectionInput,
  UpdateConnectionInput,
  UpdateInboxInput,
  ListConnectionsQuery,
  ListInboxesQuery,
  ConnectionResponse,
  InboxResponse,
} from './chatwoot.schema.js'
import type { ChatwootConnection, ChatwootInbox } from '../../generated/prisma/client.js'

export class ChatwootConnectionService {
  /**
   * Generate the webhook URL for a connection
   */
  private generateWebhookUrl(connectionId: string): string {
    const baseUrl = env.BACKEND_URL || `http://localhost:${env.PORT}`
    return `${baseUrl}/webhooks/chatwoot/${connectionId}`
  }

  /**
   * Sanitize connection for API response (remove sensitive data)
   */
  private sanitizeConnection(connection: ChatwootConnection & { inboxes?: ChatwootInbox[] }): ConnectionResponse {
    return {
      id: connection.id,
      tenantId: connection.tenantId,
      name: connection.name,
      baseUrl: connection.baseUrl,
      accountId: connection.accountId,
      webhookUrl: connection.webhookUrl,
      hasWebhookSecret: !!connection.webhookSecret,
      status: connection.status,
      lastSyncAt: connection.lastSyncAt,
      lastError: connection.lastError,
      errorCount: connection.errorCount,
      createdAt: connection.createdAt,
      updatedAt: connection.updatedAt,
      inboxCount: connection.inboxes?.length,
    }
  }

  /**
   * Sanitize inbox for API response
   */
  private sanitizeInbox(inbox: ChatwootInbox): InboxResponse {
    return {
      id: inbox.id,
      connectionId: inbox.connectionId,
      externalInboxId: inbox.externalInboxId,
      name: inbox.name,
      channelType: inbox.channelType,
      channelIdentifier: inbox.channelIdentifier,
      isActive: inbox.isActive,
      autoAssign: inbox.autoAssign,
      defaultAssigneeId: inbox.defaultAssigneeId,
      lastMessageAt: inbox.lastMessageAt,
      createdAt: inbox.createdAt,
      updatedAt: inbox.updatedAt,
      scope: inbox.scope,
      branchId: inbox.branchId,
      departmentId: inbox.departmentId,
    }
  }

  /**
   * List all connections for a tenant
   */
  async listConnections(tenantId: string, query: ListConnectionsQuery): Promise<ConnectionResponse[]> {
    const where: any = { tenantId }

    if (query.status) {
      where.status = query.status
    }

    const connections = await prisma.chatwootConnection.findMany({
      where,
      include: {
        inboxes: true,
      },
      orderBy: { createdAt: 'desc' },
    })

    return connections.map((c) => this.sanitizeConnection(c))
  }

  /**
   * Get a single connection by ID
   */
  async getConnection(tenantId: string, connectionId: string): Promise<ConnectionResponse | null> {
    const connection = await prisma.chatwootConnection.findFirst({
      where: {
        id: connectionId,
        tenantId,
      },
      include: {
        inboxes: true,
      },
    })

    if (!connection) {
      return null
    }

    return this.sanitizeConnection(connection)
  }

  /**
   * Create a new Chatwoot connection
   */
  async createConnection(
    tenantId: string,
    userId: string,
    data: CreateConnectionInput
  ): Promise<{ connection: ConnectionResponse; error?: string }> {
    // Validate the connection credentials
    const validation = await chatwootApiService.validateConnection(data.baseUrl, data.accountId, data.apiAccessToken)

    if (!validation.valid) {
      return {
        connection: null as any,
        error: validation.error || 'Failed to validate Chatwoot connection',
      }
    }

    // Check for existing connection with same account ID
    const existing = await prisma.chatwootConnection.findFirst({
      where: {
        tenantId,
        accountId: data.accountId,
      },
    })

    if (existing) {
      return {
        connection: null as any,
        error: `A connection to Chatwoot account ${data.accountId} already exists`,
      }
    }

    // Create the connection
    const connection = await prisma.chatwootConnection.create({
      data: {
        tenantId,
        name: data.name,
        baseUrl: data.baseUrl.replace(/\/$/, ''), // Remove trailing slash
        accountId: data.accountId,
        apiAccessToken: data.apiAccessToken,
        webhookSecret: data.webhookSecret || null,
        status: 'active',
        createdBy: userId,
      },
    })

    // Generate and save webhook URL
    const webhookUrl = this.generateWebhookUrl(connection.id)
    await prisma.chatwootConnection.update({
      where: { id: connection.id },
      data: { webhookUrl },
    })

    // Sync inboxes in background
    this.syncConnectionInboxes(connection.id).catch((error) => {
      logger.error(
        {
          connectionId: connection.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Failed to sync inboxes after connection creation'
      )
    })

    logger.info(
      {
        connectionId: connection.id,
        tenantId,
        accountId: data.accountId,
      },
      'Created Chatwoot connection'
    )

    return {
      connection: this.sanitizeConnection({
        ...connection,
        webhookUrl,
        inboxes: [],
      }),
    }
  }

  /**
   * Update a Chatwoot connection
   */
  async updateConnection(
    tenantId: string,
    connectionId: string,
    data: UpdateConnectionInput
  ): Promise<{ connection: ConnectionResponse | null; error?: string }> {
    // Find existing connection
    const existing = await prisma.chatwootConnection.findFirst({
      where: {
        id: connectionId,
        tenantId,
      },
      include: { inboxes: true },
    })

    if (!existing) {
      return { connection: null, error: 'Connection not found' }
    }

    // If API token is being updated, validate it
    if (data.apiAccessToken) {
      const validation = await chatwootApiService.validateConnection(
        existing.baseUrl,
        existing.accountId,
        data.apiAccessToken
      )

      if (!validation.valid) {
        return {
          connection: null,
          error: validation.error || 'Failed to validate new API token',
        }
      }
    }

    // Update the connection
    const connection = await prisma.chatwootConnection.update({
      where: { id: connectionId },
      data: {
        name: data.name,
        apiAccessToken: data.apiAccessToken,
        webhookSecret: data.webhookSecret,
      },
      include: { inboxes: true },
    })

    logger.info(
      {
        connectionId,
        tenantId,
        updated: Object.keys(data).filter((k) => data[k as keyof typeof data] !== undefined),
      },
      'Updated Chatwoot connection'
    )

    return {
      connection: this.sanitizeConnection(connection),
    }
  }

  /**
   * Delete a Chatwoot connection
   */
  async deleteConnection(tenantId: string, connectionId: string): Promise<{ success: boolean; error?: string }> {
    const existing = await prisma.chatwootConnection.findFirst({
      where: {
        id: connectionId,
        tenantId,
      },
    })

    if (!existing) {
      return { success: false, error: 'Connection not found' }
    }

    // Check for active conversations
    const activeConversations = await prisma.conversation.count({
      where: {
        chatwootConnectionId: connectionId,
        status: 'open',
      },
    })

    if (activeConversations > 0) {
      return {
        success: false,
        error: `Cannot delete connection with ${activeConversations} active conversations. Close or archive them first.`,
      }
    }

    // Delete the connection (cascades to inboxes)
    await prisma.chatwootConnection.delete({
      where: { id: connectionId },
    })

    logger.info(
      {
        connectionId,
        tenantId,
      },
      'Deleted Chatwoot connection'
    )

    return { success: true }
  }

  /**
   * Sync inboxes for a connection.
   *
   * @param tenantId - Optional tenant ID for ownership verification (defense-in-depth)
   * @param connectionId - The connection ID to sync
   * @returns Sync result with count of synced inboxes
   */
  async syncConnectionInboxes(
    connectionId: string,
    tenantId?: string
  ): Promise<{
    success: boolean
    synced: number
    error?: string
  }> {
    // If tenantId provided, verify ownership (defense-in-depth)
    if (tenantId) {
      const connection = await prisma.chatwootConnection.findFirst({
        where: { id: connectionId, tenantId },
        select: { id: true },
      })

      if (!connection) {
        return { success: false, synced: 0, error: 'Connection not found' }
      }
    }

    return chatwootApiService.syncInboxes(connectionId)
  }

  /**
   * Reconnect a connection (set to active and sync)
   */
  async reconnectConnection(tenantId: string, connectionId: string): Promise<{ success: boolean; error?: string }> {
    const existing = await prisma.chatwootConnection.findFirst({
      where: {
        id: connectionId,
        tenantId,
      },
    })

    if (!existing) {
      return { success: false, error: 'Connection not found' }
    }

    // Validate the connection still works
    const validation = await chatwootApiService.validateConnection(
      existing.baseUrl,
      existing.accountId,
      existing.apiAccessToken
    )

    if (!validation.valid) {
      await prisma.chatwootConnection.update({
        where: { id: connectionId },
        data: {
          status: 'error',
          lastError: validation.error || 'Failed to reconnect',
          errorCount: { increment: 1 },
        },
      })

      return {
        success: false,
        error: validation.error || 'Failed to reconnect',
      }
    }

    // Update status and sync inboxes
    await prisma.chatwootConnection.update({
      where: { id: connectionId },
      data: {
        status: 'active',
        lastError: null,
        errorCount: 0,
      },
    })

    await this.syncConnectionInboxes(connectionId)

    logger.info(
      {
        connectionId,
        tenantId,
      },
      'Reconnected Chatwoot connection'
    )

    return { success: true }
  }

  /**
   * List inboxes for a connection
   */
  async listInboxes(tenantId: string, connectionId: string, query: ListInboxesQuery): Promise<InboxResponse[]> {
    // Verify connection belongs to tenant
    const connection = await prisma.chatwootConnection.findFirst({
      where: {
        id: connectionId,
        tenantId,
      },
    })

    if (!connection) {
      return []
    }

    const where: any = { connectionId }

    if (query.channelType) {
      where.channelType = query.channelType
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive
    }

    const inboxes = await prisma.chatwootInbox.findMany({
      where,
      orderBy: { name: 'asc' },
    })

    return inboxes.map((i) => this.sanitizeInbox(i))
  }

  /**
   * Update inbox settings
   */
  async updateInbox(
    tenantId: string,
    connectionId: string,
    inboxId: string,
    data: UpdateInboxInput
  ): Promise<{ inbox: InboxResponse | null; error?: string }> {
    // Verify connection belongs to tenant
    const connection = await prisma.chatwootConnection.findFirst({
      where: {
        id: connectionId,
        tenantId,
      },
    })

    if (!connection) {
      return { inbox: null, error: 'Connection not found' }
    }

    const existing = await prisma.chatwootInbox.findFirst({
      where: {
        id: inboxId,
        connectionId,
      },
    })

    if (!existing) {
      return { inbox: null, error: 'Inbox not found' }
    }

    const inbox = await prisma.chatwootInbox.update({
      where: { id: inboxId },
      data: {
        isActive: data.isActive,
        autoAssign: data.autoAssign,
        defaultAssigneeId: data.defaultAssigneeId,
        scope: data.scope,
        branchId: data.branchId,
        departmentId: data.departmentId,
      },
    })

    logger.info(
      {
        inboxId,
        connectionId,
        updated: Object.keys(data).filter((k) => data[k as keyof typeof data] !== undefined),
      },
      'Updated Chatwoot inbox settings'
    )

    return { inbox: this.sanitizeInbox(inbox) }
  }

  /**
   * Get all available Chatwoot inboxes for a tenant
   * Used in conversation creation to show available channels
   */
  async getAvailableInboxes(tenantId: string): Promise<InboxResponse[]> {
    const inboxes = await prisma.chatwootInbox.findMany({
      where: {
        connection: {
          tenantId,
          status: 'active',
        },
        isActive: true,
      },
      include: {
        connection: {
          select: {
            name: true,
          },
        },
      },
      orderBy: [{ connection: { name: 'asc' } }, { name: 'asc' }],
    })

    return inboxes.map((i) => this.sanitizeInbox(i))
  }
}

export const chatwootConnectionService = new ChatwootConnectionService()
