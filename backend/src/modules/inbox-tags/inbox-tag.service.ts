import type { FastifyRequest } from 'fastify'
import { prisma } from '../../config/index.js'
import { NotFoundError, ConflictError, ValidationError } from '../../utils/errors.js'
import type {
  CreateInboxTagInput,
  UpdateInboxTagInput,
  ListInboxTagsQuery,
  InboxTagResponse,
  ListInboxTagsResponse,
} from './inbox-tag.schema.js'

function toInboxTagResponse(
  tag: {
    id: string
    name: string
    color: string
    order: number
    createdAt: Date
    updatedAt: Date
    _count?: { conversations: number }
  },
  options: { includeCount?: boolean } = {}
): InboxTagResponse {
  const { includeCount = true } = options
  return {
    id: tag.id,
    name: tag.name,
    color: tag.color,
    order: tag.order,
    conversationCount: includeCount ? (tag._count?.conversations ?? 0) : undefined,
    createdAt: tag.createdAt,
    updatedAt: tag.updatedAt,
  }
}

export class InboxTagService {
  /**
   * List all inbox tags for a tenant
   */
  async list(request: FastifyRequest, query: ListInboxTagsQuery): Promise<ListInboxTagsResponse> {
    const tenantId = request.tenant!.id
    const { includeCount = true } = query

    const tags = await prisma.inboxTag.findMany({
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

    return {
      tags: tags.map((tag) => toInboxTagResponse(tag, { includeCount })),
    }
  }

  /**
   * Create a new inbox tag
   */
  async create(request: FastifyRequest, data: CreateInboxTagInput): Promise<InboxTagResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Check for duplicate name within tenant
    const existing = await prisma.inboxTag.findFirst({
      where: {
        tenantId,
        name: data.name,
        deletedAt: null,
      },
    })

    if (existing) {
      throw new ConflictError('An inbox tag with this name already exists')
    }

    // Get the next order value
    const maxOrder = await prisma.inboxTag.aggregate({
      where: { tenantId, deletedAt: null },
      _max: { order: true },
    })
    const nextOrder = (maxOrder._max.order ?? -1) + 1

    const tag = await prisma.inboxTag.create({
      data: {
        tenantId,
        name: data.name,
        color: data.color ?? '#6b7280',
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

    return toInboxTagResponse(tag)
  }

  /**
   * Update an inbox tag
   */
  async update(request: FastifyRequest, id: string, data: UpdateInboxTagInput): Promise<InboxTagResponse> {
    const tenantId = request.tenant!.id

    // Find the tag
    const tag = await prisma.inboxTag.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!tag) {
      throw new NotFoundError('Inbox tag', id)
    }

    // Check for duplicate name if changing name
    if (data.name && data.name !== tag.name) {
      const existing = await prisma.inboxTag.findFirst({
        where: {
          tenantId,
          name: data.name,
          deletedAt: null,
          id: { not: id },
        },
      })
      if (existing) {
        throw new ConflictError('An inbox tag with this name already exists')
      }
    }

    const updated = await prisma.inboxTag.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.color !== undefined && { color: data.color }),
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

    return toInboxTagResponse(updated)
  }

  /**
   * Soft delete an inbox tag
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const tag = await prisma.inboxTag.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!tag) {
      throw new NotFoundError('Inbox tag', id)
    }

    await prisma.inboxTag.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  /**
   * Reorder inbox tags
   */
  async reorder(request: FastifyRequest, tagIds: string[]): Promise<ListInboxTagsResponse> {
    const tenantId = request.tenant!.id

    // Verify all tags exist and belong to tenant
    const tags = await prisma.inboxTag.findMany({
      where: {
        id: { in: tagIds },
        tenantId,
        deletedAt: null,
      },
    })

    if (tags.length !== tagIds.length) {
      throw new NotFoundError('One or more inbox tags', 'not found')
    }

    // Update order for each tag
    await prisma.$transaction(
      tagIds.map((id, index) =>
        prisma.inboxTag.update({
          where: { id },
          data: { order: index },
        })
      )
    )

    // Return updated list
    return this.list(request, { includeCount: true })
  }

  /**
   * Set tags for a conversation (replaces all existing tags)
   */
  async setConversationTags(
    request: FastifyRequest,
    conversationId: string,
    tagIds: string[]
  ): Promise<InboxTagResponse[]> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Enforce max 10 tags
    if (tagIds.length > 10) {
      throw new ValidationError('Maximum 10 tags per conversation')
    }

    // Verify conversation exists and belongs to tenant
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, tenantId },
    })

    if (!conversation) {
      throw new NotFoundError('Conversation', conversationId)
    }

    // Verify all tags exist and belong to tenant
    if (tagIds.length > 0) {
      const tags = await prisma.inboxTag.findMany({
        where: {
          id: { in: tagIds },
          tenantId,
          deletedAt: null,
        },
        select: { id: true },
      })

      if (tags.length !== tagIds.length) {
        throw new NotFoundError('One or more inbox tags', 'not found')
      }
    }

    // Replace all tags in a transaction
    await prisma.$transaction(async (tx) => {
      // Remove all existing tags
      await tx.conversationTag.deleteMany({
        where: { conversationId },
      })

      // Add new tags
      if (tagIds.length > 0) {
        await tx.conversationTag.createMany({
          data: tagIds.map((tagId) => ({
            tagId,
            conversationId,
            addedBy: userId,
          })),
        })
      }
    })

    // Return the updated tags for this conversation
    return this.getTagsForConversation(request, conversationId)
  }

  /**
   * Get tags for a specific conversation
   */
  async getTagsForConversation(request: FastifyRequest, conversationId: string): Promise<InboxTagResponse[]> {
    const tenantId = request.tenant!.id

    // Verify conversation exists
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, tenantId },
    })

    if (!conversation) {
      throw new NotFoundError('Conversation', conversationId)
    }

    const memberships = await prisma.conversationTag.findMany({
      where: { conversationId },
      include: {
        tag: {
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

    // Filter out deleted tags and map to response
    return memberships.filter((m) => m.tag.deletedAt === null).map((m) => toInboxTagResponse(m.tag))
  }
}
