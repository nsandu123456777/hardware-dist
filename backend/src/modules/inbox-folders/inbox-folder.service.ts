import type { FastifyRequest } from 'fastify'
import { prisma } from '../../config/index.js'
import { NotFoundError, ConflictError, BadRequestError } from '../../utils/errors.js'
import { SmartFilterService } from '../smart-filters/filter.service.js'
import type {
  CreateInboxFolderInput,
  UpdateInboxFolderInput,
  ListInboxFoldersQuery,
  InboxFolderResponse,
  ListInboxFoldersResponse,
  AddConversationsToFolderResponse,
  RemoveConversationsFromFolderResponse,
  FilterTemplate,
} from './inbox-folder.schema.js'

function toInboxFolderResponse(
  folder: {
    id: string
    name: string
    color: string
    order: number
    type: string
    filterCriteria?: any
    contactGroupId?: string | null
    createdAt: Date
    updatedAt: Date
    _count?: { conversations: number }
  },
  options: { includeCount?: boolean; conversationCount?: number } = {}
): InboxFolderResponse {
  const { includeCount = true, conversationCount } = options
  return {
    id: folder.id,
    name: folder.name,
    color: folder.color,
    order: folder.order,
    type: folder.type as 'manual' | 'smart',
    conversationCount:
      conversationCount !== undefined
        ? conversationCount
        : includeCount
          ? (folder._count?.conversations ?? 0)
          : undefined,
    filterCriteria: folder.filterCriteria,
    contactGroupId: folder.contactGroupId,
    createdAt: folder.createdAt,
    updatedAt: folder.updatedAt,
  }
}

export class InboxFolderService {
  private smartFilterService = new SmartFilterService()

  /**
   * List all inbox folders for a tenant
   */
  async list(request: FastifyRequest, query: ListInboxFoldersQuery): Promise<ListInboxFoldersResponse> {
    const tenantId = request.tenant!.id
    const { includeCount = true } = query

    const folders = await prisma.inboxFolder.findMany({
      where: {
        tenantId,
        deletedAt: null,
      },
      include: includeCount
        ? {
            _count: {
              select: {
                conversations: {
                  where: { conversation: { deletedAt: null } },
                },
              },
            },
          }
        : undefined,
      orderBy: { order: 'asc' },
    })

    // For smart folders, get dynamic count via filter query
    const foldersWithCounts = await Promise.all(
      folders.map(async (folder) => {
        if (includeCount && folder.type === 'smart' && folder.filterCriteria) {
          try {
            const count = await this.smartFilterService
              .executeSmartFolderQuery(folder.id, tenantId, { skip: 0, take: 0 })
              .then((result) => result.total)
            return toInboxFolderResponse(folder, { includeCount, conversationCount: count })
          } catch (error) {
            // If filter query fails, return 0 count
            return toInboxFolderResponse(folder, { includeCount, conversationCount: 0 })
          }
        }
        return toInboxFolderResponse(folder, { includeCount })
      })
    )

    return {
      folders: foldersWithCounts,
    }
  }

  /**
   * Create a new inbox folder
   */
  async create(request: FastifyRequest, data: CreateInboxFolderInput): Promise<InboxFolderResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Validate smart folder requirements
    if (data.type === 'smart') {
      if (!data.filterCriteria && !data.contactGroupId) {
        throw new BadRequestError('Smart folders require either filterCriteria or contactGroupId')
      }
    }

    // Check for duplicate name within tenant
    const existing = await prisma.inboxFolder.findFirst({
      where: {
        tenantId,
        name: data.name,
        deletedAt: null,
      },
    })

    if (existing) {
      throw new ConflictError('An inbox folder with this name already exists')
    }

    // Get the next order value
    const maxOrder = await prisma.inboxFolder.aggregate({
      where: { tenantId, deletedAt: null },
      _max: { order: true },
    })
    const nextOrder = (maxOrder._max.order ?? -1) + 1

    const folder = await prisma.inboxFolder.create({
      data: {
        tenantId,
        name: data.name,
        color: data.color ?? '#6b7280',
        type: data.type ?? 'manual',
        filterCriteria: data.filterCriteria as any,
        contactGroupId: data.contactGroupId,
        order: nextOrder,
        createdBy: userId,
      },
      include: {
        _count: {
          select: {
            conversations: {
              where: { conversation: { deletedAt: null } },
            },
          },
        },
      },
    })

    return toInboxFolderResponse(folder)
  }

  /**
   * Update an inbox folder
   */
  async update(request: FastifyRequest, id: string, data: UpdateInboxFolderInput): Promise<InboxFolderResponse> {
    const tenantId = request.tenant!.id

    // Find the folder
    const folder = await prisma.inboxFolder.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!folder) {
      throw new NotFoundError('Inbox folder', id)
    }

    // Check for duplicate name if changing name
    if (data.name && data.name !== folder.name) {
      const existing = await prisma.inboxFolder.findFirst({
        where: {
          tenantId,
          name: data.name,
          deletedAt: null,
          id: { not: id },
        },
      })
      if (existing) {
        throw new ConflictError('An inbox folder with this name already exists')
      }
    }

    const updated = await prisma.inboxFolder.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.color !== undefined && { color: data.color }),
        ...(data.filterCriteria !== undefined && { filterCriteria: data.filterCriteria as any }),
      },
      include: {
        _count: {
          select: {
            conversations: {
              where: { conversation: { deletedAt: null } },
            },
          },
        },
      },
    })

    return toInboxFolderResponse(updated)
  }

  /**
   * Soft delete an inbox folder
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const folder = await prisma.inboxFolder.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!folder) {
      throw new NotFoundError('Inbox folder', id)
    }

    await prisma.inboxFolder.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  /**
   * Reorder inbox folders
   */
  async reorder(request: FastifyRequest, folderIds: string[]): Promise<ListInboxFoldersResponse> {
    const tenantId = request.tenant!.id

    // Verify all folders exist and belong to tenant
    const folders = await prisma.inboxFolder.findMany({
      where: {
        id: { in: folderIds },
        tenantId,
        deletedAt: null,
      },
    })

    if (folders.length !== folderIds.length) {
      throw new NotFoundError('One or more inbox folders', 'not found')
    }

    // Update order for each folder
    await prisma.$transaction(
      folderIds.map((id, index) =>
        prisma.inboxFolder.update({
          where: { id },
          data: { order: index },
        })
      )
    )

    // Return updated list
    return this.list(request, { includeCount: true })
  }

  /**
   * Add conversations to a folder
   */
  async addConversations(
    request: FastifyRequest,
    folderId: string,
    conversationIds: string[]
  ): Promise<AddConversationsToFolderResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Verify folder exists
    const folder = await prisma.inboxFolder.findFirst({
      where: { id: folderId, tenantId, deletedAt: null },
    })

    if (!folder) {
      throw new NotFoundError('Inbox folder', folderId)
    }

    // Verify all conversations exist and belong to tenant
    const conversations = await prisma.conversation.findMany({
      where: {
        id: { in: conversationIds },
        tenantId,
      },
      select: { id: true },
    })

    const validConversationIds = new Set(conversations.map((c) => c.id))

    // Check which conversations are already in the folder
    const existingMembers = await prisma.conversationFolder.findMany({
      where: {
        folderId,
        conversationId: { in: Array.from(validConversationIds) },
      },
      select: { conversationId: true },
    })

    const existingConversationIds = new Set(existingMembers.map((m) => m.conversationId))

    // Filter to only new conversations
    const newConversationIds = Array.from(validConversationIds).filter((id) => !existingConversationIds.has(id))

    // Create new members
    if (newConversationIds.length > 0) {
      await prisma.conversationFolder.createMany({
        data: newConversationIds.map((conversationId) => ({
          folderId,
          conversationId,
          addedBy: userId,
        })),
      })
    }

    return {
      added: newConversationIds.length,
      alreadyInFolder: existingConversationIds.size,
    }
  }

  /**
   * Remove conversations from a folder
   */
  async removeConversations(
    request: FastifyRequest,
    folderId: string,
    conversationIds: string[]
  ): Promise<RemoveConversationsFromFolderResponse> {
    const tenantId = request.tenant!.id

    // Verify folder exists
    const folder = await prisma.inboxFolder.findFirst({
      where: { id: folderId, tenantId, deletedAt: null },
    })

    if (!folder) {
      throw new NotFoundError('Inbox folder', folderId)
    }

    // Delete members
    const result = await prisma.conversationFolder.deleteMany({
      where: {
        folderId,
        conversationId: { in: conversationIds },
      },
    })

    return {
      removed: result.count,
    }
  }

  /**
   * Get folders for a specific conversation
   */
  async getFoldersForConversation(request: FastifyRequest, conversationId: string): Promise<InboxFolderResponse[]> {
    const tenantId = request.tenant!.id

    // Verify conversation exists
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, tenantId },
    })

    if (!conversation) {
      throw new NotFoundError('Conversation', conversationId)
    }

    const memberships = await prisma.conversationFolder.findMany({
      where: { conversationId },
      include: {
        folder: {
          include: {
            _count: {
              select: {
                conversations: {
                  where: { conversation: { deletedAt: null } },
                },
              },
            },
          },
        },
      },
    })

    // Filter out deleted folders and map to response
    return memberships.filter((m) => m.folder.deletedAt === null).map((m) => toInboxFolderResponse(m.folder))
  }

  /**
   * Get conversations in a smart folder (paginated)
   */
  async getSmartFolderConversations(
    request: FastifyRequest,
    folderId: string,
    options: { skip?: number; take?: number } = {}
  ) {
    const tenantId = request.tenant!.id
    return this.smartFilterService.executeSmartFolderQuery(folderId, tenantId, options)
  }

  /**
   * Get template library for smart folders
   */
  getTemplates(): FilterTemplate[] {
    return [
      // === General templates ===
      {
        id: 'unassigned-open',
        name: 'Unassigned & Open',
        description: 'Open conversations with no assignee',
        category: 'inbox',
        icon: 'inbox',
        filterCriteria: {
          combinator: 'and',
          rules: [
            { field: 'status', operator: '=', value: 'open' },
            { field: 'assignedTo', operator: 'null', value: null },
          ],
        },
      },
      {
        id: 'needs-response',
        name: 'Needs Response',
        description: 'Open conversations with unread messages',
        category: 'inbox',
        icon: 'message-circle',
        filterCriteria: {
          combinator: 'and',
          rules: [
            { field: 'status', operator: '=', value: 'open' },
            { field: 'unreadCount', operator: '>', value: 0 },
          ],
        },
      },
      {
        id: 'from-contact-group',
        name: 'From Contact Group',
        description: 'Conversations from contacts in a specific group',
        category: 'inbox',
        icon: 'users',
        filterCriteria: {
          combinator: 'and',
          rules: [{ field: 'contact.groupMemberships.groupId', operator: 'in', value: [] }],
        },
        requiresConfiguration: [
          {
            field: 'contact.groupMemberships.groupId',
            type: 'multiselect',
            label: 'Select contact groups',
          },
        ],
      },
      {
        id: 'by-channel',
        name: 'By Channel',
        description: 'Filter conversations by communication channel',
        category: 'inbox',
        icon: 'hash',
        filterCriteria: {
          combinator: 'and',
          rules: [{ field: 'channel', operator: 'in', value: [] }],
        },
        requiresConfiguration: [
          {
            field: 'channel',
            type: 'multiselect',
            label: 'Select channels',
          },
        ],
      },
      {
        id: 'recent-leads',
        name: 'Recent Leads',
        description: 'Conversations from contacts created in the last 7 days',
        category: 'inbox',
        icon: 'trending-up',
        filterCriteria: {
          combinator: 'and',
          rules: [
            {
              field: 'contact.createdAt',
              operator: '>=',
              value: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
            },
          ],
        },
      },

      // === Automotive templates (AI-classified) ===
      {
        id: 'auto-hot-leads',
        name: 'Hot Leads',
        description: 'Ready to buy - high intent customers',
        category: 'inbox',
        icon: 'flame',
        filterCriteria: {
          combinator: 'and',
          rules: [
            { field: 'status', operator: '=', value: 'open' },
            { field: 'automotiveContext.inquiryType', operator: 'in', value: ['READY_TO_BUY', 'NEGOTIATION'] },
          ],
        },
      },
      {
        id: 'auto-complaints',
        name: 'Complaints',
        description: 'Customer complaints requiring attention',
        category: 'inbox',
        icon: 'alert-triangle',
        filterCriteria: {
          combinator: 'and',
          rules: [{ field: 'automotiveContext.inquiryType', operator: '=', value: 'COMPLAINT' }],
        },
      },
      {
        id: 'auto-test-drives',
        name: 'Test Drive Requests',
        description: 'Customers wanting to book test drives',
        category: 'inbox',
        icon: 'calendar',
        filterCriteria: {
          combinator: 'and',
          rules: [
            { field: 'status', operator: '=', value: 'open' },
            { field: 'automotiveContext.inquiryType', operator: '=', value: 'TEST_DRIVE_REQUEST' },
          ],
        },
      },
      {
        id: 'auto-finance',
        name: 'Finance Inquiries',
        description: 'Customers asking about finance options',
        category: 'inbox',
        icon: 'banknote',
        filterCriteria: {
          combinator: 'and',
          rules: [
            { field: 'status', operator: '=', value: 'open' },
            { field: 'automotiveContext.inquiryType', operator: '=', value: 'FINANCE_INQUIRY' },
          ],
        },
      },
      {
        id: 'auto-trade-ins',
        name: 'Trade-in Inquiries',
        description: 'Customers with trade-in vehicles',
        category: 'inbox',
        icon: 'repeat',
        filterCriteria: {
          combinator: 'and',
          rules: [
            { field: 'status', operator: '=', value: 'open' },
            { field: 'automotiveContext.hasTradeIn', operator: '=', value: true },
          ],
        },
      },
      {
        id: 'auto-vehicle-inquiries',
        name: 'Vehicle Inquiries',
        description: 'General vehicle questions and interest',
        category: 'inbox',
        icon: 'car',
        filterCriteria: {
          combinator: 'and',
          rules: [
            { field: 'status', operator: '=', value: 'open' },
            {
              field: 'automotiveContext.inquiryType',
              operator: 'in',
              value: ['VEHICLE_INQUIRY', 'PRICE_INQUIRY', 'AVAILABILITY_INQUIRY'],
            },
          ],
        },
      },
      {
        id: 'auto-service-parts',
        name: 'Service & Parts',
        description: 'Service and parts-related inquiries',
        category: 'inbox',
        icon: 'wrench',
        filterCriteria: {
          combinator: 'and',
          rules: [
            { field: 'status', operator: '=', value: 'open' },
            { field: 'automotiveContext.inquiryType', operator: 'in', value: ['SERVICE_INQUIRY', 'PARTS_INQUIRY'] },
          ],
        },
      },
    ]
  }
}
